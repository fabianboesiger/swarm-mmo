// Chat auto-translation, on the player's own device.
//
// Uses the browser's built-in Translator and LanguageDetector APIs (Chromium desktop, a
// W3C community-group draft). Nothing leaves the browser and there is no server side: where
// the APIs are missing the chat panel simply does not offer the switch.
//
// A model the browser has not downloaded yet can only be fetched from inside a click or key
// press. Messages are translated from an effect, long after any click, so a message whose
// model is missing is not translated: its language is recorded as waiting, and the panel
// offers a Download button whose click handler starts every waiting download at once.
//
// The switch is a browser preference like colour vision: it lives in localStorage and does
// not follow the player to another device.
import { useSyncExternalStore } from "react";
import { CHAT_TRANSLATE_KEY } from "./constants";
import type { Locale } from "./i18n/locale";
import { safeLocal } from "./storage";

/** Below this the detector is guessing, which on a two-word chat line it often is. */
export const MIN_DETECT_CONFIDENCE = 0.5;

/** What the panel shows for one message: a translation, or the original as it is. */
export type TranslationResult =
  | { kind: "translated"; source: string; text: string }
  | { kind: "original" };

/** What the detector said about one message. `needsDownload`: its model is not on the device. */
export type DetectOutcome =
  | { kind: "detected"; language: string; confidence: number }
  | { kind: "none" }
  | { kind: "needsDownload" };

/** What the translator did with one message. */
export type TranslateOutcome =
  | { kind: "translated"; text: string }
  | { kind: "unsupported" }
  | { kind: "needsDownload" };

/** What has to be downloaded before the waiting messages can be translated. */
export interface DownloadRequest {
  detector: boolean;
  sources: readonly string[];
  target: string;
}

/** The slice of the browser APIs this module uses, so tests can pass a fake. */
export interface TranslationApi {
  detect(text: string): Promise<DetectOutcome>;
  translate(text: string, source: string, target: string): Promise<TranslateOutcome>;
  /**
   * Starts every requested download. Must call the browser's `create` synchronously, before
   * its first `await`, because only then is the click that called it still counted.
   * `onProgress` receives the overall fraction downloaded, 0 to 1.
   */
  download(request: DownloadRequest, onProgress: (fraction: number) => void): Promise<void>;
}

/** The primary subtag: "zh-Hans" and "zh" are the same language for this purpose. */
export const primaryLanguage = (tag: string): string => tag.toLowerCase().split("-")[0];

/** The Translator API's tag for a UI locale. Every locale is a plain primary subtag. */
export const targetLanguage = (locale: Locale): string => locale;

/** Whether this browser has both APIs. */
export function translatorSupported(g: unknown = globalThis): boolean {
  return typeof g === "object" && g !== null && "Translator" in g && "LanguageDetector" in g;
}

/**
 * Whether a message needs translating at all. A message the detector is unsure about, or one
 * already in the reader's language, is shown as written. So is a romanised guess such as
 * "ar-Latn": Chrome files ":D" and "hmm" under romanised Arabic, and there is no model that
 * translates romanised text, so acting on it only downloads one for nothing.
 */
export function shouldTranslate(
  detected: { language: string; confidence: number } | null,
  target: string,
): boolean {
  if (!detected) return false;
  if (detected.language === "und" || detected.confidence < MIN_DETECT_CONFIDENCE) return false;
  if (/-latn$/i.test(detected.language)) return false;
  return primaryLanguage(detected.language) !== primaryLanguage(target);
}

/** What the panel needs to know about downloads for one target language. */
export interface DownloadStatus {
  /** Source languages whose model is missing, in the order they came up. */
  waiting: readonly string[];
  /** Whether the language detector itself is missing. */
  detectorWaiting: boolean;
  /** Overall progress of the download in flight, or null when none is. */
  progress: number | null;
}

const pairKey = (source: string, target: string) => `${source}>${target}`;

/**
 * Holds the result cache and runs one message at a time, so opening the panel on a
 * hundred-message backlog does not start a hundred translations at once.
 *
 * All mutable state lives in this closure: the cache, the queue, which models are waiting
 * for a download, and two counters. `version` moves on any change and drives re-renders;
 * `generation` moves only when a download finishes, which is when messages left as written
 * should be tried again.
 */
