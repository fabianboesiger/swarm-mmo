import { useState } from "react";
import { sitePath, useLocale, useT } from "./i18n";
import { DbConnection } from "./generated";
import RestartConfirmDialog from "./RestartConfirmDialog";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import { Pencil } from "lucide-react";
import SidePanel from "./SidePanel";
import VerificationForm from "./VerificationForm";
import { MAX_USERNAME_LENGTH } from "./constants";
import {
  PanelBox,
  panelButtonStyle,
  panelInputStyle,
  TONE_DANGER,
  textButtonStyle,
  canHover,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { setTipsEnabled, tipsEnabled } from "./tips";
import { eventAnnouncementsEnabled, setEventAnnouncementsEnabled } from "./LogAnnouncer";
import { COLOUR_VISION_MODES, parseColourVision, setColourVision, useColourVision } from "./colourVision";
import { setRelationColours, useRelationColours } from "./mapColours";
import { useRestartPlayer } from "./useRestartPlayer";
import { REDUCER_CALL_TIMEOUT_MS, withTimeout } from "./timeout";
import { isSubmitEnter } from "./submitKey";
import { useEscapeToClose } from "./escapeLayer";
import { safeLocal } from "./storage";
import { ACCENT, CAUTION, CAUTION_LINE, CAUTION_SOFT, FS, TEXT_FAINT, TEXT_MUTED, TEXT_STRONG, Z_PANEL } from "./theme";

export default function UserPanel({ conn, myIdentity, open, onClose, onRestart, onOpenModeration }: { conn: DbConnection; myIdentity: string; open: boolean; onClose: () => void; onRestart: () => void; onOpenModeration: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [step, setStep] = useState<"idle" | "verify">("idle");
  // The username edit's own error. The email form keeps its errors to itself; this used to
  // be one slot shared with it, which is why it was passed in and cleared from there.
  const [nameError, setNameError] = useState("");
  const [sending, setSending] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [restartConfirm, setRestartConfirm] = useState(false);
  const { restart, restarting, error: restartError, clearError: clearRestartError } =
    useRestartPlayer(conn, onRestart);
  const [logOutConfirm, setLogOutConfirm] = useState(false);
  // A browser preference rather than account state: it is stored in localStorage, so it does
  // not follow the player to another device and there is no reducer behind it.
  const [showTips, setShowTips] = useState(() => tipsEnabled());
  const [announceEvents, setAnnounceEvents] = useState(eventAnnouncementsEnabled);
  const colourMode = useColourVision();
  const relations = useRelationColours();

  useDbChange([conn.db.player, conn.db.player_private]);

  const player = [...conn.db.player.iter()].find(
    (p) => hexOf(p.identity) === myIdentity
  );
  // emailUnsubscribed lives on the owner-only companion row.
  const priv = [...conn.db.player_private.iter()].find(
    (p) => hexOf(p.identity) === myIdentity
  );
  const playerEmail = player?.verified ?? false;
  const username = player?.username || t("user.guest");
  const displayName = username;

  // Adjust state during render when the verified-email status changes — the
  // documented alternative to syncing derived state in an effect.
  const [prevPlayerEmail, setPrevPlayerEmail] = useState(playerEmail);
  if (playerEmail !== prevPlayerEmail) {
    setPrevPlayerEmail(playerEmail);
    if (playerEmail && step === "verify") setStep("idle");
  }

  const logOut = () => {
    safeLocal.removeItem("spacetimedb_token");
    // Navigate to the landing page rather than reloading: a reload at /play would
    // re-run the entry flow and spawn a fresh guest account on the way out.
    window.location.assign(sitePath(locale, "/"));
  };

  const handleSaveName = async () => {
    if (sending) return;
    const trimmed = nameInput.trim();
    if (!trimmed || trimmed.length > MAX_USERNAME_LENGTH) {
      setNameError(t("user.error.usernameLength", MAX_USERNAME_LENGTH));
      return;
    }
    setSending(true);
    setNameError("");
    try {
      await withTimeout(conn.reducers.setUsername({ username: trimmed }), REDUCER_CALL_TIMEOUT_MS, "set_username");
      setEditingName(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setNameError(t(msg.includes("already taken") ? "user.error.usernameTaken" : "user.error.usernameFailed"));
    } finally {
      setSending(false);
    }
  };

  const cancelNameEdit = () => { setEditingName(false); setNameError(""); };
  // A layer over the panel's own, or Escape would close the whole panel instead.
  useEscapeToClose(playerEmail && editingName, cancelNameEdit, Z_PANEL);

  const inputStyle: React.CSSProperties = { ...panelInputStyle, fontSize: FS.sm, padding: "8px 10px" };

  // Log out and Restart are borderless on purpose: they sit below the panel's real
  // actions and should not compete with them until the pointer is on one.
  const accountTextButtonStyle: React.CSSProperties = {
    ...textButtonStyle,
    fontSize: FS.xs,
    padding: "6px 0",
    textAlign: "center",
    marginTop: 4,
  };
  const textButtonHover = canHover()
    ? {
        onMouseOver: (e: React.MouseEvent<HTMLButtonElement>) => (e.currentTarget.style.color = TONE_DANGER),
        onMouseOut: (e: React.MouseEvent<HTMLButtonElement>) => (e.currentTarget.style.color = TEXT_FAINT),
      }
    : {};

  return (
    <SidePanel title={t("panel.account")} open={open} onClose={onClose}>
      {/* Username display with inline edit (registered only) */}
      {playerEmail && editingName ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input
            type="text"
            placeholder={t("user.usernamePlaceholder")}
            maxLength={MAX_USERNAME_LENGTH}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => { if (isSubmitEnter(e)) void handleSaveName(); }}
            style={inputStyle}
            autoFocus
          />
          <button
            onClick={() => void handleSaveName()}
            disabled={sending}
            style={{ ...panelButtonStyle({ size: "lg" }), flexShrink: 0 }}
          >
            {sending ? t("common.saving") : t("common.ok")}
          </button>
          {/* Escape cancels on a keyboard; this is the same for a finger. */}
          <button
            onClick={cancelNameEdit}
            disabled={sending}
            style={{ ...panelButtonStyle({ size: "lg", tone: "neutral" }), flexShrink: 0 }}
          >
            {t("common.cancel")}
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div data-user-content style={{ color: TEXT_STRONG, fontSize: FS.md, fontWeight: 600 }}>{displayName}</div>
          {playerEmail && (
            <button
              onClick={() => { setNameInput(username); setEditingName(true); setNameError(""); }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 2,
                display: "flex",
                alignItems: "center",
              }}
              title={t("user.editUsername")}
              aria-label={t("user.editUsername")}
            >
              <Pencil size={13} color={TEXT_FAINT} />
            </button>
          )}
        </div>
      )}
      {/* Directly under the field it is about. */}
      {nameError && <div style={{ color: TONE_DANGER, fontSize: FS.xs }}>{nameError}</div>}

      {playerEmail && step === "idle" && (
        <>
          <div style={{ color: TEXT_FAINT, fontSize: FS.sm }}>{t("user.verified")}</div>
          <button
            onClick={() => setStep("verify")}
            style={panelButtonStyle({ tone: "neutral", size: "lg", block: true })}
          >
            {t("user.changeEmail")}
          </button>
        </>
      )}

      {!playerEmail && step === "idle" && (
        <>
          <PanelBox style={{
            background: CAUTION_SOFT,
            borderColor: CAUTION_LINE,
            padding: "10px 12px",
            fontSize: FS.xs,
            color: CAUTION,
            lineHeight: 1.4,
          }}>
            {t("user.guestWarning")}
          </PanelBox>
          <button
            onClick={() => setStep("verify")}
            style={panelButtonStyle({ size: "lg", block: true })}
          >
            {t("user.linkEmail")}
          </button>
        </>
      )}

      {step === "verify" && (
        <VerificationForm
          variant="panel"
          emailPlaceholder={playerEmail ? t("verify.newEmailPlaceholder") : t("verify.emailPlaceholder")}
          onVerified={() => setStep("idle")}
          onCancel={() => setStep("idle")}
        />
      )}

      {playerEmail && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: TEXT_MUTED, cursor: "pointer", marginTop: 8 }}>
          <input
            type="checkbox"
            checked={!priv?.emailUnsubscribed}
            onChange={(e) => {
              void reportOutcome(
                conn.reducers.setEmailUnsubscribed({ identityHex: myIdentity, unsubscribed: !e.target.checked }),
                { fail: t("fail.setting") },
              );
            }}
            style={{ accentColor: ACCENT }}
          />
          {t("user.mailOnNewGalaxy")}
        </label>
      )}

      {/* Ungated, unlike the mail checkbox above: a guest sees the tip too, so a guest can
          turn it off and back on. Takes effect on the next load, so unchecking it here does
          not have to reach the modal that is no longer on screen. */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: TEXT_MUTED, cursor: "pointer", marginTop: playerEmail ? 0 : 8 }}>
        <input
          type="checkbox"
          checked={showTips}
          onChange={(e) => {
            setShowTips(e.target.checked);
            setTipsEnabled(e.target.checked);
          }}
          data-testid="toggle-tips"
          style={{ accentColor: ACCENT }}
        />
        {t("user.showTips")}
      </label>

      {/* A browser preference like the tips toggle. Only a screen reader hears the
          difference: the events go to a live region, not the screen. */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: TEXT_MUTED, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={announceEvents}
          onChange={(e) => {
            setAnnounceEvents(e.target.checked);
            setEventAnnouncementsEnabled(e.target.checked);
          }}
          data-testid="toggle-announce-events"
          style={{ accentColor: ACCENT }}
        />
        {t("a11y.announceEvents")}
      </label>

      {/* Ungated like the tips toggle, and a browser preference like it. Applies at once:
          the canvas and every open panel re-render from useColourVision. */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: TEXT_MUTED }}>
        <span style={{ flexShrink: 0 }}>{t("user.colourVision")}</span>
        <select
          value={colourMode}
          onChange={(e) => setColourVision(parseColourVision(e.target.value))}
          data-testid="colour-vision"
          style={panelInputStyle}
        >
          {COLOUR_VISION_MODES.map((mode) => (
            <option key={mode} value={mode}>{t(`user.colourVision.${mode}`)}</option>
          ))}
        </select>
      </label>

      {/* You, your clan and everyone else in the Colour vision palette's three colours,
          instead of each player's own. Applies at once, like Colour vision. */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: TEXT_MUTED, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={relations}
          onChange={(e) => setRelationColours(e.target.checked)}
          data-testid="toggle-relation-colours"
          style={{ accentColor: ACCENT }}
        />
        {t("user.relationColours")}
      </label>

      {/* The moderation log is public; a moderator also handles proposals there. */}
      <button
        onClick={onOpenModeration}
        data-testid="open-moderation"
        style={accountTextButtonStyle}
        {...textButtonHover}
      >
        {t("panel.moderation")}
      </button>

      {/* Logging out of a guest is one-way. The token is the only thing that reaches the
          account: the device fingerprint caps guest creation and grants no access, so
          nothing brings it back, and the device cannot make a second guest either. A
          verified account logs straight back in with its address, so it is not asked. */}
      <button
        onClick={() => (playerEmail ? logOut() : setLogOutConfirm(true))}
        style={accountTextButtonStyle}
        {...textButtonHover}
      >
        {t("user.logOut")}
      </button>
      <ConfirmDialog
        open={logOutConfirm}
        title={t("user.logOut")}
        detail={t("user.logOutGuestWarning")}
        onConfirm={logOut}
        onCancel={() => setLogOutConfirm(false)}
      />

      <button
        onClick={() => { clearRestartError(); setRestartConfirm(true); }}
        style={accountTextButtonStyle}
        {...textButtonHover}
      >
        {t("user.restart")}
      </button>
      {restartError && (
        <div style={{ color: TONE_DANGER, fontSize: FS.xs, textAlign: "center" }} data-testid="restart-error">
          {restartError}
        </div>
      )}
      <RestartConfirmDialog
        open={restartConfirm}
        restart={restart}
        restarting={restarting}
        onCancel={() => setRestartConfirm(false)}
      />
    </SidePanel>
  );
}
