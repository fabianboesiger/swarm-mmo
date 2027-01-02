// Transactional email: the templates, the recipient parsing, and a thin wrapper around the
// Resend client. server.ts owns when a mail goes out; this module owns what it says and
// whether Resend accepted it.

import type { Resend } from "resend";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./i18n/locale.js";
import type { TFunc } from "./i18n/t.js";
import { ACCENT, FONT_FAMILY, FS, MAP_BG, PANEL_BG, PANEL_BORDER, TEXT_COLOR, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./theme";

export interface EmailRecipient {
  email: string;
  locale: Locale;
}

/**
 * A mail before it has a sender, a recipient or its frame: the HTML inside the card, and
 * the small print under the rule.
 */
export interface MailContent {
  subject: string;
  body: string;
  footer: string;
  headers?: Record<string, string>;
}

export interface OutgoingMail extends MailContent {
  to: string;
}

/**
 * The value inside a SpacetimeDB `Option` as the SQL endpoint encodes it: a sum of
 * `[0, value]` for `some` and `[1, []]` for `none`.
 */
function optionValue(raw: unknown): unknown {
  return Array.isArray(raw) && raw.length === 2 && raw[0] === 0 ? raw[1] : undefined;
}

/**
 * Rows of `SELECT pe.email, pp.locale ...` into recipients. An unset or unpublished locale
 * means English.
 */
export function parseEmailRecipients(data: unknown): EmailRecipient[] {
  if (!Array.isArray(data) || data.length === 0) return [];
  const rows = (data[0] as { rows?: unknown } | null)?.rows;
  if (!Array.isArray(rows)) return [];
  const out: EmailRecipient[] = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const email = typeof row[0] === "string" ? row[0] : "";
    const tag = optionValue(row[1]);
    if (email) out.push({ email, locale: isLocale(tag) ? tag : DEFAULT_LOCALE });
  }
  return out;
}

const FOOTER_STYLE = `color:${TEXT_GHOST};font-size:${FS.xs}px;margin:0;`;

export function verificationMail(t: TFunc, code: string, expiryMinutes: number): MailContent {
  return {
    subject: t("email.verify.subject"),
    body: `<p style="color:${TEXT_MUTED};margin:0 0 24px;">${t("email.verify.lead")}</p>
    <div style="font-size:${FS.xxl}px;font-weight:bold;letter-spacing:0.3em;color:${ACCENT};text-align:center;padding:16px;background:${PANEL_BG};border-radius:8px;">${code}</div>`,
    footer: `<p style="${FOOTER_STYLE}">${t("email.verify.expires", expiryMinutes)}</p>`,
  };
}

/** `publicUrl` is this deployment's own origin: the galaxy only exists in its database. */
export function newGalaxyMail(t: TFunc, publicUrl: string, unsubscribeUrl: string): MailContent {
  return {
    subject: t("email.newGalaxy.subject"),
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    body: `<p style="color:${TEXT_COLOR};margin:0 0 12px;">${t("email.newGalaxy.lead")}</p>
    <p style="color:${TEXT_COLOR};margin:0 0 24px;">${t("email.newGalaxy.body")}</p>
    <p style="color:${TEXT_COLOR};margin:0 0 24px;"><a href="${publicUrl}" style="color:${ACCENT};text-decoration:underline;">${t("email.newGalaxy.cta")}</a></p>`,
    footer: `<p style="${FOOTER_STYLE}"><a href="${unsubscribeUrl}" style="color:${TEXT_GHOST};">${t("email.unsubscribe")}</a></p>`,
  };
}

/** Text a player typed, made safe to drop into a mail's HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * One watch alert. The sentence is the log line's own (`log.watch`), so the mail and the
 * Logs panel say the same thing. `offUrl` turns email off for this watch only.
 */
