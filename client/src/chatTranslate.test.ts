import { describe, expect, it } from "vitest";
import {
  createChatTranslator,
  MIN_DETECT_CONFIDENCE,
  primaryLanguage,
  shouldTranslate,
  translatorSupported,
  type DetectOutcome,
  type DownloadRequest,
  type TranslateOutcome,
  type TranslationApi,
} from "./chatTranslate";

describe("translatorSupported", () => {
  it("needs both APIs", () => {
    expect(translatorSupported({ Translator: {}, LanguageDetector: {} })).toBe(true);
    expect(translatorSupported({ Translator: {} })).toBe(false);
    expect(translatorSupported({})).toBe(false);
    expect(translatorSupported(undefined)).toBe(false);
  });
});

describe("shouldTranslate", () => {
  it("skips the reader's own language, ignoring the script subtag", () => {
    expect(shouldTranslate({ language: "en", confidence: 0.9 }, "en")).toBe(false);
    expect(shouldTranslate({ language: "zh-Hans", confidence: 0.9 }, "zh")).toBe(false);
  });

  it("skips undetermined and low-confidence guesses", () => {
    expect(shouldTranslate(null, "en")).toBe(false);
    expect(shouldTranslate({ language: "und", confidence: 1 }, "en")).toBe(false);
    expect(shouldTranslate({ language: "de", confidence: MIN_DETECT_CONFIDENCE - 0.01 }, "en")).toBe(false);
  });

  it("skips romanised guesses, which Chrome makes for emoticons and interjections", () => {
    // Observed in Chrome 157: ":D" -> ar-Latn 0.64, "hmm" -> ar-Latn 0.83.
    expect(shouldTranslate({ language: "ar-Latn", confidence: 0.83 }, "en")).toBe(false);
    expect(shouldTranslate({ language: "hi-Latn", confidence: 0.9 }, "en")).toBe(false);
  });

  it("translates a confident foreign message", () => {
    expect(shouldTranslate({ language: "de", confidence: 0.9 }, "en")).toBe(true);
  });

  it("reduces a tag to its primary subtag", () => {
    expect(primaryLanguage("zh-Hans")).toBe("zh");
    expect(primaryLanguage("EN")).toBe("en");
  });
});

/**
 * A fake browser. Messages starting "de:" are German, everything else English. Models listed
 * in `missing` refuse to translate until `download` is called for them; `downloadCalls`
 * records what each call asked for, and `syncCreates` how many creates happened before the
 * call returned, which is what a click handler needs.
 */
function fakeApi(opts: { log?: string[]; missing?: string[]; detectorMissing?: boolean } = {}) {
  const log = opts.log ?? [];
  const missing = new Set(opts.missing ?? []);
  let detectorMissing = opts.detectorMissing ?? false;
  const api = {
    calls: 0,
    downloadCalls: [] as DownloadRequest[],
    syncCreates: 0,
    async detect(text: string): Promise<DetectOutcome> {
      log.push(`detect:${text}`);
      if (detectorMissing) return { kind: "needsDownload" };
      return text.startsWith("de:")
        ? { kind: "detected", language: "de", confidence: 0.95 }
        : { kind: "detected", language: "en", confidence: 0.95 };
    },
    async translate(text: string, source: string, target: string): Promise<TranslateOutcome> {
      api.calls++;
      log.push(`translate:${text}`);
      if (missing.has(`${source}>${target}`)) return { kind: "needsDownload" };
      return { kind: "translated", text: `[${source}>${target}] ${text.slice(3)}` };
    },
    download(request: DownloadRequest, onProgress: (f: number) => void): Promise<void> {
      api.downloadCalls.push(request);
      api.syncCreates += request.sources.length + (request.detector ? 1 : 0);
      return Promise.resolve().then(() => {
        onProgress(1);
        for (const s of request.sources) missing.delete(`${s}>${request.target}`);
        if (request.detector) detectorMissing = false;
      });
    },
  } satisfies TranslationApi & Record<string, unknown>;
  return api;
}

