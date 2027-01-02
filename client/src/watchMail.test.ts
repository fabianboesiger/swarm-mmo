import { describe, expect, it } from "vitest";
import {
  WATCH_MAIL_MAX_AGE_MS,
  WatchMailQueue,
  parseOutboxRows,
  parseWatchEmailPayload,
  signToken,
  verifyToken,
  watchEmailPayload,
  type OutboxRow,
  type WatchMailDeps,
} from "./watchMail";
import { escapeHtml, watchAlertMail, type OutgoingMail } from "./mail";
import { makeT } from "./i18n/t";
import { registerAllCatalogs } from "./i18n/catalogsEager";

registerAllCatalogs();

const OWNER = "ab".repeat(32);
const NOW = 1_000_000_000_000;

function row(id: number, over: Partial<OutboxRow> = {}): OutboxRow {
  return {
    id: BigInt(id),
    playerHex: OWNER,
    presetId: 7n,
    presetName: "Alarm",
    subject: "planet",
    count: 3,
    createdAtMs: NOW - 1000,
    ...over,
  };
}

function harness(rows: OutboxRow[], over: Partial<WatchMailDeps> = {}) {
  const sent: OutgoingMail[] = [];
  const acked: bigint[] = [];
  const deps: WatchMailDeps = {
    list: async () => rows,
    recipient: async () => ({ email: "p@example.com", locale: "en" }),
    send: async (mail) => { sent.push(mail); },
    render: (r, to) => ({ subject: r.presetName, body: "", footer: "", to: to.email }),
    ack: async (id) => { acked.push(id); },
    now: () => NOW,
    log: () => {},
    ...over,
  };
  return { queue: new WatchMailQueue(deps), sent, acked };
}

describe("watch mail queue", () => {
  it("sends each queued alert once, then acknowledges it", async () => {
    const { queue, sent, acked } = harness([row(1), row(2)]);
    const outcomes = await queue.drain();
    expect([...outcomes.values()]).toEqual(["sent", "sent"]);
    expect(sent.map((m) => m.to)).toEqual(["p@example.com", "p@example.com"]);
    expect(acked).toEqual([1n, 2n]);
  });

  it("keeps a failed send queued for the next pass", async () => {
    const { queue, acked } = harness([row(1)], {
      send: async () => { throw new Error("refused"); },
    });
    expect((await queue.drain()).get(1n)).toBe("retry");
    expect(acked).toEqual([]);
  });

  it("drops a stale alert, an owner without an address, and everything when no mailer is set", async () => {
    const stale = harness([row(1, { createdAtMs: NOW - WATCH_MAIL_MAX_AGE_MS - 1 })]);
    expect((await stale.queue.drain()).get(1n)).toBe("stale");
    expect(stale.sent).toEqual([]);
    expect(stale.acked).toEqual([1n]);

    const nobody = harness([row(2)], { recipient: async () => null });
    expect((await nobody.queue.drain()).get(2n)).toBe("no-recipient");
    expect(nobody.acked).toEqual([2n]);

    const noMailer = harness([row(3)], { send: null });
    expect((await noMailer.queue.drain()).get(3n)).toBe("no-mailer");
    expect(noMailer.acked).toEqual([3n]);
  });

  it("sends once while acknowledging keeps failing, and does not hold up the next row", async () => {
    let ackWorks = false;
    const acked: bigint[] = [];
    const { queue, sent } = harness([row(1), row(2)], {
      ack: async (id) => {
        if (!ackWorks) throw new Error("service down");
        acked.push(id);
      },
    });
    for (let pass = 0; pass < 5; pass++) {
      expect([...(await queue.drain()).values()]).toEqual(["unacked", "unacked"]);
    }
    expect(sent).toHaveLength(2);

    ackWorks = true;
    expect([...(await queue.drain()).values()]).toEqual(["sent", "sent"]);
    expect(sent).toHaveLength(2);
    expect(acked).toEqual([1n, 2n]);
  });

  it("does not send a row twice when two passes overlap", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const sent: bigint[] = [];
    const queue = new WatchMailQueue({
      list: async () => [row(1)],
      recipient: async () => ({ email: "p@example.com", locale: "en" }),
      send: async () => { sent.push(1n); await gate; },
      render: (r, to) => ({ subject: r.presetName, body: "", footer: "", to: to.email }),
      ack: async () => {},
      now: () => NOW,
      log: () => {},
    });
    const first = queue.drain();
    await new Promise((r) => setTimeout(r, 0));
    const second = await queue.drain();
    expect(second.size).toBe(0);
    release();
    await first;
    expect(sent).toEqual([1n]);
  });
});

describe("watch email links", () => {
  const SECRET = "test-secret";

  it("round-trips a watch payload and rejects a tampered one", () => {
    const token = signToken(SECRET, watchEmailPayload(42n, OWNER));
    const payload = verifyToken(SECRET, token);
    expect(payload && parseWatchEmailPayload(payload)).toEqual({ presetId: 42n, ownerHex: OWNER });
    const forged = signToken("other-secret", watchEmailPayload(42n, OWNER));
    expect(verifyToken(SECRET, forged)).toBeNull();
    expect(verifyToken(SECRET, "garbage")).toBeNull();
  });

  it("never reads an email unsubscribe token as a watch payload", () => {
    const emailToken = signToken(SECRET, "watch@example.com");
    const payload = verifyToken(SECRET, emailToken);
    expect(payload).toBe("watch@example.com");
    expect(parseWatchEmailPayload(payload!)).toBeNull();
  });
});

describe("watch alert mail", () => {
  it("says what the log line says, with the preset name escaped", () => {
    const mail = watchAlertMail(
      makeT("en"),
      "https://example.test",
      { presetName: "<b>Alarm</b>", subject: "planet", count: 3 },
      "https://example.test/off",
    );
    expect(mail.subject).toBe("SWARM - Watch <b>Alarm</b>");
    expect(mail.body).toContain(escapeHtml("<b>Alarm</b>"));
    expect(mail.body).not.toContain("<b>Alarm</b>");
    expect(mail.body).toContain("3 or more planets match");
    expect(mail.footer).toContain("https://example.test/off");
    expect(mail.headers?.["List-Unsubscribe"]).toBe("<https://example.test/off>");
  });
});

describe("outbox rows", () => {
  it("parses a /sql result by column name", () => {
    const data = [{
      schema: { elements: ["id", "player_id", "preset_id", "preset_name", "subject", "count", "created_at"].map((name) => ({ name: { some: name } })) },
      rows: [[5, [`0x${OWNER}`], 7, "Alarm", 2, 1, [String(NOW * 1000)]]],
    }];
    expect(parseOutboxRows(data)).toEqual([row(5, { subject: "blackhole", count: 1, createdAtMs: NOW })]);
  });
});
