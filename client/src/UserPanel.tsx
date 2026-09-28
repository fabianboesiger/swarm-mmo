import { useState } from "react";
import { sitePath, useLocale, useT } from "./i18n";
import { DbConnection } from "./generated";
import RestartConfirmDialog from "./RestartConfirmDialog";
import SidePanel from "./SidePanel";
import VerificationForm from "./VerificationForm";
import { CYAN, FONT_FAMILY } from "./constants";
import {
  PanelBox,
  panelButtonStyle,
  panelInputStyle,
  TEXT_FAINT,
  TEXT_MUTED,
  TEXT_STRONG,
  TONE_DANGER,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { setTipsEnabled, tipsEnabled } from "./tips";
import { COLOUR_VISION_MODES, parseColourVision, setColourVision, useColourVision } from "./colourVision";
import { useRestartPlayer } from "./useRestartPlayer";
import { REDUCER_CALL_TIMEOUT_MS, withTimeout } from "./timeout";
import { safeLocal } from "./storage";

export default function UserPanel({ conn, myIdentity, open, onClose, onRestart }: { conn: DbConnection; myIdentity: string; open: boolean; onClose: () => void; onRestart: () => void }) {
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
  const colourMode = useColourVision();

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
    if (!trimmed || trimmed.length > 24) {
      setNameError(t("user.error.usernameLength"));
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

  const inputStyle: React.CSSProperties = { ...panelInputStyle, fontSize: "0.8rem", padding: "8px 10px" };

  // Log out and Restart are borderless on purpose: they sit below the panel's real
  // actions and should not compete with them until the pointer is on one.
  const textButtonStyle: React.CSSProperties = {
    fontSize: "0.75rem",
    fontFamily: FONT_FAMILY,
    padding: "6px 0",
    background: "none",
    color: TEXT_FAINT,
    border: "none",
    cursor: "pointer",
    textAlign: "center",
    marginTop: 4,
  };
  const textButtonHover = {
    onMouseOver: (e: React.MouseEvent<HTMLButtonElement>) => (e.currentTarget.style.color = TONE_DANGER),
    onMouseOut: (e: React.MouseEvent<HTMLButtonElement>) => (e.currentTarget.style.color = TEXT_FAINT),
  };

  return (
    <SidePanel title={playerEmail ? t("panel.account") : t("user.guest")} open={open} onClose={onClose}>
      {/* Username display with inline edit (registered only) */}
      {playerEmail && editingName ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input
            type="text"
            placeholder={t("user.usernamePlaceholder")}
            maxLength={24}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleSaveName();
              if (e.key === "Escape") { setEditingName(false); setNameError(""); }
            }}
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
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ color: TEXT_STRONG, fontSize: "0.9rem", fontWeight: 600 }}>{displayName}</div>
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
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={TEXT_FAINT} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                <path d="m15 5 4 4" />
              </svg>
            </button>
          )}
        </div>
      )}

      {playerEmail && step === "idle" && (
        <>
          <div style={{ color: TEXT_FAINT, fontSize: "0.8rem" }}>{t("user.verified")}</div>
          <button
            onClick={() => setStep("verify")}
            style={panelButtonStyle({ tone: "neutral", size: "lg", block: true })}
          >
            {playerEmail ? t("user.changeEmail") : t("user.linkEmail")}
          </button>
        </>
      )}

      {!playerEmail && step === "idle" && (
        <>
          <PanelBox style={{
            background: "rgba(255, 153, 0, 0.1)",
            borderColor: "rgba(255, 153, 0, 0.3)",
            padding: "10px 12px",
            fontSize: "0.78rem",
            color: "#cc8800",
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
          onCancel={playerEmail ? () => setStep("idle") : undefined}
        />
      )}

      {nameError && <div style={{ color: TONE_DANGER, fontSize: "0.75rem" }}>{nameError}</div>}

      {playerEmail && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", color: TEXT_MUTED, cursor: "pointer", marginTop: 8 }}>
          <input
            type="checkbox"
            checked={!priv?.emailUnsubscribed}
            onChange={(e) => {
              conn.reducers.setEmailUnsubscribed({ identityHex: myIdentity, unsubscribed: !e.target.checked });
            }}
            style={{ accentColor: CYAN }}
          />
          {t("user.mailOnNewGalaxy")}
        </label>
      )}

      {/* Ungated, unlike the mail checkbox above: a guest sees the tip too, so a guest can
          turn it off and back on. Takes effect on the next load, so unchecking it here does
          not have to reach the modal that is no longer on screen. */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", color: TEXT_MUTED, cursor: "pointer", marginTop: playerEmail ? 0 : 8 }}>
        <input
          type="checkbox"
          checked={showTips}
          onChange={(e) => {
            setShowTips(e.target.checked);
            setTipsEnabled(e.target.checked);
          }}
          data-testid="toggle-tips"
          style={{ accentColor: CYAN }}
        />
        {t("user.showTips")}
      </label>

      {/* Ungated like the tips toggle, and a browser preference like it. Applies at once:
          the canvas and every open panel re-render from useColourVision. */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.78rem", color: TEXT_MUTED }}>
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

      {/* Logging out of a guest is one-way. The token is the only thing that reaches the
          account: the device fingerprint caps guest creation and grants no access, so
          nothing brings it back, and the device cannot make a second guest either. A
          verified account logs straight back in with its address, so it is not asked. */}
      {!playerEmail && logOutConfirm ? (
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ color: TONE_DANGER, fontSize: "0.75rem" }}>{t("user.logOutGuestWarning")}</div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={logOut} style={panelButtonStyle({ tone: "danger" })}>
              {t("common.confirm")}
            </button>
            <button
              onClick={() => setLogOutConfirm(false)}
              style={panelButtonStyle({ tone: "neutral" })}
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => (playerEmail ? logOut() : setLogOutConfirm(true))}
          style={textButtonStyle}
          {...textButtonHover}
        >
          {t("user.logOut")}
        </button>
      )}

      <button
        onClick={() => { clearRestartError(); setRestartConfirm(true); }}
        style={textButtonStyle}
        {...textButtonHover}
      >
        {t("user.restart")}
      </button>
      {restartError && (
        <div style={{ color: TONE_DANGER, fontSize: "0.75rem", textAlign: "center" }} data-testid="restart-error">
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
