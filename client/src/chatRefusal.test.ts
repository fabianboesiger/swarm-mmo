import { describe, it, expect } from "vitest";
import { chatRefusalKey } from "./chatRefusal";

describe("chatRefusalKey", () => {
  it("maps the chat cooldown codes to their own lines", () => {
    expect(chatRefusalKey(new Error("chat_rate_limited"))).toBe("fail.chatTooFast");
    expect(chatRefusalKey(new Error("chat_duplicate"))).toBe("fail.chatDuplicate");
    expect(chatRefusalKey("chat_duplicate")).toBe("fail.chatDuplicate");
    expect(chatRefusalKey(new Error("muted"))).toBe("fail.chatMuted");
    expect(chatRefusalKey(new Error("banned"))).toBe("fail.banned");
  });

  it("leaves every other refusal to the generic line", () => {
    expect(chatRefusalKey(new Error("Message too long (max 200 characters)"))).toBeUndefined();
    expect(chatRefusalKey(undefined)).toBeUndefined();
  });
});
