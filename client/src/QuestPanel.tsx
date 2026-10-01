import { safeLocal } from "./storage";
import { useState } from "react";
import { useT, useFmt } from "./i18n";
import type { Key } from "./i18n";
import { CheckCircle2, ChevronDown, ChevronUp, Circle } from "lucide-react";
import { DbConnection } from "./generated";
import OverlayChip from "./OverlayChip";
import { pressable } from "./PanelUI";
import {
  CYAN,
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_SUN,
  QUEST_REWARD_CREDITS,
  QUEST_UPGRADE_PLANET,
  SUPERPROBE_COST,
  SURFACE_TEXT,
  TEXT_COLOR,
  upgradeCost,
  Z_TOP_BAR,
} from "./constants";
import { useDbChange } from "./useDbChange";
import { useViewport } from "./useViewport";
import { hexOf } from "./identityHex";

const COLLAPSED_KEY = "questsCollapsed";

interface Quest {
  /** Matches the server `quest_kind` column. */
  kind: number;
  /** Catalogue key stem: `quest.<key>.title` and `quest.<key>.body`. */
  key: "conquerPlanet" | "upgradePlanet" | "conquerSun";
  /** The balance figure the body quotes, when it quotes one. */
  amount?: number;
}

/**
 * The three one-off quests, in the order they are shown.
 *
 * Kind and catalogue key only: the prose is a translation, and the two figures it quotes
 * are balance constants, so the entries take them rather than spelling them out. The
 * upgrade cost and the conversion cost were typed into the sentences before, which is the
 * kind of number that goes stale silently.
 */
const QUESTS: Quest[] = [
  { kind: QUEST_CONQUER_PLANET, key: "conquerPlanet" },
  { kind: QUEST_UPGRADE_PLANET, key: "upgradePlanet", amount: upgradeCost(1) },
  { kind: QUEST_CONQUER_SUN, key: "conquerSun", amount: SUPERPROBE_COST },
];

export default function QuestPanel({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  const t = useT();
  const fmt = useFmt();
  useDbChange([conn.db.player_quest2]);
  const { phone } = useViewport();
  // Expanded, the checklist takes most of the lower half of a phone screen and sits on top
  // of the map. So a phone starts it collapsed — but only as the default: once the player
  // has opened or closed it, the stored choice is what holds.
  const [collapsed, setCollapsed] = useState(() => {
    const stored = safeLocal.getItem(COLLAPSED_KEY);
    return stored === null ? phone : stored === "1";
  });

  // Completion is server state (`player_quest`), not something derived from the planet
  // cache: that cache only holds the current viewport, so a derived check flips back to
  // "not done" whenever the camera moves away from the player's own planets.
  const done = new Set(
    [...conn.db.player_quest2.iter()]
      .filter((q) => hexOf(q.playerId) === myIdentity)
      .map((q) => q.questKind)
  );
  if (QUESTS.every((q) => done.has(q.kind))) return null;

  // Only the quest being worked on carries its instructions; the rest are one line each.
  const nextKind = QUESTS.find((q) => !done.has(q.kind))?.kind;

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    safeLocal.setItem(COLLAPSED_KEY, next ? "1" : "0");
  };

  return (
    <OverlayChip
      testId="quest-panel"
      style={{
        position: "absolute",
        bottom: "calc(16px + env(safe-area-inset-bottom))",
        left: "calc(16px + env(safe-area-inset-left))",
        zIndex: Z_TOP_BAR,
        padding: "8px 10px",
        textAlign: "left",
        // 280 leaves 27px between this and the map controls on a 390px screen. The second
        // term keeps clear of them (52px button + two 16px margins + a gap) at any width.
        maxWidth: "min(280px, calc(100vw - 108px))",
      }}
    >
      {/* The whole heading is the toggle, not only the chevron: 28 px is too small a
          target for a thumb, and the word is where a player taps anyway. */}
      <div
        {...pressable(toggle, { expanded: !collapsed })}
        // Named by its visible word, "Quests"; aria-expanded says whether it is open.
        title={collapsed ? t("quest.show") : t("quest.hide")}
        className="touch-row"
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer" }}
      >
        <span style={{ fontWeight: 600 }}>{t("quest.heading")}</span>
        {/* Drawn like the round buttons, but only a picture: the heading around it is
            the control, and a button inside a button is one control too many. */}
        <span
          aria-hidden="true"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            width: 28, height: 28, borderRadius: "50%",
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: "#ccc",
          }}
        >
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </div>
      {!collapsed && QUESTS.map((quest) => {
        const complete = done.has(quest.kind);
        return (
          <div
            key={quest.kind}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 8,
              marginTop: 8,
              opacity: complete ? 0.5 : 1,
            }}
          >
            <span style={{ color: complete ? CYAN : TEXT_COLOR, flexShrink: 0, marginTop: 1 }}>
              {complete ? <CheckCircle2 size={16} /> : <Circle size={16} />}
            </span>
            <div>
              <div
                style={{
                  color: SURFACE_TEXT,
                  fontSize: 12,
                  fontWeight: 600,
                  textDecoration: complete ? "line-through" : "none",
                }}
              >
                {t(`quest.${quest.key}.title` as Key)}
                {/* Done is otherwise only the tick icon and the strikethrough. */}
                {complete && <span className="sr-only">, {t("a11y.done")}</span>}
                <span style={{ color: TEXT_COLOR, fontWeight: 400, marginLeft: 6 }}>
                  +{fmt.n(QUEST_REWARD_CREDITS)} {t("noun.credit", QUEST_REWARD_CREDITS)}
                </span>
              </div>
              {quest.kind === nextKind && (
                <div style={{ color: TEXT_COLOR, marginTop: 2 }}>
                  {(t as (k: Key, n?: number) => string)(
                    `quest.${quest.key}.body` as Key,
                    quest.amount,
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </OverlayChip>
  );
}