export function watchAlertMail(
  t: TFunc,
  publicUrl: string,
  alert: { presetName: string; subject: string; count: number },
  offUrl: string,
): MailContent {
  const name = escapeHtml(alert.presetName);
  return {
    subject: t("email.watch.subject", alert.presetName),
    headers: {
      "List-Unsubscribe": `<${offUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    body: `<p style="color:${TEXT_COLOR};margin:0 0 24px;">${t("log.watch", name, alert.subject, String(alert.count))}</p>
    <p style="color:${TEXT_COLOR};margin:0 0 24px;"><a href="${publicUrl}" style="color:${ACCENT};text-decoration:underline;">${t("email.watch.cta")}</a></p>`,
    footer: `<p style="${FOOTER_STYLE}"><a href="${offUrl}" style="color:${TEXT_GHOST};">${t("email.watch.off")}</a></p>`,
  };
}

/**
 * The finished subject and HTML, in the card every mail is drawn in.
 *
 * `label` marks a mail from a non-live server, with that server's host. Staging mails the
 * players registered on staging, who are often registered on the live server with the same
 * address; without the label the two mails are identical, and unsubscribing on one server
 * leaves the other.
 */
export function renderMail(
  mail: MailContent,
  label: { name: string; host: string } | undefined,
): { subject: string; html: string } {
  const note = label ? `<p style="${FOOTER_STYLE}margin-bottom:8px;">${label.name}: ${label.host}</p>\n    ` : "";
  return {
    subject: label ? `[${label.name}] ${mail.subject}` : mail.subject,
    html: `<div style="font-family:${FONT_FAMILY};max-width:500px;margin:0 auto;padding:32px;background:${MAP_BG};color:${TEXT_STRONG};border-radius:12px;">
    <h2 style="color:${ACCENT};margin:0 0 16px;">SWARM</h2>
    ${mail.body}
    <hr style="border:none;border-top:1px solid ${PANEL_BORDER};margin:24px 0;">
    ${note}${mail.footer}
  </div>`,
  };
}

/** Resend's limit on one batch request. */
export const BATCH_LIMIT = 100;

export function chunk<T>(items: readonly T[], size: number): T[][] {
  if (size < 1) throw new Error(`chunk size must be positive, got ${size}`);
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** The two Resend calls this module makes, so tests can pass a fake. */
export type ResendClient = {
  emails: Pick<Resend["emails"], "send">;
  batch: Pick<Resend["batch"], "send">;
};

export interface MailerConfig {
  from: string;
  /** Unset on the live server. */
  label?: { name: string; host: string };
}

/**
 * The Resend client with its errors surfaced. Resend answers a refused mail with
 * `{ error }` instead of throwing, so a bare `await resend.emails.send()` treats a
 * rejection as success.
 */
export class Mailer {
  private readonly client: ResendClient;
  private readonly config: MailerConfig;

  constructor(client: ResendClient, config: MailerConfig) {
    this.client = client;
    this.config = config;
  }

  private finish(mail: OutgoingMail) {
    return {
      ...renderMail(mail, this.config.label),
      headers: mail.headers,
      to: mail.to,
      from: this.config.from,
    };
  }

  /** Throws when Resend refuses the mail. */
  async send(mail: OutgoingMail): Promise<void> {
    const { error } = await this.client.emails.send(this.finish(mail));
    if (error) throw new Error(`Resend refused the mail: ${error.name}: ${error.message}`);
  }

  /**
   * Send in as few requests as Resend allows. A refused batch is logged and counted; the
   * remaining batches still go.
   */
  async sendBatch(mails: readonly OutgoingMail[]): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;
    for (const part of chunk(mails, BATCH_LIMIT)) {
      const { error } = await this.client.batch.send(part.map((m) => this.finish(m)));
      if (error) {
        console.error(`[email] Resend refused a batch of ${part.length}: ${error.name}: ${error.message}`);
        failed += part.length;
      } else {
        sent += part.length;
      }
    }
    return { sent, failed };
  }
}

/**
 * The mailer for this process, or null when no Resend key is configured. A key without a
 * sender address is a configuration error, not a reason to guess one.
 */
export function createMailer(
  env: Record<string, string | undefined>,
  makeClient: (apiKey: string) => ResendClient,
): Mailer | null {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return null;
  const from = env.RESEND_FROM_EMAIL;
  if (!from) throw new Error("RESEND_API_KEY is set but RESEND_FROM_EMAIL is not");
  const name = env.MAIL_ENVIRONMENT_LABEL;
  if (name && !env.PUBLIC_URL) throw new Error("MAIL_ENVIRONMENT_LABEL is set but PUBLIC_URL is not");
  const label = name ? { name, host: new URL(env.PUBLIC_URL!).host } : undefined;
  return new Mailer(makeClient(apiKey), { from, label });
}
