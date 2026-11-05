import { useEffect, useState, type RefObject } from "react";
import { probesOf } from "./units";
import type { DbConnection } from "./generated";
import type { GameCanvasHandle, SendQuote } from "./GameCanvas";
import { useDbChange } from "./useDbChange";
import { getAllianceHexes } from "./dbHelpers";
import { hexOfOrNull } from "./identityHex";
import { bodyNameOf } from "./bodyNames";
import { computeProbes, formatTravelTime } from "./gameLogic";
import { serverNow } from "./serverClock";
import { baseSuperprobesNow } from "./derivedData";
import { nearbyTargets, type NearbyTarget, type TargetCandidate } from "./nearbyTargets";
import type { SourceKind } from "./attackControls";
import { PanelEmpty, PanelNote, panelButtonStyle } from "./PanelUI";
import { TEXT_COLOR } from "./constants";
import { useT, useFmt } from "./i18n";

/** Every body the local tables hold, as a target candidate. A planet's garrison is brought
 *  up to now at its base production rate (an owned planet keeps producing between row
 *  writes; a neutral one does not produce at all), and a base's is drained down to now the
 *  same way; the dial it opens quotes the exact figure. */
function candidates(conn: DbConnection, now: number): TargetCandidate[] {
  const out: TargetCandidate[] = [];
  for (const p of conn.db.planet.iter()) {
    const elapsed = now - Number(p.lastUpdateTick.toMillis());
    const probes = computeProbes(probesOf(p), p.level, p.ownerId != null, Math.max(0, elapsed));
    out.push({ kind: "planet", id: p.planetId, x: p.positionX, y: p.positionY, ownerHex: hexOfOrNull(p.ownerId), level: p.level, probes: Math.floor(probes) });
  }
  for (const s of conn.db.sun2.iter()) {
    out.push({ kind: "sun", id: s.sunId, x: s.positionX, y: s.positionY, ownerHex: hexOfOrNull(s.ownerId), level: 0, probes: probesOf(s) });
  }
  for (const b of conn.db.base.iter()) {
    out.push({ kind: "base", id: b.baseId, x: b.positionX, y: b.positionY, ownerHex: hexOfOrNull(b.ownerId), level: b.level, probes: baseSuperprobesNow(b, now) });
  }
  for (const bh of conn.db.black_hole.iter()) {
    out.push({ kind: "blackhole", id: bh.galaxyId, x: bh.positionX, y: bh.positionY, ownerHex: hexOfOrNull(bh.ownerId), level: 0, probes: probesOf(bh) });
  }
  for (const m of conn.db.meteorite2.iter()) {
    out.push({ kind: "comet", id: m.meteoriteId, x: m.positionX, y: m.positionY, ownerHex: hexOfOrNull(m.ownerId), level: 0, probes: probesOf(m) });
  }
  return out;
}


/**
 * The bodies one of your planets or suns can send at, nearest first, each with what a
 * send would do and a button that opens the send dial on it. The keyboard and screen
 * reader stand-in for looking round a planet on the map and dragging onto a neighbour.
 *
 * Bodies nobody on your side owns stream in for the part of the map the camera is on, so
 * opening this centres the camera on the source first, and the list grows as they arrive.
 */
export default function FocusTargets({
  conn,
  myIdentity,
  source,
  canvasRef,
  onSend,
}: {
  conn: DbConnection;
  myIdentity: string;
  source: { kind: SourceKind; id: bigint; x: number; y: number };
  canvasRef: RefObject<GameCanvasHandle | null>;
  /** Called after the dial has opened, so the panel can get out of its way. */
  onSend: () => void;
}) {
  const t = useT();
  const fmt = useFmt();
  const dbVersion = useDbChange([conn.db.planet, conn.db.sun2, conn.db.base, conn.db.black_hole, conn.db.meteorite2], 1000);

  useEffect(() => {
    canvasRef.current?.focusPlanet(source.x, source.y);
  }, [canvasRef, source.x, source.y]);

  // Built in an effect, not during render: the quotes read the canvas's refs.
  const [rows, setRows] = useState<{ target: NearbyTarget; quote: SendQuote | null }[]>([]);
  useEffect(() => {
    const targets = nearbyTargets(source, candidates(conn, serverNow()), myIdentity, getAllianceHexes(conn, myIdentity));
    setRows(targets.map((target) => ({
      target,
      quote: canvasRef.current?.quoteSend(source.kind, source.id, target.kind, target.id) ?? null,
    })));
  }, [conn, myIdentity, source, canvasRef, dbVersion]);

  const kindNoun = (kind: NearbyTarget["kind"]) =>
    kind === "planet" ? t("noun.planet", 1)
      : kind === "sun" ? t("noun.sun", 1)
        : kind === "base" ? t("noun.base", 1)
          : kind === "blackhole" ? t("noun.blackhole", 1)
            : t("noun.comet", 1);
  const relationLabel = (relation: NearbyTarget["relation"], noun: string) =>
    relation === "self" ? t("focus.rel.self", noun)
      : relation === "ally" ? t("focus.rel.ally", noun)
        : relation === "enemy" ? t("focus.rel.enemy", noun)
          : t("focus.rel.neutral", noun);

  const describe = ({ target, quote }: (typeof rows)[number]): string => {
    const name = bodyNameOf(conn, target.kind, target.id);
    const parts = [
      relationLabel(target.relation, kindNoun(target.kind)),
      name ? `#${target.id} ${name}` : `#${target.id}`,
    ];
    if (target.kind === "planet" || target.kind === "base") parts.push(t("tech.level", target.level));
    parts.push(t("focus.target.garrison", target.probes));
    parts.push(t("focus.target.distance", Math.round(target.distance)));
    if (quote) {
      parts.push(t("focus.target.travel", formatTravelTime(quote.travelMs)));
      if (quote.lossPct > 0) parts.push(t("focus.target.toll", quote.lossPct));
      if (quote.outOfRange) parts.push(t("focus.target.outOfRange"));
      else if (quote.exact) {
        parts.push(t(quote.exact.reason === "levelUp" ? "focus.target.levelsUp" : "focus.target.takesIt", quote.exact.probes));
      }
    }
    return parts.join(", ");
  };

  return (
    <div data-testid="focus-targets" style={{ display: "flex", flexDirection: "column", gap: 4, padding: "6px 0 6px 12px" }}>
      <PanelNote>{t("focus.targets.note")}</PanelNote>
      {rows.length === 0 ? (
        <PanelEmpty>{t("focus.targets.empty")}</PanelEmpty>
      ) : (
        <ul aria-label={t("focus.targets.heading")} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {rows.map((row) => {
            const text = describe(row);
            return (
              <li key={`${row.target.kind}-${row.target.id}`} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ flex: 1, minWidth: 0, color: TEXT_COLOR, fontSize: "0.7rem" }}>{text}</span>
                <button
                  data-testid="focus-target-send"
                  disabled={row.quote?.outOfRange}
                  aria-label={t("focus.target.sendTo", text)}
                  onClick={() => {
                    if (canvasRef.current?.openSendDial(source.kind, source.id, row.target.kind, row.target.id)) onSend();
                  }}
                  style={panelButtonStyle({ size: "sm", enabled: !row.quote?.outOfRange })}
                >
                  {t("focus.target.send")}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <span className="sr-only" role="status">{t("focus.targets.count", fmt.n(rows.length))}</span>
    </div>
  );
}
