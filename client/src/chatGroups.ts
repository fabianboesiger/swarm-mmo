/**
 * How the chat list gathers messages under one name: consecutive messages from the same
 * sender share a card, the name and time drawn once at its top. A pause longer than
 * CHAT_GROUP_GAP_MS starts a new card even for the same sender, so the time at the top of
 * a card is never far from the time of anything in it.
 */
export const CHAT_GROUP_GAP_MS = 5 * 60_000;

export interface ChatGroupable {
  /** Who sent it, in whatever form compares equal for the same sender. */
  sender: string;
  /** When it was sent, in milliseconds. */
  atMs: number;
}

/** Split `messages`, oldest first, into runs that share a card. Order is kept. */
export function groupChatMessages<T extends ChatGroupable>(messages: readonly T[]): T[][] {
  const groups: T[][] = [];
  let current: T[] | null = null;
  for (const msg of messages) {
    const prev: T | undefined = current?.[current.length - 1];
    if (current && prev && prev.sender === msg.sender && msg.atMs - prev.atMs <= CHAT_GROUP_GAP_MS) {
      current.push(msg);
    } else {
      current = [msg];
      groups.push(current);
    }
  }
  return groups;
}
