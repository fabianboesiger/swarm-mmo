import { useEffect, useState, useRef, useCallback, lazy, Suspense } from "react";
import { blockingNoticeStyle } from "./PanelUI";
import { findPlayerByHex, findPlayerPrivateByHex } from "./dbHelpers";
import { getLocale, tDefault, useFmt, useT } from "./i18n";
import { connect, onConnected, onConnectFailed, onConnectPhase, onTokenInvalid, hasToken, getConnectedIdentity, getFingerprint, reconnectToResolveIdentity, needsIdentityResolve, type ConnectPhase } from "./db";
import { useConnectionNotice } from "./useConnectionNotice";
import { isTouchDevice, useViewport } from "./useViewport";
import OverlayChip from "./OverlayChip";
import { bottomNoticeSlot } from "./bottomNotice";
import { DbConnection } from "./generated";
import {
  attest,
  isHumanCheckError,
  installHumanCheckHandler,
  lastCheckFailure,
  HUMAN_CHECK_EVENT,
} from "./attestation";
import GameCanvas, { type GameCanvasHandle } from "./GameCanvas";
import { LandingScreen, LoginScreen, type GuestBlocked } from "./LandingScreen";
import TopBar, { type ActivePopup } from "./TopBar";
import PanelGroupProvider from "./PanelGroupProvider";
import HudTour from "./HudTour";
import AwayRecap from "./AwayRecap";
import PatchNotesPanel from "./PatchNotesPanel";
import InstallPromptPanel from "./InstallPromptPanel";
import SalePopup from "./SalePopup";
import TipsPanel from "./TipsPanel";
import OutOfPlanetsDialog from "./OutOfPlanetsDialog";

// The side panels, one chunk each. At most one is mounted at a time and none is on the
// path to the first frame, so bundling them with the game put the whole set — the Command
// Center's query builder, the cosmetics gallery, the clan admin screens — in front of
// every player before they could see a planet.
//
// `QuestPanel` is not here: it renders unconditionally alongside the canvas.
const LeaderboardPanel = lazy(() => import("./LeaderboardPanel"));
const LogsPanel = lazy(() => import("./LogsPanel"));
const UserPanel = lazy(() => import("./UserPanel"));
const CosmeticsPanel = lazy(() => import("./CosmeticsPanel"));
const TechPanel = lazy(() => import("./TechPanel"));
const CommandCenterPanel = lazy(() => import("./CommandCenterPanel"));
const FocusPanel = lazy(() => import("./FocusPanel"));
const RecordPanel = lazy(() => import("./RecordPanel"));
const PlayerPanel = lazy(() => import("./PlayerPanel"));
const ChatPanel = lazy(() => import("./ChatPanel"));
const ClanPanel = lazy(() => import("./ClanPanel"));
const ModPanel = lazy(() => import("./ModPanel"));
const HelpPanel = lazy(() => import("./HelpPanel"));
const QuestPanel = lazy(() => import("./QuestPanel"));
import { BannedOverlay, BannedScreen, WarningNotice } from "./SanctionNotices";
import { ERR_BANNED } from "./moderation";
import { initPushIfEnabled } from "./pushNotifications";
import { aboveSelectionTray, isValidReferralCode, PLAY_PATH, REFERRAL_CODE_KEY } from "./constants";
import { cssVar } from "./palette";
import { ToastHost } from "./toast";
import { AnnouncerHost, announce } from "./announcer";
import LogAnnouncer from "./LogAnnouncer";
import FunnelTracker from "./FunnelTracker";
import QuestEvents from "./QuestEvents";
import { track } from "./track";
import { ShortcutsHost } from "./Shortcuts";
import { settleWithin, TimeoutError, withTimeout } from "./timeout";
import { isWorldGenerating, SPAWN_MAX_RETRIES, SPAWN_RETRY_MS, spawnFailureReason } from "./spawnRetry";
import { safeLocal, safeSession } from "./storage";
import { TUTORIAL_STARTED_KEY } from "./funnelBackfill";
import { FONT_MONO, FS, Z_NOTICE } from "./theme";
import { CinematicCamera } from "./cinematic/controller";
import { captionText } from "./cinematic/caption";
import { ClipStudio } from "./recording/clipStudio";
import RecordingChip from "./RecordingChip";

type Screen = "landing" | "login" | "game" | "banned";

