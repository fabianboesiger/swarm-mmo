import type { NodeKind } from "./techTreeModel";
import { ACCENT, BASE_TECH, FIELD_EFFECT, TEXT_COLOR } from "./theme";

/** The points of a flat-sided hexagon of radius `r` round the origin. */
function hexPoints(r: number): string {
  const p: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`);
  }
  return p.join(" ");
}

const HEX = hexPoints(6.5);

/**
 * The mark of a tech-tree node kind, shared by the tree, its legend, the detail rail and the
 * Build panel: a cyan dot for a probe tech, a green hex with a dot for a base tech, a white
 * hex outline for a base-line step, a violet hex for a field effect (filled for a helper,
 * outlined for a hinderer).
 */
export default function TechIcon({ kind, size = 16 }: { kind: NodeKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-8 -8 16 16" aria-hidden="true" style={{ flex: "none" }}>
      {kind === "probe" && <circle r="5" fill={ACCENT} />}
      {kind === "base" && (
        <>
          <polygon points={HEX} fill="none" stroke={BASE_TECH} strokeWidth="1.6" />
          <circle r="2.4" fill={BASE_TECH} />
        </>
      )}
      {kind === "step" && <polygon points={HEX} fill="none" stroke={TEXT_COLOR} strokeWidth="1.6" />}
      {(kind === "helper" || kind === "hinderer") && (
        <polygon points={HEX} fill={kind === "helper" ? FIELD_EFFECT : "none"} stroke={FIELD_EFFECT} strokeWidth="1.6" />
      )}
    </svg>
  );
}
