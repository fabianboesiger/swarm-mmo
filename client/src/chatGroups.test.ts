import { describe, expect, it } from "vitest";
import { CHAT_GROUP_GAP_MS, groupChatMessages } from "./chatGroups";

const m = (sender: string, atMs: number, id = `${sender}@${atMs}`) => ({ sender, atMs, id });
const ids = (groups: { id: string }[][]) => groups.map((g) => g.map((x) => x.id));

describe("groupChatMessages", () => {
  it("returns no groups for no messages", () => {
    expect(groupChatMessages([])).toEqual([]);
  });

  it("puts consecutive messages from one sender in one group", () => {
    const groups = groupChatMessages([m("a", 0), m("a", 1000), m("a", 2000)]);
    expect(ids(groups)).toEqual([["a@0", "a@1000", "a@2000"]]);
  });

  it("starts a new group when the sender changes, and again when they return", () => {
    const groups = groupChatMessages([m("a", 0), m("b", 1000), m("a", 2000), m("a", 3000)]);
    expect(ids(groups)).toEqual([["a@0"], ["b@1000"], ["a@2000", "a@3000"]]);
  });

  it("keeps a group together at exactly the gap, and splits it past the gap", () => {
    const atGap = groupChatMessages([m("a", 0), m("a", CHAT_GROUP_GAP_MS)]);
    expect(atGap).toHaveLength(1);
    const pastGap = groupChatMessages([m("a", 0), m("a", CHAT_GROUP_GAP_MS + 1)]);
    expect(pastGap).toHaveLength(2);
  });

  it("measures the gap from the previous message, not the first in the group", () => {
    const step = CHAT_GROUP_GAP_MS - 1;
    const groups = groupChatMessages([m("a", 0), m("a", step), m("a", 2 * step)]);
    expect(groups).toHaveLength(1);
  });
});