// How long a brand-new account waits for the browser check before spawning anyway. The
// server decides whether the check was needed, so a slow or broken solve costs a refusal
// with a message rather than a splash that never moves. An invisible solve takes well
// under a second; this only ever fires for a challenge that is not completing.
const ATTEST_ENTRY_TIMEOUT_MS = 10_000;
// How long the spawn call may go unanswered. The SDK never rejects a pending reducer call
// when its socket dies quietly, so without this a half-open connection during entry was a
// spinner for good. Well above any real answer time, including a "being generated" refusal.
const SPAWN_CALL_TIMEOUT_MS = 20_000;
// How many unanswered spawn calls are retried over a fresh connection before giving up
// with an error the player can act on.
const SPAWN_MAX_TIMEOUTS = 3;
// How often the entry auto-focus re-asks for a body to centre on, and for how long. 2s
// covers a slow first subscription without leaving a timer running behind a player who
// really does hold nothing.
const FOCUS_RETRY_INTERVAL_MS = 100;
const FOCUS_RETRY_LIMIT = 20;

/**
 * Why guest entry was refused, and which line the login screen shows for it.
 *
 * Both cases mean the same thing to the player — this device does not get a guest, an email
 * does — but they are refused for different reasons and saying which one is the difference
 * between a message that explains itself and one that reads as a bug.
 */
type Blocked = GuestBlocked;
const BLOCKED_KEY = "guest_blocked";
// Marker substrings of the reducer's refusals, mirroring how GENERATING_MSG is matched.
// The server sends English (a cached PWA bundle can only show what it is given); a client
// that recognises the marker replaces it with translated copy. Kept in step by
// `both_refusals_carry_their_marker` in the module.
const GUEST_BLOCKED: [string, Blocked][] = [
  ["cannot start a guest session", "noFingerprint"],
  ["already has a guest account", "deviceTaken"],
  ["too many guest accounts", "networkLimit"],
];

function blockedFromError(msg: string): Blocked | null {
  return GUEST_BLOCKED.find(([marker]) => msg.includes(marker))?.[1] ?? null;
}

function savedBlocked(): Blocked | null {
  const saved = safeSession.getItem(BLOCKED_KEY);
  return GUEST_BLOCKED.find(([, reason]) => reason === saved)?.[1] ?? null;
}

/**
 * How this page load should enter the game.
 *
 * "/" is the server-rendered landing page and it links to PLAY_PATH, so a load here
 * means the visitor already pressed Play: entering directly is what they asked for,
 * and making them press a second button would be a step for nothing. The landing
 * screen below stays as the surface for connection failures and manual retries.
 */
function entryIntent(): "play" | "login" | "none" {
  const params = new URLSearchParams(window.location.search);
  if (params.get("login") === "1") return "login";
  return window.location.pathname === PLAY_PATH ? "play" : "none";
}

