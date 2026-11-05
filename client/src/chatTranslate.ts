// Chat auto-translation, on the player's own device.
//
// Uses the browser's built-in Translator and LanguageDetector APIs (Chromium desktop, a
// W3C community-group draft). Nothing leaves the browser and there is no server side: where
// the APIs are missing the chat panel simply does not offer the switch.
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

/** The slice of the browser APIs this module uses, so tests can pass a fake. */
export interface TranslationApi {
  detect(text: string): Promise<{ language: string; confidence: number } | null>;
  translate(text: string, source: string, target: string): Promise<string | null>;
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
 * Whether a message needs translating at all. Own messages never do; a message the detector
 * is unsure about, or one already in the reader's language, is shown as written.
 */
export function shouldTranslate(
  detected: { language: string; confidence: number } | null,
  target: string,
): boolean {
  if (!detected) return false;
  if (detected.language === "und" || detected.confidence < MIN_DETECT_CONFIDENCE) return false;
  return primaryLanguage(detected.language) !== primaryLanguage(target);
}

/**
 * Holds the result cache and runs one message at a time, so opening the panel on a
 * hundred-message backlog does not start a hundred translations at once.
 */
export function createChatTranslator(api: TranslationApi) {
  const results = new Map<string, TranslationResult>();
  let queue: Promise<unknown> = Promise.resolve();

  const cacheKey = (id: string, target: string) => `${target}\u0000${id}`;

  async function run(id: string, text: string, target: string): Promise<TranslationResult | null> {
    const key = cacheKey(id, target);
    const hit = results.get(key);
    if (hit) return hit;
    let result: TranslationResult;
    try {
      const detected = await api.detect(text);
      if (!shouldTranslate(detected, target)) {
        result = { kind: "original" };
      } else {
        const translated = await api.translate(text, primaryLanguage(detected!.language), target);
        if (translated === null) return null;
        result = translated.trim() === text.trim() || translated.trim() === ""
          ? { kind: "original" }
          : { kind: "translated", source: primaryLanguage(detected!.language), text: translated };
      }
    } catch {
      // A model that needs downloading refuses without a click, and a pair the browser
      // cannot translate throws. Neither is cached: the next click or locale may succeed.
      return null;
    }
    results.set(key, result);
    return result;
  }

  return {
    /** A finished result, if there is one. */
    peek(id: string, target: string): TranslationResult | undefined {
      return results.get(cacheKey(id, target));
    },
    /** Queues a message; resolves with its result, or null if it could not be done now. */
    translate(id: string, text: string, target: string): Promise<TranslationResult | null> {
      const next = queue.then(() => run(id, text, target));
      queue = next.catch(() => undefined);
      return next;
    },
  };
}

// ── The browser binding ──────────────────────────────────────────────────────

interface BrowserTranslator { translate(text: string): Promise<string> }
interface BrowserDetector { detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]> }
interface BrowserGlobals {
  Translator: {
    availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
    create(o: { sourceLanguage: string; targetLanguage: string }): Promise<BrowserTranslator>;
  };
  LanguageDetector: { create(): Promise<BrowserDetector> };
}

/** Wraps the browser globals, keeping one detector and one translator per language pair. */
export function browserTranslationApi(g: unknown = globalThis): TranslationApi {
  const b = g as BrowserGlobals;
  let detector: Promise<BrowserDetector> | null = null;
  const translators = new Map<string, Promise<BrowserTranslator>>();

  return {
    async detect(text) {
      if (!detector) {
        detector = b.LanguageDetector.create();
        detector.catch(() => { detector = null; });
      }
      const ranked = await (await detector).detect(text);
      const best = ranked[0];
      return best ? { language: best.detectedLanguage, confidence: best.confidence } : null;
    },
    async translate(text, source, target) {
      const pair = `${source}>${target}`;
      let t = translators.get(pair);
      if (!t) {
        const availability = await b.Translator.availability({ sourceLanguage: source, targetLanguage: target });
        if (availability === "unavailable") return null;
        t = b.Translator.create({ sourceLanguage: source, targetLanguage: target });
        translators.set(pair, t);
        t.catch(() => translators.delete(pair));
      }
      return (await t).translate(text);
    },
  };
}

let shared: ReturnType<typeof createChatTranslator> | null = null;

/** One translator for the page, so the cache survives closing and reopening the panel. */
export function sharedChatTranslator(): ReturnType<typeof createChatTranslator> {
  if (!shared) shared = createChatTranslator(browserTranslationApi());
  return shared;
}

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