export function createChatTranslator(api: TranslationApi) {
  const results = new Map<string, TranslationResult>();
  const inflight = new Map<string, Promise<TranslationResult | null>>();
  let queue: Promise<unknown> = Promise.resolve();
  const waitingPairs = new Set<string>();
  let detectorWaiting = false;
  let progress: number | null = null;
  let version = 0;
  let generation = 0;
  const listeners = new Set<() => void>();

  const cacheKey = (id: string, target: string) => `${target}\u0000${id}`;
  const changed = () => {
    version++;
    for (const l of listeners) l();
  };

  async function run(id: string, text: string, target: string): Promise<TranslationResult | null> {
    const key = cacheKey(id, target);
    const hit = results.get(key);
    if (hit) return hit;
    let result: TranslationResult;
    try {
      const detected = await api.detect(text);
      if (detected.kind === "needsDownload") {
        if (!detectorWaiting) {
          detectorWaiting = true;
          changed();
        }
        return null;
      }
      const d = detected.kind === "detected" ? detected : null;
      if (!d || !shouldTranslate(d, target)) {
        result = { kind: "original" };
      } else {
        const source = primaryLanguage(d.language);
        // Its model is already waiting for the player's click: do not ask the browser again.
        if (waitingPairs.has(pairKey(source, target))) return null;
        const translated = await api.translate(text, source, target);
        if (translated.kind === "needsDownload") {
          waitingPairs.add(pairKey(source, target));
          changed();
          return null;
        }
        result = translated.kind === "unsupported"
          || translated.text.trim() === text.trim()
          || translated.text.trim() === ""
          ? { kind: "original" }
          : { kind: "translated", source, text: translated.text };
      }
    } catch {
      // A translation that throws for any other reason is left as written and not cached:
      // the next download or new message tries it again.
      return null;
    }
    results.set(key, result);
    changed();
    return result;
  }

  function status(target: string): DownloadStatus {
    const waiting: string[] = [];
    for (const pair of waitingPairs) {
      const [source, t] = pair.split(">");
      if (t === target) waiting.push(source);
    }
    return { waiting, detectorWaiting, progress };
  }

  return {
    /** A finished result, if there is one. */
    peek(id: string, target: string): TranslationResult | undefined {
      return results.get(cacheKey(id, target));
    },
    /**
     * Queues a message; resolves with its result, or null if it could not be done now. A
     * message already queued is not queued twice.
     */
    translate(id: string, text: string, target: string): Promise<TranslationResult | null> {
      const key = cacheKey(id, target);
      const pending = inflight.get(key);
      if (pending) return pending;
      const next = queue.then(() => run(id, text, target));
      inflight.set(key, next);
      const settle = () => { inflight.delete(key); };
      next.then(settle, settle);
      queue = next.catch(() => undefined);
      return next;
    },
    status,
    /**
     * Downloads every waiting model for `target`. Call it directly from a click handler: the
     * browser's `create` calls happen before this returns.
     */
    downloadWaiting(target: string): Promise<void> {
      const { waiting, detectorWaiting: detector } = status(target);
      if (progress !== null || (waiting.length === 0 && !detector)) return Promise.resolve();
      let done: Promise<void>;
      try {
        done = api.download({ detector, sources: waiting, target }, (f) => {
          progress = f;
          changed();
        });
      } catch (e) {
        done = Promise.reject(e);
      }
      progress = 0;
      changed();
      return done.then(
        () => {
          for (const source of waiting) waitingPairs.delete(pairKey(source, target));
          if (detector) detectorWaiting = false;
          progress = null;
          generation++;
          changed();
        },
        () => {
          // Still waiting; the button stays up for another try.
          progress = null;
          changed();
        },
      );
    },
    /** Moves when a download finishes, so the panel retries the messages left as written. */
    generation: () => generation,
    version: () => version,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export type ChatTranslator = ReturnType<typeof createChatTranslator>;

// ── The browser binding ──────────────────────────────────────────────────────

interface BrowserTranslator { translate(text: string): Promise<string> }
interface BrowserDetector { detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]> }
interface DownloadMonitor { addEventListener(type: "downloadprogress", cb: (e: { loaded: number }) => void): void }
interface CreateOptions { monitor?: (m: DownloadMonitor) => void }
interface BrowserGlobals {
  Translator: {
    availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
    create(o: { sourceLanguage: string; targetLanguage: string } & CreateOptions): Promise<BrowserTranslator>;
  };
  LanguageDetector: {
    availability?(): Promise<string>;
    create(o?: CreateOptions): Promise<BrowserDetector>;
  };
}

const isNotAllowed = (e: unknown) => e instanceof DOMException && e.name === "NotAllowedError";

/** Wraps the browser globals, keeping one detector and one translator per language pair. */
export function browserTranslationApi(g: unknown = globalThis): TranslationApi {
  const b = g as BrowserGlobals;
  let detector: Promise<BrowserDetector> | null = null;
  const translators = new Map<string, Promise<BrowserTranslator>>();

  // Remembers a created object, forgetting it again if creation fails so a later call retries.
  function keepDetector(p: Promise<BrowserDetector>) {
    detector = p;
    p.catch(() => { if (detector === p) detector = null; });
  }
  function keepTranslator(pair: string, p: Promise<BrowserTranslator>) {
    translators.set(pair, p);
    p.catch(() => { if (translators.get(pair) === p) translators.delete(pair); });
  }

  return {
    async detect(text) {
      if (!detector) {
        const availability = b.LanguageDetector.availability ? await b.LanguageDetector.availability() : "available";
        if (availability === "unavailable") return { kind: "none" };
        if (availability !== "available") return { kind: "needsDownload" };
        if (!detector) keepDetector(b.LanguageDetector.create());
      }
      let ranked;
      try {
        ranked = await (await detector!).detect(text);
      } catch (e) {
        if (isNotAllowed(e)) return { kind: "needsDownload" };
        throw e;
      }
      const best = ranked[0];
      return best ? { kind: "detected", language: best.detectedLanguage, confidence: best.confidence } : { kind: "none" };
    },
    async translate(text, source, target) {
      const pair = pairKey(source, target);
      if (!translators.has(pair)) {
        const availability = await b.Translator.availability({ sourceLanguage: source, targetLanguage: target });
        if (availability === "unavailable") return { kind: "unsupported" };
        if (availability !== "available") return { kind: "needsDownload" };
        if (!translators.has(pair)) keepTranslator(pair, b.Translator.create({ sourceLanguage: source, targetLanguage: target }));
      }
      try {
        return { kind: "translated", text: await (await translators.get(pair)!).translate(text) };
      } catch (e) {
        if (isNotAllowed(e)) return { kind: "needsDownload" };
        throw e;
      }
    },
    download({ detector: wantDetector, sources, target }, onProgress) {
      // Every create is called here, synchronously, while the click still counts.
      const parts: Promise<unknown>[] = [];
      const loaded: number[] = [];
      const monitor = (i: number): CreateOptions["monitor"] => (m) => {
        m.addEventListener("downloadprogress", (e) => {
          loaded[i] = e.loaded;
          onProgress(loaded.reduce((a, x) => a + x, 0) / loaded.length);
        });
      };
      if (wantDetector) {
        loaded.push(0);
        const p = b.LanguageDetector.create({ monitor: monitor(loaded.length - 1) });
        keepDetector(p);
        parts.push(p);
      }
      for (const source of sources) {
        loaded.push(0);
        const p = b.Translator.create({ sourceLanguage: source, targetLanguage: target, monitor: monitor(loaded.length - 1) });
        keepTranslator(pairKey(source, target), p);
        parts.push(p);
      }
      return Promise.all(parts).then(() => undefined);
    },
  };
}

let shared: ChatTranslator | null = null;

/** One translator for the page, so the cache survives closing and reopening the panel. */
export function sharedChatTranslator(): ChatTranslator {
  if (!shared) shared = createChatTranslator(browserTranslationApi());
  return shared;
}

/** Re-renders the caller whenever the shared translator changes; returns that translator. */
export function useSharedChatTranslator(enabled: boolean): ChatTranslator | null {
  const translator = enabled ? sharedChatTranslator() : null;
  useSyncExternalStore(
    translator ? translator.subscribe : noSubscribe,
    translator ? translator.version : zero,
    zero,
  );
  return translator;
}

const noSubscribe = () => () => {};
const zero = () => 0;

// ── The preference ───────────────────────────────────────────────────────────

/** The stored setting. Off when nothing is stored, storage is blocked, or during SSR. */
export function chatTranslateEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return safeLocal.getItem(CHAT_TRANSLATE_KEY) === "1";
}

const listeners = new Set<() => void>();

/** Records the setting. Off removes the key, matching a browser that never touched it. */
export function setChatTranslateEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  if (enabled) safeLocal.setItem(CHAT_TRANSLATE_KEY, "1");
  else safeLocal.removeItem(CHAT_TRANSLATE_KEY);
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current setting, re-rendering the caller when it changes. */
export function useChatTranslate(): boolean {
  return useSyncExternalStore(subscribe, chatTranslateEnabled, () => false);
}