export default function App() {
  const [screen, setScreenRaw] = useState<Screen>(() => {
    const saved = safeSession.getItem("app_screen");
    if (saved === "login") return "login";
    return "landing";
  });
  // True while a user-initiated entry flow (play / login / initial resume) is still
  // waiting on the connection callback. Reconnects must re-run that callback while
  // this is set, or the landing screen stays on "CONNECTING..." forever even though
  // we are connected. Every flow ends in a setScreen, which clears it — so once the
  // user has landed somewhere, a later blip can no longer re-run the callback and
  // spawn them back into the game unbidden.
  const awaitingEntryRef = useRef(false);
  // True from mount when the URL says to enter straight away, so the landing screen
  // renders its connecting state rather than a PLAY button that is already pressed.
  const [entering, setEntering] = useState(() => entryIntent() !== "none");
  const setScreen = (s: Screen) => {
    awaitingEntryRef.current = false;
    setEntering(false);
    setScreenRaw(s);
    if (s === "login") {
      safeSession.setItem("app_screen", "login");
    } else {
      safeSession.removeItem("app_screen");
    }
  };
  const [conn, setConn] = useState<DbConnection | null>(null);
  const [myIdentity, setMyIdentity] = useState<string>("");
  // Gates SalePopup, which gates InstallPromptPanel, which in turn gates TipsPanel: a
  // returning player should read what changed before any other load-time popup, not
  // underneath it. Each starts false and
  // flips exactly once, whether or not the panel it guards had anything to show.
  const [patchNotesDone, setPatchNotesDone] = useState(false);
  const [saleDone, setSaleDone] = useState(false);
  const [installPromptDone, setInstallPromptDone] = useState(false);
  const [connectFailed, setConnectFailed] = useState(false);
  // Which step of the connect is in progress, for the splash to name. Observational only.
  const [connectPhase, setConnectPhase] = useState<ConnectPhase>("connecting");
  const [guestError, setGuestError] = useState<string | null>(null);
  // Set when the server (or the missing fingerprint below) refuses guest entry, and kept in
  // sessionStorage so a reload of the login screen still says why the form is being asked
  // for. Without that a refresh looks like the app just decided to demand an email.
  const [blocked, setBlocked] = useState<Blocked | null>(savedBlocked);
  const [generating, setGenerating] = useState(false);
  // True while the Turnstile solve for account creation is outstanding. Normally invisible:
  // the solve starts when the connection resolves and has finished long before this.
  const [checking, setChecking] = useState(false);
  // Why the browser check cannot be completed, so in-game actions are being refused, or
  // null while it is fine. Sticky: it clears on reload, once whatever is blocking Cloudflare
  // is gone. The reason is shown as well as the sentence, because it is the only thing that
  // tells a script blocker apart from an allowlist mistake in a player's bug report.
  const [checkBlocked, setCheckBlocked] = useState<string | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  // Unanswered spawn calls in the current entry attempt; see SPAWN_MAX_TIMEOUTS.
  const spawnTimeoutsRef = useRef(0);
  const [activePopup, setActivePopup] = useState<ActivePopup>(null);
  // Bumped on every paid quest completion: the resource bar pulses the credit figure.
  const [creditBump, setCreditBump] = useState(0);
  // The HUD tour: started once after the first quest, or again from Help.
  const [tour, setTour] = useState({ run: 0, force: false });
  const [viewedPlayerIdentity, setViewedPlayerIdentity] = useState<string | null>(null);
  const connectingRef = useRef(false);
  const connRef = useRef<DbConnection | null>(null);
  const pendingCallbacksRef = useRef<((c: DbConnection) => void)[]>([]);
  const gameRef = useRef<GameCanvasHandle>(null);
  // The cinematic camera and the recording session live as long as the game screen, so a
  // recording outlasts the panel that started it. See their files for why they hold state.
  const [cinematic] = useState(() => new CinematicCamera());
  const captionRef = useRef<() => string | null>(() => null);
  const [studio] = useState(() => new ClipStudio());
  useEffect(() => {
    studio.attach({
      mapCanvas: () => gameRef.current?.getMapCanvas() ?? null,
      setCapture: (spec) => gameRef.current?.setCapture(spec),
      caption: () => captionRef.current(),
      shortSide: isTouchDevice() ? 720 : 1080,
    });
    return () => studio.dispose();
  }, [studio]);
  const toggleRecordPanel = useCallback(() => setActivePopup((p) => (p === "record" ? null : "record")), []);
  const openRecordPanel = useCallback(() => setActivePopup("record"), []);

  const doConnect = (cb?: (c: DbConnection) => void) => {
    // Mark the flow as pending before `cb` can run — it may complete synchronously
    // below (already-connected case) and clear the flag again via setScreen.
    if (cb) awaitingEntryRef.current = true;
    if (connectingRef.current) {
      if (connRef.current) {
        if (cb) cb(connRef.current);
      } else if (cb) {
        pendingCallbacksRef.current.push(cb);
      }
      return;
    }
    connectingRef.current = true;
    setConnectFailed(false);

    connect();
    onConnectFailed(() => {
      // Only while entering: a failed reconnect inside the game is not a funnel exit.
      if (awaitingEntryRef.current) track("spawn_failed", { reason: "connect" });
      setConnectFailed(true);
    });
    onConnected((c, reconnect) => {
      connRef.current = c;
      setConn(c);
      setConnectFailed(false);
      const id = getConnectedIdentity();
      setMyIdentity(id);
      initPushIfEnabled();
      // Tell the server which language to write emails in. Everything drawn in the
      // browser reads the locale locally; the announcement email is composed in Node with
      // no request in scope, so the preference has to be on the row. Fire-and-forget: a
      // failure here costs a translated email, not a session.
      c.reducers.setLocale({ locale: getLocale() }).catch(() => {});
      // On reconnect, don't re-evaluate the screen — keep the user where they were.
      // Exception: an entry flow still waiting on this callback (spawn / resume),
      // which would otherwise strand the landing screen on "CONNECTING..." forever
      // even though we are connected.
      if (!reconnect || awaitingEntryRef.current) {
        if (cb) cb(c);
        // Flush any pending callbacks queued while connection was in progress
        const pending = pendingCallbacksRef.current.splice(0);
        for (const pendingCb of pending) pendingCb(c);
      }
    });
  };

  const hasPlayer = (c: DbConnection, identity: string): boolean =>
    findPlayerByHex(c, identity)?.eliminated === false;

  // Whether this identity owns an account at all, eliminated or not. `player` is subscribed
  // as `eliminated = false`, so somebody who was knocked out is missing from it entirely;
  // the owner-scoped `player_private` row carries no such filter. Used by the fingerprint
  // gate below, which must never stand between a returning player and their respawn.
  const hasAccount = (c: DbConnection, identity: string): boolean =>
    findPlayerPrivateByHex(c, identity) !== undefined;

  // Park the player on the login screen, saying why guest entry was refused. Always the
  // login screen, whatever the caller's error preference: the landing screen offers a PLAY
  // button, and pressing it again cannot work.
  const blockGuestEntry = (reason: Blocked) => {
    track("spawn_failed", { reason });
    safeSession.setItem(BLOCKED_KEY, reason);
    setBlocked(reason);
    setGuestError(null);
    setGenerating(false);
    connectingRef.current = false;
    setScreen("login");
  };

  const clearGuestBlock = () => {
    safeSession.removeItem(BLOCKED_KEY);
    setBlocked(null);
  };

  // A gated action was refused and re-solving did not fix it, so the player is clicking
  // into a void. Almost always a script blocker holding back challenges.cloudflare.com.
  useEffect(() => {
    installHumanCheckHandler();
    const onFailed = () => setCheckBlocked(lastCheckFailure() || "unknown");
    window.addEventListener(HUMAN_CHECK_EVENT, onFailed);
    return () => window.removeEventListener(HUMAN_CHECK_EVENT, onFailed);
  }, []);

  // Bumped by a Restart, which respawns in place without leaving the game screen, so the
  // camera still gets sent to the new home. See the focus effect below.
  const [homeChanged, setHomeChanged] = useState(0);

  // Shared by every place Restart can be triggered from (the Account panel, the
  // out-of-planets popup): close whatever panel asked for it and re-run the camera
  // auto-focus onto the fresh home.
  const handleRestart = useCallback(() => {
    setActivePopup(null);
    setHomeChanged((n) => n + 1);
  }, []);

  // Auto-focus player when entering the game screen (spawn / respawn), and again after a
  // Restart has moved the home.
  //
  // The player's rows arrive over the subscription, not with the screen change, so a single
  // delayed shot lands on nothing whenever the world is slow and leaves the camera parked at
  // the home coordinate. Retry until focus reports it found a body, then stop; give up after
  // FOCUS_RETRY_LIMIT so a genuinely empty empire is not polled forever.
  useEffect(() => {
    if (screen !== "game") return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts++;
      if (gameRef.current?.focusPlayer({ fitQuest: true }) || attempts >= FOCUS_RETRY_LIMIT) {
        clearInterval(timer);
      }
    }, FOCUS_RETRY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [screen, homeChanged]);

  useEffect(() => {
    onConnectPhase(setConnectPhase);
    onTokenInvalid(() => {
      setConn(null);
      setMyIdentity("");
      connectingRef.current = false;
      // The session this verdict was reached in is gone; the next entry attempt decides
      // again, rather than carrying a stale notice onto a screen that isn't showing it.
      clearGuestBlock();
      setScreen("landing");
    });
  }, []);

  // Spawn (or resume) the guest on connection `c`. Auto-retries the transient
  // "world is being generated" case with a friendly UI. `fromLogin` says the call came from
  // the login screen, which decides where a terminal failure lands (back to landing) and
  // exempts it from the fingerprint gate below.
  const spawnAsGuest = (c: DbConnection, fromLogin: boolean, attempt = 0) => {
    void (async () => {
      const id = getConnectedIdentity();
      if (hasPlayer(c, id)) {
        setGenerating(false);
        clearGuestBlock();
        setScreen("game");
        track("game_start", { new_player: false });
        return;
      }
      try {
        // The fingerprint exists to cap guest creation per device, so it is computed only
        // when a guest is about to be created: an identity with no account yet. An account
        // that already exists (a respawn) is entered without it, and a verified one is never
        // fingerprinted at all; the server records it for guests alone.
        const newPlayer = !hasAccount(c, id);
        const fingerprint = newPlayer ? await getFingerprint() : "";
        // Without a fingerprint the server cannot apply the one-guest-per-device cap, so it
        // refuses (`guest_entry` in the module). Answering here saves the round trip and
        // still works against a server that predates the rule. Two exemptions, both of which
        // only the server can judge, so they go through it: a player who has just verified an
        // email, and one who already has an account and may be here for a respawn.
        if (!fingerprint && !fromLogin && !hasAccount(c, id)) {
          blockGuestEntry("noFingerprint");
          return;
        }
        // Creating an account needs a passed browser check. `startAttestation` began one
        // as soon as the connection resolved, so this normally awaits a solve that has
        // already finished. A false here means the check is switched off, could not load,
        // or failed; go ahead and call anyway and let the server decide, so a Cloudflare
        // hiccup can never be the reason a new player cannot start.
        //
        // Only for a brand-new account. Resume and respawn are not attested server-side
        // (`require_attested` guards account creation alone), so a returning player is
        // never made to wait on the widget: a solve an extension has broken must not stand
        // between somebody and the account they already own. And even a new account waits
        // a bounded time, for the same reason.
        if (!hasAccount(c, id)) {
          setChecking(true);
          try {
            await settleWithin(attest(id), ATTEST_ENTRY_TIMEOUT_MS, false);
          } finally {
            setChecking(false);
          }
        }
        const referralCode = safeLocal.getItem(REFERRAL_CODE_KEY) ?? "";
        try {
          await withTimeout(
            c.reducers.playAsGuestReferred({ fingerprint, referralCode }),
            SPAWN_CALL_TIMEOUT_MS,
            "spawn",
          );
        } catch (err) {
          // No answer at all, which the SDK never turns into a rejection on its own. The
          // socket is presumed half-open: rebuild it, and the connected callback re-runs
          // this flow (awaitingEntryRef is still set). If the call did land server-side,
          // the re-run finds the player and simply enters.
          if (err instanceof TimeoutError && spawnTimeoutsRef.current < SPAWN_MAX_TIMEOUTS) {
            spawnTimeoutsRef.current += 1;
            console.warn(`Spawn call unanswered (${spawnTimeoutsRef.current}), reconnecting...`);
            reconnectToResolveIdentity();
            return;
          }
          throw err;
        }
        // One-shot, and cleared only once the call has landed so the retry path below
        // keeps it. The server honours it for a brand-new account only, so leaving it
        // would attach this invite to whatever account is created next in this browser.
        safeLocal.removeItem(REFERRAL_CODE_KEY);
        // If a link arrived for this device after we connected (the email login re-points
        // every alias of the account it discards), reconnect to resolve our primary identity
        // first; the reconnect re-runs this flow with the correct identity before we enter
        // the game, so GameCanvas mounts once with the right identity.
        if (needsIdentityResolve()) {
          reconnectToResolveIdentity();
          return;
        }
        setGenerating(false);
        clearGuestBlock();
        setScreen("game");
        track("game_start", { new_player: newPlayer });
        if (newPlayer) safeLocal.setItem(TUTORIAL_STARTED_KEY, "1");
      } catch (err) {
        const msg = err instanceof TimeoutError
          ? tDefault("landing.spawnTimedOut")
          : err instanceof Error ? err.message : tDefault("landing.guestFailed");
        // The world is full and the server is provisioning a fresh galaxy — not a real
        // failure. Show a "generating" state and retry until the new galaxy is ready.
        if (isWorldGenerating(msg) && attempt < SPAWN_MAX_RETRIES) {
          setGuestError(null);
          setGenerating(true);
          retryTimerRef.current = window.setTimeout(
            () => spawnAsGuest(c, fromLogin, attempt + 1),
            SPAWN_RETRY_MS,
          );
          return;
        }
        // A banned account (or a removed player's device) is not let back in. Said on a
        // screen of its own: there is nothing to retry and no other way in.
        if (msg === ERR_BANNED) {
          setGenerating(false);
          connectingRef.current = false;
          setScreen("banned");
          return;
        }
        // Refused because this device gets no guest. Not an error to retry: it needs an
        // email, so the login screen is where the flow continues.
        const reason = blockedFromError(msg);
        if (reason) {
          blockGuestEntry(reason);
          return;
        }
        track("spawn_failed", { reason: spawnFailureReason(msg, err instanceof TimeoutError) });
        setGenerating(false);
        setGuestError(
          isWorldGenerating(msg)
            ? tDefault("landing.worldGenerating")
            // `guestError` is rendered verbatim, so a server refusal code has to be
            // translated here or the player reads the token itself.
            : isHumanCheckError(msg)
              ? tDefault("attest.required")
              : msg,
        );
        connectingRef.current = false;
        // Terminal failure: the user is parked on the landing screen with an error,
        // so this flow is over even when we don't navigate.
        awaitingEntryRef.current = false;
        if (fromLogin) setScreen("landing");
      }
    })();
  };

  const handlePlay = () => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setConnectFailed(false);
    setGuestError(null);
    spawnTimeoutsRef.current = 0;
    doConnect((c) => spawnAsGuest(c, false));
  };

  // Entry from the login screen, whether by a verified code or by "play as guest instead".
  //
  // Hands the wait to the landing splash rather than leaving the form on screen: the form
  // has nothing to show for the connect, the browser check or a world still generating, and
  // a player who had just pressed Verify saw the button come back and nothing else. The
  // landing screen in its `entering` state already renders every one of those, and a
  // terminal failure lands there anyway (see `spawnAsGuest`), so the flow now starts where
  // it would have ended.
  const enterFromLogin = () => {
    // Reset connecting state so doConnect re-evaluates after a potential token swap.
    connectingRef.current = false;
    setGuestError(null);
    spawnTimeoutsRef.current = 0;
    // Not `setScreen`: that would clear `entering`, and this screen is the splash, not
    // the button. `app_screen` is dropped so a reload mid-entry resumes instead of
    // asking for the code again.
    safeSession.removeItem("app_screen");
    setEntering(true);
    setScreenRaw("landing");
    doConnect((c) => spawnAsGuest(c, true));
  };

  const handleRetry = () => {
    connectingRef.current = false;
    setConnectFailed(false);
    handlePlay();
  };

  // Cancel any pending guest-spawn retry when App unmounts.
  useEffect(() => () => {
    if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
  }, []);

  // Stable identity so the memoized GameCanvas is not re-rendered by every App render.
  // Declared here, above the early returns below, so the hook order never varies.
  //
  // A player card opened from another panel (the leaderboard, the clan, chat) closes back
  // to that panel rather than to the map, so browsing a list of players does not mean
  // reopening the list after every card. The ref mirrors `activePopup` so this callback
  // can stay stable.
  const activePopupRef = useRef(activePopup);
  useEffect(() => { activePopupRef.current = activePopup; }, [activePopup]);
  const [playerReturnTo, setPlayerReturnTo] = useState<ActivePopup>(null);
  const openPlayerPanel = useCallback((identity: string) => {
    const from = activePopupRef.current;
    if (from !== "player") setPlayerReturnTo(from);
    setViewedPlayerIdentity(identity);
    setActivePopup("player");
  }, []);

  const handleLogin = () => {
    doConnect(() => setScreen("login"));
  };

  // Read the URL once on mount, act on what it asks, then erase it. A query string is a
  // one-shot instruction — "log in", "here's a referral code", "here's how the Stripe
  // checkout went" — not a standing description of this session, so a refresh must decide
  // from session state instead of replaying it. That is what used to send a linked player
  // back to the login screen on every reload after following a `?login=1` link: nothing
  // ever cleared the param, so the browser back-button-proof identity check (`entryIntent`)
  // read it as a fresh ask forever.
  //
  // Login is checked before a plain PLAY_PATH load: somebody who followed "Log in instead"
  // wants the form, not to be resumed into the guest session they already have. `screen`
  // (restored from sessionStorage above) and `blocked` cover the two ways a login is still
  // wanted even though the URL itself no longer says so: a refresh mid-verification, and one
  // while guest entry is refused (the email form's requests all carry the stored token, so
  // it still needs the connection — just not another spawn attempt, which would be refused
  // again and only redraw the same screen).
  //
  // Effects run twice on mount in StrictMode dev/tests, and erasing the URL is not
  // idempotent across that pair: the first pass's cleanup cancels its own deferred action
  // before it fires, so only the second pass's action actually runs — and if the first pass
  // had already stripped the URL, the second pass reads a `login` intent that is already
  // gone and falls through to a guest spawn instead. So the URL is erased inside the
  // deferred action itself, the one guaranteed to run at most once, never in the body both
  // passes execute.
  useEffect(() => {
    const intent = entryIntent();
    const ref = new URLSearchParams(window.location.search).get("ref");

    const enter = () => {
      if (window.location.search) {
        window.history.replaceState({}, "", window.location.pathname);
      }
      if (ref && isValidReferralCode(ref)) {
        // In localStorage, not sessionStorage: it has to outlive the landing page, since
        // the guest account is only created when PLAY is clicked, which may be after a
        // reload.
        safeLocal.setItem(REFERRAL_CODE_KEY, ref.trim().toUpperCase());
      }
      if (intent === "login" || screen === "login" || blocked) {
        handleLogin();
      } else if (intent === "play") {
        // Between `play_click` on the site and `game_start`: separates a page that never
        // loaded from an entry that failed.
        track("play_page_loaded");
        handlePlay();
      } else if (hasToken()) {
        // Neither: the shell opened on its own at some other path, so resume whatever
        // session the stored token belongs to, if any.
        doConnect((c) => setScreen(hasPlayer(c, getConnectedIdentity()) ? "game" : "landing"));
      }
    };

    // Deferred by a tick: `enter` sets state on its way to a connection, and doing that in
    // the effect body would re-render the tree before the entry screen has painted, so the
    // "CONNECTING..." state would never be seen.
    const timer = window.setTimeout(enter, 0);
    return () => clearTimeout(timer);
    // Mount only: the URL and the restored screen/blocked state are read once, and
    // re-running this when a handler's identity changes would re-enter the game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Called unconditionally, above every early return below, per the rules of hooks — the
  // notice itself only renders once the game screen is reached.
  const connNotice = useConnectionNotice(connectPhase);
  const { phone } = useViewport();
  const t = useT();
  const fmt = useFmt();
  // The recording's caption, in the player's language; the studio reads it every frame.
  useEffect(() => {
    captionRef.current = () => {
      const c = cinematic.caption();
      return c ? captionText(c, t, fmt) : null;
    };
  }, [cinematic, t, fmt]);

  // The tab title in the player's language: it is the first thing a screen reader says
  // about the page, and index.html can only ship the English one.
  useEffect(() => {
    document.title = t("a11y.pageTitle");
  }, [t]);

  // F opens the Focus panel from anywhere outside a text field: the keyboard way into
  // playing without the map, and a quicker route than the top bar for everyone else. V opens
  // the recording panel the same way.
  useEffect(() => {
    if (screen !== "game") return;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key !== "f" && key !== "v") return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      e.preventDefault();
      const panel = key === "f" ? "focus" : "record";
      setActivePopup((p) => (p === panel ? null : panel));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen]);

  // Said as well as shown: the chips below are visual, and a screen-reader player is the one
  // who most needs to hear that nothing they do is landing. Assertive, since it explains
  // every failure that follows.
  useEffect(() => {
    if (screen !== "game" || connNotice === "ok") return;
    announce(t(connNotice === "offline" ? "conn.offline" : "conn.reconnecting"), "assertive");
  }, [connNotice, screen, t]);
  useEffect(() => {
    if (checkBlocked) announce(t("attest.blocked"), "assertive");
  }, [checkBlocked, t]);

  if (screen === "landing") {
    return <LandingScreen onPlay={handlePlay} onLogin={handleLogin} connectFailed={connectFailed} onRetry={handleRetry} guestError={guestError} generating={generating} checking={checking} entering={entering} phase={connectPhase} />;
  }

  if (screen === "login") {
    return <LoginScreen blocked={blocked} onDone={enterFromLogin} />;
  }

  if (screen === "banned") {
    return <BannedScreen conn={conn} myIdentity={myIdentity} />;
  }

  if (!conn) return null;

  // dvh, not vh, matching what index.html sets on html/body/#root: on mobile browsers vh
  // is the taller layout viewport, which put the bottom row of chrome under the URL bar.
  return (
    <main style={{ position: "relative", width: "100vw", height: "100dvh", overflow: "hidden" }}>
      {/* First in the tab order: the map is a picture to a screen reader, and the Focus
          panel is where it can be played. Visually hidden until focused. */}
      <a
        href="#focus"
        className="skip-link"
        onClick={(e) => { e.preventDefault(); setActivePopup("focus"); }}
      >
        {t("a11y.skipToFocus")}
      </a>
      <GameCanvas ref={gameRef} conn={conn} myIdentity={myIdentity} onPlayerSelect={openPlayerPanel} cinematic={cinematic} onOpenRecord={toggleRecordPanel} />
      <TopBar
        conn={conn}
        myIdentity={myIdentity}
        activePopup={activePopup}
        setActivePopup={setActivePopup}
        creditBump={creditBump}
      />
      {/* No fallback: a panel chunk is a few kB from the same origin, and flashing a
          spinner into the slot for one frame reads worse than the panel simply appearing. */}
      <PanelGroupProvider conn={conn} myIdentity={myIdentity} activePopup={activePopup} setActivePopup={setActivePopup}>
      <Suspense fallback={null}>
        {activePopup === "help" && <HelpPanel onClose={() => setActivePopup(null)} onReplayTour={() => { setActivePopup(null); setTour((s) => ({ run: s.run + 1, force: true })); }} />}
        {activePopup === "quests" && <QuestPanel conn={conn} myIdentity={myIdentity} onClose={() => setActivePopup(null)} />}
        {activePopup === "leaderboard" && <LeaderboardPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} onFocusIdentity={openPlayerPanel} />}
        {activePopup === "logs" && <LogsPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} onFocusPlanet={(x, y) => { gameRef.current?.focusPlanet(x, y); if (phone) setActivePopup(null); }} />}
        {activePopup === "chat" && <ChatPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} onViewPlayer={openPlayerPanel} />}
        {activePopup === "clan" && <ClanPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} onViewPlayer={openPlayerPanel} />}
        {activePopup === "user" && <UserPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} onRestart={handleRestart} onOpenModeration={() => setActivePopup("moderation")} />}
        {activePopup === "moderation" && <ModPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} onViewPlayer={openPlayerPanel} />}
        {activePopup === "cosmetics" && <CosmeticsPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} />}
        {activePopup === "tech" && <TechPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} />}
        {activePopup === "command" && <CommandCenterPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} canvasRef={gameRef} />}
        {activePopup === "record" && <RecordPanel conn={conn} onClose={() => setActivePopup(null)} canvasRef={gameRef} cinematic={cinematic} studio={studio} />}
        {activePopup === "focus" && <FocusPanel conn={conn} myIdentity={myIdentity} open onClose={() => setActivePopup(null)} canvasRef={gameRef} />}
        {activePopup === "player" && <PlayerPanel key={viewedPlayerIdentity} conn={conn} myIdentity={myIdentity} viewedIdentity={viewedPlayerIdentity} open onClose={() => setActivePopup(playerReturnTo)} onFocusMap={(id) => { gameRef.current?.focusIdentity(id); if (phone) setActivePopup(null); }} />}
      </Suspense>
      </PanelGroupProvider>
      <RecordingChip studio={studio} onFinished={openRecordPanel} />
      <AnnouncerHost />
      <LogAnnouncer conn={conn} myIdentity={myIdentity} />
      <FunnelTracker conn={conn} myIdentity={myIdentity} />
      <QuestEvents conn={conn} myIdentity={myIdentity} onReward={() => setCreditBump((n) => n + 1)} onFirstQuest={() => setTour((s) => ({ run: s.run + 1, force: false }))} />
      <HudTour run={tour.run} force={tour.force} />
      <AwayRecap conn={conn} myIdentity={myIdentity} onShowGoal={() => setActivePopup("quests")} />
      <ToastHost phone={phone} />
      <ShortcutsHost />
      {connNotice !== "ok" && (
        // Z_NOTICE: above every side panel (SidePanel is Z_PANEL, and goes full-width on a
        // phone), since a player with a panel open is exactly who most needs to be told a
        // reducer call will not land. Below ConfirmDialog's 2000. Offsets sit one rung
        // above the lockout notice (64 / 120px+inset) and the toast (24 / 80px+inset), so
        // all three stack without overlapping.
        <OverlayChip
          testId="connection-notice"
          ariaHidden
          style={{
            position: "absolute",
            bottom: aboveSelectionTray(phone ? 96 : 104),
            ...bottomNoticeSlot(phone),
            padding: "6px 12px",
            pointerEvents: "none",
            zIndex: Z_NOTICE,
            color: cssVar.alert,
          }}
        >
          {t(connNotice === "offline" ? "conn.offline" : "conn.reconnecting")}
        </OverlayChip>
      )}
      {checkBlocked && (
        <div
          data-testid="check-blocked"
          style={{ ...blockingNoticeStyle, maxWidth: "min(90vw, 42rem)", fontWeight: 500, textAlign: "center" }}
        >
          {t("attest.blocked")}
          <div style={{ marginTop: "0.25rem", opacity: 0.65, fontFamily: FONT_MONO, fontSize: FS.xs, lineHeight: 1.3 }}>
            {checkBlocked}
          </div>
        </div>
      )}
      {/* Last, so they mount over everything, and inside this branch so none can ever land
          on top of the connecting splash. Patch notes read before the sale offer, which reads
          before the install popup, which reads before the tip, so each is held back until the one before it has had its
          turn, shown or not. */}
      <PatchNotesPanel
        conn={conn}
        myIdentity={myIdentity}
        onDone={() => setPatchNotesDone(true)}
      />
      {patchNotesDone && (
        <SalePopup conn={conn} myIdentity={myIdentity} onDone={() => setSaleDone(true)} />
      )}
      {saleDone && (
        <InstallPromptPanel conn={conn} myIdentity={myIdentity} onDone={() => setInstallPromptDone(true)} />
      )}
      {installPromptDone && <TipsPanel conn={conn} myIdentity={myIdentity} />}
      <OutOfPlanetsDialog conn={conn} myIdentity={myIdentity} onRestart={handleRestart} />
      <WarningNotice conn={conn} myIdentity={myIdentity} />
      <BannedOverlay conn={conn} myIdentity={myIdentity} />
    </main>
  );
}
