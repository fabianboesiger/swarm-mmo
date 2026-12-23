// The e2e mail catcher (mail-catcher.mjs) as the tests see it.
import { expect } from "@playwright/test";

export const TEST_MAIL_PORT = 8089;
export const MAIL_CATCHER_URL = `http://127.0.0.1:${TEST_MAIL_PORT}`;
/**
 * Fixed rather than read from the environment, like the Stripe placeholders: the repo's .env
 * holds a live Resend key, and a test server holding it would mail real addresses.
 */
export const E2E_RESEND_API_KEY = "re_e2e_placeholder";
export const E2E_RESEND_FROM = "noreply@test.swarm.game";

/** One mail as the Resend SDK sent it. */
export interface CaughtMail {
  id: string;
  receivedAt: number;
  from: string;
  to: string | string[];
  subject: string;
  html: string;
  headers?: Record<string, string>;
}

function recipients(mail: CaughtMail): string[] {
  return Array.isArray(mail.to) ? mail.to : [mail.to];
}

/**
 * Every mail with this subject sent to `address` so far, oldest first.
 *
 * Always by subject: other mail reaches the same address while a test runs. A galaxy that
 * opens mid-test announces itself to every verified player, the test's own included.
 */
export async function mailsTo(address: string, subject: string): Promise<CaughtMail[]> {
  const res = await fetch(`${MAIL_CATCHER_URL}/__mails`);
  expect(res.ok, "the mail catcher is not running").toBe(true);
  const all = (await res.json()) as CaughtMail[];
  return all.filter((m) => recipients(m).includes(address) && m.subject === subject);
}

/** Wait until `address` has received `count` mails with this subject, and return them. */
export async function waitForMails(address: string, subject: string, count: number, timeoutMs = 30_000): Promise<CaughtMail[]> {
  let found: CaughtMail[] = [];
  await expect
    .poll(async () => (found = await mailsTo(address, subject)).length, {
      timeout: timeoutMs,
      message: `"${subject}" mails to ${address}`,
    })
    .toBeGreaterThanOrEqual(count);
  return found;
}

/** The first `href` in a mail's HTML whose path is `path`. */
export function linkIn(mail: CaughtMail, path: string): string {
  const hrefs = [...mail.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  const link = hrefs.find((h) => new URL(h).pathname === path);
  expect(link, `no ${path} link in "${mail.subject}"`).toBeDefined();
  return link!;
}
