import { useMemo, type MouseEvent } from "react";
import { createPortal } from "react-dom";

import { hueToColor } from "./constants";
import { useColourVision } from "./colourVision";
import { getMyClanMembership } from "./dbHelpers";
import type { DbConnection } from "./generated";
import { hexOf } from "./identityHex";
import { useT } from "./i18n";
import { X } from "lucide-react";
import {
  canHover,
  ModalOverlay,
  ModalTitle,
  modalActionButtonStyle,
  modalActionsRowStyle,
  PanelEmpty,
} from "./PanelUI";
import { ACCENT, FS, PANEL_BG, PANEL_BORDER, ROW_ACTIVE, TEXT_DISABLED, TEXT_STRONG } from "./theme";

/**
 * Pick which clanmate a body goes to.
 *
 * Portalled to document.body for the reason `ConfirmDialog` documents: a transformed
 * ancestor becomes the containing block for `position: fixed`, so an overlay rendered in
 * place would dim only the panel it sits in.
 *
 * A modal rather than a second radial ring: usernames are as long as their owners made
 * them, and the ring's labels have a nine-column budget. It is also not a mode of
 * `ClanPanel`, which is bound to clan administration and can be closed out from under the
 * map while a body is waiting to be given.
 *
 * Picking a clanmate does not transfer anything. It hands the choice back up, and the
 * caller opens the confirmation that actually calls the reducer.
 */
export default function GiveBodyDialog({
  conn,
  myIdentity,
  open,
  onPick,
  onCancel,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onPick: (toHex: string, toName: string) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const colourMode = useColourVision();

  // Self excluded: `gift_eligibility` refuses a gift to yourself, so offering the row
  // would only produce a rejected call.
  const clanmates = useMemo(() => {
    if (!open) return [];
    const membership = getMyClanMembership(conn, myIdentity);
    if (!membership) return [];
    const nameByHex = new Map<string, { username: string; color: number }>();
    for (const p of conn.db.player.iter()) {
      nameByHex.set(hexOf(p.identity), { username: p.username || t("player.guest"), color: p.color });
    }
    return [...conn.db.clan_member2.iter()]
      .filter((m) => m.clanId === membership.clanId)
      .map((m) => hexOf(m.playerId))
      .filter((hex) => hex !== myIdentity)
      .map((hex) => ({
        hex,
        username: nameByHex.get(hex)?.username ?? t("player.guest"),
        color: nameByHex.get(hex)?.color ?? null,
      }))
      .sort((a, b) => a.username.localeCompare(b.username));
  }, [conn, myIdentity, open, t]);

  if (!open) return null;

  return createPortal(
    <ModalOverlay onDismiss={onCancel} zIndex={2000} width={320} testId="give-dialog">
      <ModalTitle>{t("give.pickTitle")}</ModalTitle>
      {clanmates.length === 0 ? (
        <PanelEmpty>{t("give.noClanmates")}</PanelEmpty>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {clanmates.map((m) => (
            <button
              key={m.hex}
              data-testid="give-recipient"
              onClick={() => onPick(m.hex, m.username)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: PANEL_BG,
                border: `1px solid ${PANEL_BORDER}`,
                borderRadius: 4,
                padding: 10,
                cursor: "pointer",
                textAlign: "left",
                font: "inherit",
              }}
              {...(canHover()
                ? {
                    onMouseEnter: (e: MouseEvent<HTMLButtonElement>) => {
                      e.currentTarget.style.background = ROW_ACTIVE;
                      e.currentTarget.style.borderColor = ACCENT;
                    },
                    onMouseLeave: (e: MouseEvent<HTMLButtonElement>) => {
                      e.currentTarget.style.background = PANEL_BG;
                      e.currentTarget.style.borderColor = PANEL_BORDER;
                    },
                  }
                : {})}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: m.color !== null ? hueToColor(m.color, colourMode) : TEXT_DISABLED,
                  flexShrink: 0,
                }}
              />
              <span data-user-content style={{ color: TEXT_STRONG, fontSize: FS.sm }}>
                {m.username}
              </span>
            </button>
          ))}
        </div>
      )}
      <div style={modalActionsRowStyle}>
        <button onClick={onCancel} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
          <X size={15} />{t("common.cancel")}</button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
