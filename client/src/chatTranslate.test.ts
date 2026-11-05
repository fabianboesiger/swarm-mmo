import { describe, expect, it } from "vitest";
import {
  createChatTranslator,
  MIN_DETECT_CONFIDENCE,
  primaryLanguage,
  shouldTranslate,
  translatorSupported,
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

  it("translates a confident foreign message", () => {
    expect(shouldTranslate({ language: "de", confidence: 0.9 }, "en")).toBe(true);
  });

  it("reduces a tag to its primary subtag", () => {
    expect(primaryLanguage("zh-Hans")).toBe("zh");
    expect(primaryLanguage("EN")).toBe("en");
  });
});

function fakeApi(log: string[] = []): TranslationApi & { calls: number } {
  const api = {
    calls: 0,
    async detect(text: string) {
      log.push(`detect:${text}`);
      return text.startsWith("de:") ? { language: "de", confidence: 0.95 } : { language: "en", confidence: 0.95 };
    },
    async translate(text: string, source: string, target: string) {
      api.calls++;
      log.push(`translate:${text}`);
      return `[${source}>${target}] ${text.slice(3)}`;
    },
  };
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

  it("runs one message at a time, in order", async () => {
    const log: string[] = [];
    const tr = createChatTranslator(fakeApi(log));
    await Promise.all([tr.translate("g:1", "de:a", "en"), tr.translate("g:2", "de:b", "en")]);
    expect(log).toEqual(["detect:de:a", "translate:de:a", "detect:de:b", "translate:de:b"]);
  });

  it("does not cache a failure, so a later attempt can succeed", async () => {
    let fail = true;
    const api: TranslationApi = {
      detect: async () => ({ language: "de", confidence: 0.9 }),
      translate: async (text) => {
        if (fail) throw new Error("NotAllowedError");
        return `en ${text}`;
      },
    };
    const tr = createChatTranslator(api);
    expect(await tr.translate("g:1", "hallo", "en")).toBeNull();
    expect(tr.peek("g:1", "en")).toBeUndefined();
    fail = false;
    expect(await tr.translate("g:1", "hallo", "en")).toEqual({ kind: "translated", source: "de", text: "en hallo" });
  });
});
