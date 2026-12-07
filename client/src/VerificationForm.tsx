import { safeLocal, safeSession } from "./storage";
import React, { useState } from "react";
import { useLocale, useT, hasKey, type Key, type Locale, type TFunc } from "./i18n";
import { EntryLink, EntryStatus, entryButtonStyle, entryInputStyle } from "./EntryUI";
import { panelButtonStyle, panelInputStyle, TONE_DANGER } from "./PanelUI";
import { reconnectWithToken } from "./db";
import { track } from "./track";
import { FS, TEXT_FAINT } from "./theme";

/**
 * An API failure as a sentence. The endpoint may answer with a catalogue key, with
 * English of its own, or with nothing at all; only the first can be translated, and
 * the second still beats a generic fallback.
 */
function apiErrorText(reported: string | null | undefined, fallback: Key, t: TFunc): string {
  if (reported && hasKey(reported)) return t(reported);
  return reported || t(fallback);
}

interface Props {
  /** Called when verification succeeds */
  onVerified: () => void;
  /** Called to cancel the flow (optional — hides cancel button if omitted) */
  onCancel?: () => void;
  /** Placeholder for the email input */
  emailPlaceholder?: string;
  /** Style variant: "panel" for compact side-panel usage, "page" for full-screen */
  variant?: "panel" | "page";
}

/**
 * Throws a catalogue key when the API names one, and the API's own English otherwise.
 *
 * Not translated here: this is a module-level helper with no component to hold a locale,
 * and the endpoint knows what went wrong far better than a generic message does.
 * `apiErrorText` turns whichever it is into a sentence at the call site.
 */
async function sendVerificationEmail(email: string, token: string, locale: Locale): Promise<void> {
  const res = await fetch("/api/send-verification-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // The code mail is written in the language the player is reading the game in.
    body: JSON.stringify({ email, token, locale }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.code || data.error || "verify.error.sendFailed");
}

/**
 * The one email flow: an address, a 6-digit code, done. It registers a guest, logs a
 * second device into an existing account, and changes an address already on file; the
 * server decides which of those it is from the address, so this form does not ask.
 *
 * Two skins rather than two components. The page skin is the login screen's own larger
 * type (see EntryUI); the panel skin draws from the shared panel language (PanelUI) so it
 * looks like the section of the User panel it sits in.
 */
export default function VerificationForm({
  onVerified,
  onCancel,
  emailPlaceholder,
  variant = "panel",
}: Props) {
  const t = useT();
  const locale = useLocale();
  const [step, setStepRaw] = useState<"email" | "code">(() => {
    return safeSession.getItem("verification_step") === "code" ? "code" : "email";
  });
  const [email, setEmail] = useState(() => safeSession.getItem("verification_email") || "");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const setStep = (s: "email" | "code") => {
    setStepRaw(s);
    safeSession.setItem("verification_step", s);
  };

  const handleRequestLink = async () => {
    if (sending) return;
    if (!email.includes("@")) {
      setError(t("verify.error.badEmail"));
      return;
    }
    setSending(true);
    setError("");
    try {
      await sendVerificationEmail(email, safeLocal.getItem("spacetimedb_token") || "", locale);
      safeSession.setItem("verification_email", email);
      setStep("code");
    } catch (err: unknown) {
      setError(apiErrorText(err instanceof Error ? err.message : null, "verify.error.sendFailed", t));
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    if (sending) return;
    if (code.length !== 6) {
      setError(t("verify.error.badCode"));
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, token: safeLocal.getItem("spacetimedb_token") || "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(apiErrorText(data.code || data.error, "verify.error.failed", t));
        return;
      }
      // If this device was linked as an alias of an existing account, reconnect
      // with its own token so the primary identity resolves on (re)connect.
      if (data.linked) {
        reconnectWithToken(safeLocal.getItem("spacetimedb_token") || "");
      }
      safeSession.removeItem("verification_step");
      safeSession.removeItem("verification_email");
      track("sign_up", { method: "email", linked: Boolean(data.linked) });
      onVerified();
    } catch {
      setError(t("verify.error.failed"));
    } finally {
      setSending(false);
    }
  };

  const isPage = variant === "page";

  const skin = {
    input: isPage ? entryInputStyle : { ...panelInputStyle, fontSize: FS.sm, padding: "8px 10px" },
    button: isPage ? entryButtonStyle({ size: "md" }) : panelButtonStyle({ size: "lg", block: true }),
    hintSize: isPage ? "0.9rem" : "0.75rem",
  };

  /** The way out of a step, and never the thing to press: a link on the page, the panel's
   *  quiet secondary button inside a panel. */
  const quiet = (label: string, onClick: () => void) =>
    isPage ? (
      <EntryLink key={label} onClick={onClick} style={{ fontSize: FS.sm }}>{label}</EntryLink>
    ) : (
      <button
        key={label}
        type="button"
        onClick={onClick}
        style={panelButtonStyle({ tone: "neutral", size: "lg", block: true })}
      >{label}</button>
    );

  // A real form per step, so Enter submits, a phone keyboard shows Go, and a password
  // manager sees a login. It replaced an onKeyDown check on each input.
  const formStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: isPage ? "center" : "stretch",
    gap: isPage ? 14 : 6,
    width: isPage ? "auto" : "100%",
  };

  const hint = (text: string) => (
    isPage
      ? <EntryStatus style={{ fontSize: skin.hintSize }}>{text}</EntryStatus>
      : <div style={{ color: TEXT_FAINT, fontSize: skin.hintSize }}>{text}</div>
  );

  return (
    <>
      {step === "email" ? (
        <form
          style={formStyle}
          onSubmit={(e) => { e.preventDefault(); void handleRequestLink(); }}
        >
          {/* The login page says what this is in its own heading, so the hint would be a
              second copy of it. In a panel there is no heading. */}
          {!isPage && hint(t("verify.enterEmail"))}
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={emailPlaceholder ?? t("verify.emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={skin.input}
            autoFocus
          />
          <button type="submit" disabled={sending} style={skin.button}>
            {sending ? t("verify.sending") : t("verify.sendCode")}
          </button>
          {onCancel && quiet(t("common.cancel"), onCancel)}
        </form>
      ) : (
        <form
          style={formStyle}
          onSubmit={(e) => { e.preventDefault(); void handleVerify(); }}
        >
          {/* Names the address. The generic "check your email" left somebody who mistyped
              it waiting for a code that went somewhere else. */}
          {hint(t("verify.codeSentTo", email))}
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={t("verify.codePlaceholder")}
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            style={skin.input}
            autoFocus
          />
          <button type="submit" disabled={sending} style={skin.button}>
            {sending ? t("verify.verifying") : t("verify.verify")}
          </button>
          {quiet(t("verify.reEnterEmail"), () => {
            setStep("email");
            setCode("");
            setError("");
          })}
          {onCancel && quiet(t("common.cancel"), onCancel)}
        </form>
      )}
      {error && (
        isPage
          ? <EntryStatus tone="danger">{error}</EntryStatus>
          : <div style={{ color: TONE_DANGER, fontSize: FS.xs }}>{error}</div>
      )}
    </>
  );
}
