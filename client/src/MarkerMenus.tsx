import { Eraser, Flag, Shield, Swords, Package, User, X } from "lucide-react";

import { markerLabelKey, markerPicker, sameBody, type MarkerKind } from "./clanMarkers";
import { CLAN_ROLE_LEADER } from "./balance.generated";
import { getMyClan } from "./dbHelpers";
import type { DbConnection } from "./generated";
import type { NamedBody } from "./generated/types";
import { useT } from "./i18n";
import { hexOf } from "./identityHex";
import RadialMenu, { type RadialMenuItem } from "./RadialMenu";
import { useDbChange } from "./useDbChange";

const KIND_ICON: Record<MarkerKind, typeof Swords> = { attack: Swords, defend: Shield, supply: Package };

/**
 * The marker picker for one body: Attack, Defend, Supply, and Clear when the caller may
 * take the clan's marker on it down. Swapped in for a body's ring, like the emote ring.
 */
export function MarkerRadialMenu({
  conn,
  body,
  screenX,
  screenY,
  myIdentity,
  onPick,
  onClear,
  onClose,
}: {
  conn: DbConnection;
  body: NamedBody;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onPick: (kind: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const t = useT();
  useDbChange([conn.db.clan_marker, conn.db.clan_member2]);
  const mine = getMyClan(conn, myIdentity);
  if (!mine) return null;
  const markers = [...conn.db.clan_marker.iter()];
  const existing = markers.find((m) => sameBody(m.body, body));
  const isLeader =
    mine.membership.role === CLAN_ROLE_LEADER || hexOf(mine.clan.leader) === myIdentity;
  const picker = markerPicker({
    existing: existing ? { kind: existing.kind, setByMe: hexOf(existing.setBy) === myIdentity } : null,
    activeMine: markers.filter((m) => hexOf(m.setBy) === myIdentity).length,
    isLeader,
  });

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    ...picker.kinds.map(({ kind, enabled, current }, i) => {
      const Icon = KIND_ICON[kind];
      return {
        icon: <Icon size={18} />,
        label: t(markerLabelKey(kind)),
        action: enabled ? () => onPick(i) : undefined,
        disabled: !enabled,
        active: current,
        testId: `marker-${kind}`,
      };
    }),
    ...(picker.canClear
      ? [{ icon: <Eraser size={18} />, label: t("marker.clear"), action: onClear, testId: "marker-clear" }]
      : []),
  ];
  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} label={t("marker.title")} />;
}

/**
 * The ring a clan member gets on a body that is not theirs: mark it, or open its owner's
 * card (what a click on a foreign body does for a player without a clan).
 */
export function ForeignBodyRadialMenu({
  screenX,
  screenY,
  centerLabel,
  onOwner,
  onMark,
  onClose,
}: {
  screenX: number;
  screenY: number;
  centerLabel?: string;
  /** Absent for a neutral body. */
  onOwner?: () => void;
  onMark: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    { icon: <Flag size={18} />, label: t("radial.mark"), action: onMark, testId: "radial-mark" },
    ...(onOwner ? [{ icon: <User size={18} />, label: t("radial.owner"), action: onOwner, testId: "radial-owner" }] : []),
  ];
  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} centerLabel={centerLabel} />;
}