describe("createChatTranslator", () => {
  it("translates a foreign message and leaves one in the reader's language", async () => {
    const tr = createChatTranslator(fakeApi());
    expect(await tr.translate("g:1", "de:hallo", "en")).toEqual({ kind: "translated", source: "de", text: "[de>en] hallo" });
    expect(await tr.translate("g:2", "hello", "en")).toEqual({ kind: "original" });
  });

  it("caches per message and target language", async () => {
    const api = fakeApi();
    const tr = createChatTranslator(api);
    await tr.translate("g:1", "de:hallo", "en");
    await tr.translate("g:1", "de:hallo", "en");
    expect(api.calls).toBe(1);
    expect(tr.peek("g:1", "en")?.kind).toBe("translated");
    expect(tr.peek("g:1", "fr")).toBeUndefined();
    await tr.translate("g:1", "de:hallo", "fr");
    expect(api.calls).toBe(2);
  });

  it("runs one message at a time, in order, and does not queue one twice", async () => {
    const log: string[] = [];
    const tr = createChatTranslator(fakeApi({ log }));
    await Promise.all([tr.translate("g:1", "de:a", "en"), tr.translate("g:1", "de:a", "en"), tr.translate("g:2", "de:b", "en")]);
    expect(log).toEqual(["detect:de:a", "translate:de:a", "detect:de:b", "translate:de:b"]);
  });

  it("an unsupported pair shows the original", async () => {
    const api: TranslationApi = {
      detect: async () => ({ kind: "detected", language: "de", confidence: 0.9 }),
      translate: async () => ({ kind: "unsupported" }),
      download: () => Promise.resolve(),
    };
    expect(await createChatTranslator(api).translate("g:1", "hallo", "en")).toEqual({ kind: "original" });
  });

  it("a missing model leaves the message waiting until the player downloads it", async () => {
    const api = fakeApi({ missing: ["de>en"] });
    const tr = createChatTranslator(api);
    expect(await tr.translate("g:1", "de:hallo", "en")).toBeNull();
    expect(tr.peek("g:1", "en")).toBeUndefined();
    expect(tr.status("en")).toEqual({ waiting: ["de"], detectorWaiting: false, progress: null });

    // A second German message does not ask the browser again while the pair is waiting.
    const calls = api.calls;
    expect(await tr.translate("g:2", "de:tschuess", "en")).toBeNull();
    expect(api.calls).toBe(calls);

    const generation = tr.generation();
    const done = tr.downloadWaiting("en");
    // The browser's create ran before downloadWaiting returned, inside the click.
    expect(api.syncCreates).toBe(1);
    expect(api.downloadCalls).toEqual([{ detector: false, sources: ["de"], target: "en" }]);
    expect(tr.status("en").progress).toBe(0);
    await done;
    expect(tr.status("en")).toEqual({ waiting: [], detectorWaiting: false, progress: null });
    expect(tr.generation()).toBe(generation + 1);
    expect(await tr.translate("g:1", "de:hallo", "en")).toEqual({ kind: "translated", source: "de", text: "[de>en] hallo" });
  });

  it("downloads every waiting language with one click", async () => {
    const api = fakeApi({ missing: ["de>en", "fr>en"] });
    const tr = createChatTranslator({
      ...api,
      detect: async (text) => ({ kind: "detected", language: text.slice(0, 2), confidence: 0.9 }),
    });
    await tr.translate("g:1", "de:hallo", "en");
    await tr.translate("g:2", "fr:salut", "en");
    expect(tr.status("en").waiting).toEqual(["de", "fr"]);
    expect(tr.status("zh").waiting).toEqual([]);
    void tr.downloadWaiting("en");
    expect(api.syncCreates).toBe(2);
  });

  it("a missing detector waits for the download too", async () => {
    const api = fakeApi({ detectorMissing: true });
    const tr = createChatTranslator(api);
    expect(await tr.translate("g:1", "de:hallo", "en")).toBeNull();
    expect(tr.status("en")).toEqual({ waiting: [], detectorWaiting: true, progress: null });
    await tr.downloadWaiting("en");
    expect(api.downloadCalls).toEqual([{ detector: true, sources: [], target: "en" }]);
    expect(tr.status("en").detectorWaiting).toBe(false);
  });

  it("a failed download keeps the language waiting", async () => {
    const api = fakeApi({ missing: ["de>en"] });
    const tr = createChatTranslator({ ...api, download: () => Promise.reject(new Error("network")) });
    await tr.translate("g:1", "de:hallo", "en");
    await tr.downloadWaiting("en");
    expect(tr.status("en")).toEqual({ waiting: ["de"], detectorWaiting: false, progress: null });
  });

  it("does not cache an unexpected failure, so a later attempt can succeed", async () => {
    let fail = true;
    const api: TranslationApi = {
      detect: async () => ({ kind: "detected", language: "de", confidence: 0.9 }),
      translate: async (text) => {
        if (fail) throw new Error("boom");
        return { kind: "translated", text: `en ${text}` };
      },
      download: () => Promise.resolve(),
    };
    const tr = createChatTranslator(api);
    expect(await tr.translate("g:1", "hallo", "en")).toBeNull();
    expect(tr.peek("g:1", "en")).toBeUndefined();
    fail = false;
    expect(await tr.translate("g:1", "hallo", "en")).toEqual({ kind: "translated", source: "de", text: "en hallo" });
  });
});
