import { useState, type CSSProperties, type MouseEvent } from "react";
import { sitePath, useLocale, useT, type Key } from "./i18n";
import { CYAN } from "./constants";
import { EntryLink, EntryScreen, EntrySpinner, EntryStatus, entryButtonStyle } from "./EntryUI";
import type { ConnectPhase } from "./db";
import VerificationForm from "./VerificationForm";

/** What each connect step is called on the splash. */
const PHASE_STATUS: Record<ConnectPhase, Key> = {
  connecting: "landing.statusConnecting",
  identity: "landing.statusAccount",
  loading: "landing.statusGalaxy",
  // Subscribed and usable, so what is left is the guest spawn this screen is waiting on.
  ready: "landing.statusEntering",
  // A connect attempt failing here is already covered by `connectFailed` (see the render
  // branch below); this only labels an in-flight retry between attempts.
  offline: "landing.statusConnecting",
};

/**
 * The screen behind the game. "/" is a server-rendered landing page that links here,
 * so most visitors arrive with `entering` set and never see the button: what is left
 * is the surface for a failed connection, a world still being generated, and a manual
 * retry.
 */
export function LandingScreen({ onPlay, onLogin, connectFailed, onRetry, guestError, generating, checking, entering, phase }: { onPlay: () => void; onLogin: () => void; connectFailed?: boolean; onRetry?: () => void; guestError?: string | null; generating?: boolean; checking?: boolean; entering?: boolean; phase?: ConnectPhase }) {
  const t = useT();
  const [clicked, setClicked] = useState(false);

  // Reset loading state when connection fails or a guest session is rejected.
  // Adjusting state during render (instead of in an effect) is the documented
  // pattern for reacting to a changed prop.
  const hasError = Boolean(connectFailed || guestError);
  const [prevHasError, setPrevHasError] = useState(hasError);
  if (hasError !== prevHasError) {
    setPrevHasError(hasError);
    if (hasError) setClicked(false);
  }

  // An entry started by the URL counts as loading too, but an error ends it: the
  // button has to come back for the retry, and `entering` does not clear itself.
  const loading = clicked || (Boolean(entering) && !hasError);

  const handlePlay = () => {
    if (loading) return;
    setClicked(true);
    onPlay();
  };

  const handleRetry = () => {
    setClicked(true);
    if (onRetry) onRetry();
  };

  // Everything from the first press to the game (or to a failure) is this: a spinner and
  // the step it is on. The wordmark and the prose belong to the page that got the visitor
  // here; repeating them at somebody who has already pressed Play says nothing.
  if (loading || hasError) {
    const status = connectFailed
      ? t("landing.connectFailed")
      : guestError
        ? guestError
        : generating
          // Not a failure: spawnAsGuest retries this on its own until the new galaxy is up.
          ? t("landing.generatingWorld")
          : checking
            // Only visible when Cloudflare decides this browser needs a real challenge;
            // an invisible solve finishes faster than this can be read.
            ? t("attest.checking")
            : t(PHASE_STATUS[phase ?? "connecting"]);
    return (
      <EntryScreen>
        {hasError ? (
          <button
            onClick={() => (connectFailed ? handleRetry() : handlePlay())}
            style={entryButtonStyle()}
            data-testid="retry"
          >{t("landing.retry")}</button>
        ) : (
          <EntrySpinner />
        )}
        <EntryStatus tone={hasError ? "danger" : "muted"} data-testid="connect-status">
          {status}
        </EntryStatus>
        {/* A guest session the server refused (one per device, or a world still filling)
            leaves the email form as the way in, so it has to stay reachable from here. */}
        <EntryLink onClick={onLogin}>{t("landing.login")}</EntryLink>
      </EntryScreen>
    );
  }

  return (
    <EntryScreen style={{ gap: 0 }}>
      <h1
        style={{
          fontSize: "clamp(2.5rem, 8vw, 6rem)",
          fontWeight: 900,
          color: CYAN,
          textShadow: "0 0 40px rgba(0,229,255,0.5), 0 0 80px rgba(0,229,255,0.2)",
          letterSpacing: "0.2em",
          marginBottom: 12,
          userSelect: "none",
        }}
      >
        SWARM
      </h1>
      {/* The H1 is the logo word, so this line carries what the game actually is, for
          anyone who reaches this screen without having read the landing page. */}
      <p
        style={{
          color: "#8a8aa8",
          fontSize: "clamp(0.8rem, 2.6vw, 0.98rem)",
          letterSpacing: "0.04em",
          textAlign: "center",
          padding: "0 20px",
          marginBottom: 34,
          userSelect: "none",
        }}
      >{t("landing.tagline")}</p>
      <button
        onClick={handlePlay}
        style={entryButtonStyle()}
        onMouseOver={(e) => {
          e.currentTarget.style.background = CYAN;
          e.currentTarget.style.color = "#000";
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = CYAN;
        }}
        data-testid="play"
      >
        {t("landing.play")}
      </button>
      <EntryLink onClick={onLogin} style={{ marginTop: 20 }}>{t("landing.login")}</EntryLink>
      <LandingFooter />
    </EntryScreen>
  );
}

