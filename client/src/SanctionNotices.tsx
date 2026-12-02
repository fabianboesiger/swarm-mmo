import { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import { reportOutcome } from "./reportOutcome";
import { ModalOverlay, ModalTitle, modalActionButtonStyle, modalActionsRowStyle, TEXT_MUTED } from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { serverNow } from "./serverClock";
import { type SanctionStatus } from "./moderation";
import { useSanction } from "./useSanction";
import { belowTopBar, FONT_FAMILY, TEXT_COLOR, Z_NOTICE } from "./constants";

function BanText({ status }: { status: SanctionStatus }) {
  const t = useT();
  const fmt = useFmt();
  return (
    <>
      <div style={{ color: TEXT_COLOR, fontSize: "0.85rem", lineHeight: 1.5 }}>
        {status.permanent
          ? t("ban.permanent")
          : status.banned
            ? t("ban.until", fmt.duration(Math.max(0, status.banUntil - serverNow())))
            : t("ban.device")}
      </div>
      {status.banReason && (
        <div data-user-content data-testid="ban-reason" style={{ color: TEXT_MUTED, fontSize: "0.8rem" }}>
          {t("ban.reason", status.banReason)}
        </div>
      )}
    </>
  );
}

/**
 * A banner over the map while the player is banned. Not a modal: the map stays readable,
 * and the automation switches stay reachable so a banned player can still turn them off.
 * It goes when the ban ends.
 */
export function BannedOverlay({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  const t = useT();
  const status = useSanction(conn, myIdentity);
  if (!status.banned) return null;
  return (
    <div
      data-testid="banned-overlay"
      role="alert"
      style={{
        position: "absolute",
        top: belowTopBar(8),
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: Z_NOTICE,
        width: "min(90vw, 26rem)",
        padding: "0.6rem 0.8rem",
        borderRadius: 8,
        background: "rgba(40, 8, 16, 0.94)",
        border: "1px solid rgba(255, 120, 150, 0.4)",
        fontFamily: FONT_FAMILY,
        display: "flex",
        flexDirection: "column",
        gap: 4,
        pointerEvents: "none",
      }}
    >
      <div style={{ color: "#ffb4c4", fontWeight: 700, fontSize: "0.9rem" }}>{t("ban.title")}</div>
      <BanText status={status} />
      {!status.permanent && (
        <div style={{ color: TEXT_MUTED, fontSize: "0.72rem" }}>{t("ban.automationsRun")}</div>
      )}
    </div>
  );
}

/** The whole screen, for a removed player or a device that may not make a new account. */
export function BannedScreen({ conn, myIdentity }: { conn: DbConnection | null; myIdentity: string }) {
  const t = useT();
  return (
    <main
      data-testid="banned-screen"
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#04040a",
        fontFamily: FONT_FAMILY,
        padding: 16,
      }}
    >
      <div style={{ maxWidth: 420, display: "flex", flexDirection: "column", gap: 12 }}>
        <ModalTitle>{t("ban.title")}</ModalTitle>
        {conn ? <ScreenStatus conn={conn} myIdentity={myIdentity} /> : (
          <div style={{ color: TEXT_COLOR, fontSize: "0.85rem" }}>{t("ban.device")}</div>
        )}
      </div>
    </main>
  );
}

function ScreenStatus({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  const status = useSanction(conn, myIdentity);
  return <BanText status={status} />;
}

/** A moderator's warning, shown once until the player dismisses it. */
export function WarningNotice({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  const t = useT();
  useDbChange([conn.db.mod_warning]);
  const warning = [...conn.db.mod_warning.iter()]
    .filter((w) => hexOf(w.target) === myIdentity)
    .sort((a, b) => Number(a.warningId) - Number(b.warningId))[0];
  if (!warning) return null;
  const dismiss = () =>
    void reportOutcome(conn.reducers.dismissModWarning({ warningId: warning.warningId }), { fail: t("mod.failed") });
  return (
    <ModalOverlay onDismiss={dismiss} zIndex={2050} width={360} testId="mod-warning">
      <ModalTitle>{t("warning.title")}</ModalTitle>
      <div data-user-content style={{ color: TEXT_COLOR, fontSize: "0.85rem", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
        {warning.text}
      </div>
      <div style={modalActionsRowStyle}>
        <button data-testid="mod-warning-dismiss" onClick={dismiss} style={modalActionButtonStyle({ size: "lg" })}>
          {t("warning.dismiss")}
        </button>
      </div>
    </ModalOverlay>
  );
}
