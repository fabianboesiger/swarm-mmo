import type { Key } from "./i18n/types";

/**
 * The catalogue key for a chat send the server refused under the chat cooldown, or
 * `undefined` for any other refusal. The codes are `ERR_CHAT_*` in
 * server/spacetimedb/src/chat.rs.
 */
export function chatRefusalKey(err: unknown): Key | undefined {
  const msg = String((err as Error)?.message ?? err);
  if (msg.includes("chat_rate_limited")) return "fail.chatTooFast";
  if (msg.includes("chat_duplicate")) return "fail.chatDuplicate";
  return undefined;
}