/**
 * Footer on the entry screen: a way out to the pages that are not the game. The prose
 * that used to sit here was there because "/" rendered nothing a crawler could read;
 * the server-rendered landing page carries it now, so this is links only.
 */
function LandingFooter() {
  const t = useT();
  const locale = useLocale();
  const link: CSSProperties = {
    color: "#7a7a96",
    textDecoration: "none",
    borderBottom: "1px solid transparent",
  };
  const hover = (on: boolean) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.color = on ? CYAN : "#7a7a96";
  };
  return (
    <footer
      className="landing-footer"
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        padding: "0 20px 18px",
        textAlign: "center",
        fontSize: "0.78rem",
        lineHeight: 1.6,
        color: "#55556b",
      }}
    >
      <nav style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
        <a href={sitePath(locale, "/")} style={link} onMouseOver={hover(true)} onMouseOut={hover(false)}>{t("landing.navHome")}</a>
        <a href={sitePath(locale, "/wiki")} style={link} onMouseOver={hover(true)} onMouseOut={hover(false)}>{t("landing.navHowToPlay")}</a>
        <a href={sitePath(locale, "/wiki/strategy")} style={link} onMouseOver={hover(true)} onMouseOut={hover(false)}>{t("landing.navStrategy")}</a>
        <a href={sitePath(locale, "/leaderboard")} style={link} onMouseOver={hover(true)} onMouseOut={hover(false)}>{t("landing.navLeaderboard")}</a>
        <a
          href="https://discord.gg/82mEuFVGdN"
          rel="noopener"
          style={link}
          onMouseOver={hover(true)}
          onMouseOut={hover(false)}
        >
          Discord
        </a>
      </nav>
    </footer>
  );
}

/**
 * Logging in, signing up and getting an account back on another device are one flow: an
 * address, a code, done. The heading says both things it can be, because a player who
 * types an address the server already knows is recovering rather than registering, and
 * they should not have to pick the right button for that first.
 *
 * `blocked` means the player did not choose this screen: guest entry was refused and an
 * address is now the only way in, so the reason is stated and the way back out to guest
 * play is dropped rather than left there to fail again.
 */
/** Why guest entry was refused, one per refusal `play_as_guest` can return. */
export type GuestBlocked = "noFingerprint" | "deviceTaken" | "networkLimit";

const GUEST_BLOCKED_MESSAGE = {
  noFingerprint: "landing.guestNeedsAccount",
  deviceTaken: "landing.guestDeviceTaken",
  networkLimit: "landing.guestNetworkLimit",
} as const satisfies Record<GuestBlocked, string>;

export function LoginScreen({ onDone, blocked }: { onDone: () => void; blocked?: GuestBlocked | null }) {
  const t = useT();
  return (
    <EntryScreen>
      <h1 style={{ color: CYAN, fontSize: "1.4rem", letterSpacing: "0.08em", fontWeight: 700 }}>
        {t("verify.title")}
      </h1>
      {blocked ? (
        <EntryStatus tone="danger" style={{ marginBottom: 6 }} data-testid="guest-blocked">
          {t(GUEST_BLOCKED_MESSAGE[blocked])}
        </EntryStatus>
      ) : (
        <EntryStatus style={{ marginBottom: 6 }}>{t("verify.recoverHint")}</EntryStatus>
      )}
      <VerificationForm variant="page" onVerified={() => onDone()} />
      {!blocked && (
        <EntryLink onClick={() => onDone()} style={{ marginTop: 12, fontSize: "0.8rem" }}>
          {t("landing.skipAsGuest")}
        </EntryLink>
      )}
    </EntryScreen>
  );
}
