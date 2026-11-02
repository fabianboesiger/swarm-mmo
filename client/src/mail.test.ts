import { describe, it, expect, vi } from "vitest";
import {
  BATCH_LIMIT,
  Mailer,
  chunk,
  createMailer,
  newGalaxyMail,
  parseEmailRecipients,
  renderMail,
  verificationMail,
  type OutgoingMail,
  type ResendClient,
} from "./mail";
import { makeT } from "./i18n/t";
import { registerAllCatalogs } from "./i18n/catalogsEager";

registerAllCatalogs();

/** One result set as the SpacetimeDB SQL endpoint returns it. */
function sqlResult(rows: unknown[]): unknown {
  return [{ schema: { elements: [] }, rows }];
}

describe("parseEmailRecipients", () => {
  it("reads a set locale from the Option sum encoding", () => {
    // The regression this exists for. `Some("de")` arrives as `[0, "de"]` (tag 0 is
    // `some`), captured from a local SpacetimeDB. Reading element 0 took the tag for the
    // value, so every player was mailed in English whatever they had picked.
    expect(parseEmailRecipients(sqlResult([["a@example.com", [0, "de"]]]))).toEqual([
      { email: "a@example.com", locale: "de" },
    ]);
  });

  it("falls back to English for an unset locale", () => {
    // `None` arrives as `[1, []]`.
    expect(parseEmailRecipients(sqlResult([["a@example.com", [1, []]]]))).toEqual([
      { email: "a@example.com", locale: "en" },
    ]);
  });

  it("falls back to English for a locale that is not published", () => {
    expect(parseEmailRecipients(sqlResult([["a@example.com", [0, "xx"]]]))).toEqual([
      { email: "a@example.com", locale: "en" },
    ]);
  });

  it("returns nothing for an empty or malformed result", () => {
    expect(parseEmailRecipients(sqlResult([]))).toEqual([]);
    expect(parseEmailRecipients([])).toEqual([]);
    expect(parseEmailRecipients(null)).toEqual([]);
  });
});

describe("templates", () => {
  it("writes the verification mail in the requested language, with the code", () => {
    const mail = verificationMail(makeT("de"), "123456", 10);
    expect(mail.subject).toBe("Dein SWARM-Bestätigungscode");
    expect(mail.body).toContain("123456");
    expect(mail.footer).toContain("10 Minuten");
  });

  it("links the new-galaxy mail to the sending server, not the live site", () => {
    // The regression this exists for: the play link was hardcoded to the live site, so a
    // staging announcement sent players to a game without that galaxy.
    const mail = newGalaxyMail(makeT("en"), "https://staging.example", "https://staging.example/api/unsubscribe?token=x");
    expect(mail.body).toContain('href="https://staging.example"');
    expect(mail.body).not.toContain("swarm-mmo.com");
    expect(mail.footer).toContain('href="https://staging.example/api/unsubscribe?token=x"');
    expect(mail.headers?.["List-Unsubscribe"]).toBe("<https://staging.example/api/unsubscribe?token=x>");
  });
});

describe("renderMail", () => {
  const mail = verificationMail(makeT("en"), "123456", 10);

  it("leaves an unlabelled mail as written", () => {
    const out = renderMail(mail, undefined);
    expect(out.subject).toBe(mail.subject);
    expect(out.html).toContain(mail.body);
    expect(out.html).toContain(mail.footer);
    expect(out.html).not.toContain("Staging");
  });

  it("marks a labelled mail in the subject and names the host in the footer", () => {
    const out = renderMail(mail, { name: "Staging", host: "staging.example" });
    expect(out.subject).toBe(`[Staging] ${mail.subject}`);
    expect(out.html).toContain("Staging: staging.example");
  });
});

describe("chunk", () => {
  it("splits at the limit and keeps every item", () => {
    for (const n of [0, 1, BATCH_LIMIT, BATCH_LIMIT + 1, 250]) {
      const parts = chunk(Array.from({ length: n }, (_, i) => i), BATCH_LIMIT);
      expect(parts.flat()).toHaveLength(n);
      expect(parts.every((p) => p.length >= 1 && p.length <= BATCH_LIMIT)).toBe(true);
      expect(parts).toHaveLength(Math.ceil(n / BATCH_LIMIT));
    }
  });

  it("refuses a size that would never finish", () => {
    expect(() => chunk([1], 0)).toThrow();
  });
});

/** A Resend stand-in. `refuse` decides per call whether Resend answers with an error. */
function fakeClient(refuse: (call: number) => boolean = () => false) {
  let call = 0;
  const answer = () => (refuse(call++)
    ? { data: null, error: { name: "rate_limit_exceeded", message: "Too many requests", statusCode: 429 } }
    : { data: { id: "x" }, error: null });
  const client = {
    emails: { send: vi.fn(async (_mail: unknown) => answer()) },
    batch: { send: vi.fn(async (_mails: unknown) => answer()) },
  };
  return client as typeof client & ResendClient;
}

function outgoing(n: number): OutgoingMail[] {
  const content = verificationMail(makeT("en"), "123456", 10);
  return Array.from({ length: n }, (_, i) => ({ ...content, to: `p${i}@example.com` }));
}

describe("Mailer", () => {
  it("throws when Resend refuses a single mail", async () => {
    // The regression this exists for: Resend answers a refusal with `{ error }` rather than
    // throwing, so the verification endpoint reported a code as sent when it never was.
    const mailer = new Mailer(fakeClient(() => true), { from: "noreply@example.com" });
    await expect(mailer.send(outgoing(1)[0])).rejects.toThrow("rate_limit_exceeded");
  });

  it("sends with the configured sender and the rendered html", async () => {
    const client = fakeClient();
    await new Mailer(client, { from: "noreply@example.com" }).send(outgoing(1)[0]);
    const sent = client.emails.send.mock.calls[0][0] as { from: string; to: string; html: string };
    expect(sent.from).toBe("noreply@example.com");
    expect(sent.to).toBe("p0@example.com");
    expect(sent.html).toContain("123456");
  });

  it("batches at Resend's limit", async () => {
    const client = fakeClient();
    const result = await new Mailer(client, { from: "noreply@example.com" }).sendBatch(outgoing(250));
    expect(result).toEqual({ sent: 250, failed: 0 });
    expect(client.batch.send).toHaveBeenCalledTimes(3);
    expect(client.emails.send).not.toHaveBeenCalled();
  });

  it("counts a refused batch and still sends the rest", async () => {
    const client = fakeClient((call) => call === 1);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await new Mailer(client, { from: "noreply@example.com" }).sendBatch(outgoing(250));
    expect(result).toEqual({ sent: 150, failed: 100 });
  });

  it("sends nothing for no recipients", async () => {
    const client = fakeClient();
    expect(await new Mailer(client, { from: "noreply@example.com" }).sendBatch([])).toEqual({ sent: 0, failed: 0 });
    expect(client.batch.send).not.toHaveBeenCalled();
  });
});

describe("createMailer", () => {
  const make = () => fakeClient();

  it("is null without a Resend key", () => {
    expect(createMailer({}, make)).toBeNull();
  });

  it("refuses a key without a sender address", () => {
    expect(() => createMailer({ RESEND_API_KEY: "k" }, make)).toThrow("RESEND_FROM_EMAIL");
  });

  it("refuses a label without the host it would name", () => {
    expect(() => createMailer(
      { RESEND_API_KEY: "k", RESEND_FROM_EMAIL: "a@example.com", MAIL_ENVIRONMENT_LABEL: "Staging" },
      make,
    )).toThrow("PUBLIC_URL");
  });

  it("labels every mail when a label is set", async () => {
    const client = fakeClient();
    const mailer = createMailer({
      RESEND_API_KEY: "k",
      RESEND_FROM_EMAIL: "a@example.com",
      PUBLIC_URL: "https://swarm-mmo-staging.up.railway.app",
      MAIL_ENVIRONMENT_LABEL: "Staging",
    }, () => client)!;
    await mailer.send(outgoing(1)[0]);
    const sent = client.emails.send.mock.calls[0][0] as { subject: string; html: string };
    expect(sent.subject.startsWith("[Staging] ")).toBe(true);
    expect(sent.html).toContain("Staging: swarm-mmo-staging.up.railway.app");
  });
});
