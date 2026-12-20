import { safeLocal } from "./storage";
import { probesOf } from "./units";
import React, { useEffect, useRef, useCallback, useState, memo, forwardRef, useImperativeHandle } from "react";
import { useT, useFmt, type TFunc } from "./i18n";
import { bottomNoticeSlot } from "./bottomNotice";
import { Ban, ChevronsUp, Crosshair, Gift, Keyboard, Pause, Repeat, Spline, SquareDashedMousePointer, Swords, Video, Waypoints, X, ZoomIn, ZoomOut } from "lucide-react";
import { type LineMode, linesShown, nextLineMode, parseLineMode } from "./lineDash";
import { DbConnection } from "./generated";
import IconButton from "./IconButton";
import CoachMark from "./CoachMark";
import { panelButtonStyle } from "./PanelUI";
import OverlayChip from "./OverlayChip";
import type { AttackAutomation, BaseRelayAutomation, Planet, Sun, SunAttackAutomation, Swarm as SwarmRow } from "./generated/types";
import { PlanetIndex } from "./planetIndex";
import { Identity } from "spacetimedb";
import { hexOf, hexOfOrNull, identityIs, hexKey } from "./identityHex";
import {
  updateChunkSubscriptions,
  updatePinnedSubscriptions,
  updateGalaxySunSubscription,
  updateClanAutomationSubscription,
  isConnectionLive,
} from "./db";
import { AttackRadialMenu, BaseRadialMenu, EmoteRadialMenu, PlanetRadialMenu, SunRadialMenu } from "./PlanetMenus";
import { emoteAlpha, emoteGlyph, emoteTarget, targetBody } from "./emotes";
import type { EmoteTarget, NamedBody } from "./generated/types";
import { isTouchDevice, useViewport } from "./useViewport";
import { pinchCamera, wheelZoomFactor, zoomCameraAt } from "./panZoom";
import { NO_FIELDS, arrivingToCaptureAt, arrivingToCaptureBase, arrivingToCaptureBombard, type CombatFields } from "./combat";
import { SMALL_SWARM_REGEN_MS, SWARM_SPEED_RIM, WARP_GATE_LOSS_PCT } from "./balance.generated";
import { RATE_BUCKET_SMALL_SWARM, smallSwarmsLeft } from "./smallSwarmAllowance";
import { collectMovements, sunSwarmTargetOwner, swarmTargetKind, swarmTargetOwner, type Movement } from "./movements";
import { automationTargetPos, isFriendly, strategicRelation, swarmTier, SWARM_TIERS, type SwarmTier } from "./mapRelations";
import {
  GRID_UNIT,
  MAX_LEVEL,
  PLANET_RADIUS,
  SUN_BODY_RADIUS_PX,
  productionPerTick,
  upgradeCost,
  upgradeCostAtTerraforming,
  hueToColor,
  strategicColor,
  MIN_ZOOM,
  MAX_ZOOM,
  clampZoom,
  ZOOMED_OUT_GRID_THRESHOLD,
  QUEST_CONQUER_PLANET,
  QUEST_GATHER,
  QUEST_EXPAND,
  GALAXY_VIEW_ZOOM,
  GALAXY_DISK_ZOOM,
  GALAXY_RADIUS,
  sunEnergyPerTick,
  METEORITE_LIFETIME_MS,
  UNREACHABLE_LOSS_PCT,
  BLACK_HOLE_COLLAPSE_THRESHOLD,
  BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS,
  type StrategicRelation,
  SUN_RADIUS,
  baseIsDormant,
  GALAXY_ENTITY_MIN_PX,
  zoomedOutBodySize,
  belowTopBar,
  aboveHudBottom,
  aboveSelectionTray,
  leftOfHudRail,
  EMOTE_DISC_PX,
  EMOTE_FADE_MS,
  EMOTE_GAP_PX,
  EMOTE_GLYPH_SHARE,
  EMOTE_POP_MS,
} from "./constants";
import { showToast } from "./toast";
import { announce, type Politeness } from "./announcer";
import { collectMapBodies, incomingAttacks } from "./mapCursorBodies";
import { EMPTY_CURSOR, enterMap, handleMapCursorKey, placeCursor, reconcileCursor, type CursorState, type MapCursorDeps, type SelectionQuote } from "./mapCursorKeys";
import type { ArrowDir } from "./mapCursor";
import { focusOnMap, isTextEntry, mapOwnsKey } from "./mapKeys";
import { openShortcuts } from "./Shortcuts";
import { reportOutcome } from "./reportOutcome";
import { useColourVision } from "./colourVision";
import { cssVar, PALETTES } from "./palette";
import {
  computeProbes,
  computeSwarmProgress,
  computeProductionFraction,
  computeSendCount,
  computeTravelTimeMs,
  formatTravelTime,
  blackHoleClock,
  blackHoleStatusLabel,
  galaxyCenterFor,
  applyCrossGalaxyLoss,
  crossLossPctFor,
  baseGalaxyId,
  galaxyIdContaining,
  NO_GALAXY,
  pickFocusTarget,
  PRODUCTION_INTERVAL_MS,
  type FocusCandidate,
  segmentIntersectsViewport,
  type ViewportBox,
} from "./gameLogic";
import {
  buildPlayerData,
  buildBodyData,
  attackerAssaultLevel,
  defenderDefenceLevel,
  jumpToll,
  launchToll,
  effectiveStats,
  productionInputsKey,
  launchInputs,
  upgradeCostLadder,
  baseEffectiveModules,
  baseSuperprobesNow,
  combatFields,
  levelsOf,
  productionInterval,
  friendlyGates,
  type FriendlyGate,
  velocityMultiplier,
  type BodyData,
  type DerivedData,
  type PlayerData,
} from "./derivedData";
import { RowMemo } from "./rowMemo";
import { getAnimation } from "./animations";
import { DESKTOP_FRAME_MS, TOUCH_FRAME_MS, frameGate, panScale } from "./frameCap";
import { COSMETIC_BODY_REACH, COSMETIC_TRANSIT_REACH, withParticleEffect } from "./particleEffects";
import { serverNow, sampleFromEvent } from "./serverClock";
import ConfirmDialog from "./ConfirmDialog";
import BuildPanel from "./BuildPanel";
import JumpSelector from "./JumpSelector";
import { ForeignBodyRadialMenu, MarkerRadialMenu } from "./MarkerMenus";
import { MARKER_COLOURS, markerKindOf, markerLabelKey } from "./clanMarkers";
import { BASE_LINES, baseDefencePct, baseReach, beforeJump, decodeFit, hasShipyard, isWarpGate, jumpLossPct, totalSlotsUsed } from "./baseModules";
import { fitShapes, minimapBaseSize, slotStates, type SlotState } from "./baseFittings";
import GiveBodyDialog from "./GiveBodyDialog";
import RenameBodyDialog from "./RenameBodyDialog";
import { bodyNameOf, bodyOfNamed, namedBody } from "./bodyNames";
import { canGive, giftKind } from "./gifting";
import { BlackHoleRadialMenu } from "./PlanetMenus";
import {
  ATTACK,
  EXACT_SNAP,
  type AttackDescriptor,
  type BulkLaunchSource,
  type ExactSendReason,
  type SourceKind,
  type TargetKind,
} from "./attackControls";
import { heldDefendSend, heldExactSend, heldQuickPercent } from "./attackShortcuts";
import { defendQuote, type InboundSwarm } from "./defendSend";
import { arrivingToFundNextLevel, projectPlanetGrowth } from "./upgradeFunding";
import {
  arrivingAfterJump,
  arrivingUnits,
  baseUnitCost,
  defaultJumpGate,
  jumpedFloor,
  chunkBodies,
  lossFreePayload,
  smallSendThreshold,
  payloadFloor,
  payloadToDeliver,
  relayThresholdRange,
  unitCost as unitCostFor,
} from "./launchSpec";
import { DRAG_END_REPORTS, trackFirstN, trackOnce, wasTracked } from "./track";
import { attackDescriptorFor, autoUpgradeToggle, quickAutomationThreshold, dropVerdict, groupPreviewAnchor, groupTargetAllowed, isEmptyDoubleClick, type EmptyClick, LONG_PRESS_MS, tapOnOwnBodyWhileSelected, TIER, touchDropSlopPx, touchSlopPx, UNIT_KEY, type BodyKind } from "./targeting";
import { haptic } from "./haptics";
import { safeAreaInsets } from "./safeArea";
import { useActionLockout } from "./useActionLockout";
import { getMyClan, getAllianceHexes } from "./dbHelpers";
import { napBlocks, bodyOwnerHex } from "./nap";
import {
  addImpact,
  impactKind,
  impactReach,
  isArrivalDelete,
  pruneImpacts,
  type Impact,
} from "./impacts";
import {
  COLLAPSE_MS,
  SELECTION_COLOR,
  SELECTION_WIDTH_PX,
  GlyphBatch,
  SegmentBatch,
  captureProgress,
  drawAutomationLines,
  drawBase,
  drawBlackHole,
  drawCollapse,
  drawFloat,
  drawGlyph,
  drawGlyphThreat,
  drawGridMarks,
  drawHitRing,
  drawInfluence,
  drawMeteorite,
  drawPill,
  drawPlanet,
  drawReinforceRing,
  drawSun,
  drawSwarmHead,
  drawSwarmRoute,
  drawThreatLabel,
  drawThreatRing,
  screenLabel,
  swarmHead,
  traceSelectionRing,
  type CaptureSweep,
  type GlyphKind,
  type Lod,
  type SwarmDraw,
} from "./render/draw";
import {
  FORMATION_REACH, formationDotCap, formationScale, remainingFraction, seedOf, unstableRingSpeed,
} from "./render/geometry";
import {
  BH_SPEED_SHIELDED,
  BH_SPEED_UNSTABLE_MAX,
  COUNT_LOD_ZOOM,
  GAUGE_LOD_ZOOM,
  LEVEL_RING_WIDTH,
  PILL_LOD_ZOOM,
  PILL_OFFSET_PX,
  SEGMENT_UNLIT_ALPHA,
  SELECT_GAP,
  THREAT_GAP,
  edgeRadius,
  outerRadius,
} from "./render/style";
import { IdlePlanetIndex, incomingAttention, planetIsIdle, sameAttention, type Attention, type AttentionSwarm } from "./mapAttention";
import { useRelationColours } from "./mapColours";
import { questProgress } from "./quests";
import { edgeArrow, fitView, questTarget, type GuideBody, type GuideTarget } from "./questGuide";
import { routeLines } from "./galaxyRoutes";
import { applyBulkSelection } from "./bulkSelection";
import {
  ACCENT,
  ACCENT_INK,
  ACCENT_SOFT,
  BLACK,
  CANVAS_TEXT,
  CANVAS_TEXT_SOFT,
  FONT_DISPLAY,
  FONT_FAMILY,
  FS,
  MAP_BG,
  NEUTRAL_SUN,
  RADIUS,
  SURFACE_BG,
  SURFACE_BORDER,
  TEXT_COLOR,
  WHITE,
  Z_MAP_UI,
  Z_NOTICE,
  inkOn,
  withAlpha,
} from "./theme";
import { hudInsetsPx, screenInsetsWithHud } from "./hudLayout";
import { sameAttackAutomation, sameBaseRelay, sameRows, sameSet, sameSunAttackAutomation } from "./automationIndex";
import SelectionTray from "./SelectionTray";
import { cameraYAfterResize } from "./viewportResize";
import type { CinematicCamera } from "./cinematic/controller";
import type { Moment } from "./cinematic/director";
import { collectMoments, newestOwnSwarm } from "./cinematic/moments";
import { smoothCamera, startSmoothing, type SmoothState } from "./cinematic/smoothCamera";
import { aspectRatio, captureDpr, centredCrop, type Aspect } from "./recording/clipFormat";

// Build the travel-time label for an attack menu: the spread across non-empty
// sources. Speed depends on each source's distance from the galaxy center (not on
// send count), so the spread reflects differing source distances. Returns a single value
// when all sources match, else "min–max".
// Sources that cannot field one arriving unit are excluded — they contribute nothing on
// send, so quoting their travel time would widen the range with journeys nobody makes.
// `outOfRange` and `travelMs` are both decided per source in `collectAttackSources`, which
// is the only place that knows each one's cross-galaxy floor and its Velocity bonus.
function travelTimeRangeLabel(
  sources: Array<{ outOfRange: boolean; travelMs: number }>,
): string {
  const times = sources.filter((s) => !s.outOfRange).map((s) => s.travelMs);
  if (times.length === 0) return "";
  const lo = Math.min(...times);
  const hi = Math.max(...times);
  const loStr = formatTravelTime(lo);
  const hiStr = formatTravelTime(hi);
  return loStr === hiStr ? loStr : `${loStr}–${hiStr}`;
}

// A sun is a disc filled in the owner colour with two halo rings outside it, where a
// planet is a dark disc with a bright outline. The fill carries the type: at 48 px against
// a planet's 38 px, radius alone would leave the two nearly identical, and the fill stays
// readable when the whole scene scales down. The probe count is knocked out in MAP_BG
// because it sits on a bright body. Everything below is measured off SUN_BODY_RADIUS_PX,
// which is why that one is pinned in constants.ts rather than derived from a planet.
/** The canvas backing buffer is never denser than this many pixels per CSS pixel. */
const MAX_CANVAS_DPR = 2;
// While a clip records, the map may draw finer than that, so the filmed crop is as sharp as
// the clip. Only for the length of a recording.
const MAX_CAPTURE_DPR = 3;
/** The keys that move the camera by hand. */
const CAMERA_KEYS: ReadonlySet<string> = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D", "+", "-", "=", "_",
]);

/** How much later than the client's estimate a defend send may land: the gap between the key
 *  and the server stamping the launch, with room for a slow connection. The quote holds for
 *  any landing in that window. Client-side only; the server never sees it. */
const DEFEND_LANDING_MARGIN_MS = 3_000;
// How far a drawn sun reaches, rays included, and how far a black hole's hit area does:
// its falling rings are wider than the selection ring, which sits on outerRadius.
const SUN_OUTER_PX = outerRadius("sun");
const BH_OUTER_PX = SUN_BODY_RADIUS_PX * 1.8 + 1.25;

/** Radius of the selection ring round a body, in world pixels: outside its own ring and
 *  the threat countdown. The map cursor's ring sits a little further out on the same
 *  radius, so the two can be told apart on a selected body. */
function selectionRingRadius(kind: BodyKind): number {
  return outerRadius(kind) + SELECT_GAP;
}

// Unstable: the rings fall faster the longer the black hole has been eating its garrison,
// ramping over three doubling periods of the real consumption curve, then holding. Not a
// literal readout of the rate (that depends on the garrison too), just motion tied to the
// same clock, so one an hour from collapsing visibly turns faster than one that just
// turned unstable.
const BH_UNSTABLE_RAMP_MS = BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS * 3 * 3_600_000;

// Zoom limits and level-of-detail thresholds live in constants.ts, next to each other and
// shared with db.ts. Below this one the per-body cosmetic skins stop drawing: their
// particles are a pixel or two across by then, and a large empire renders thousands of
// them. Purely a render concern, so it stays here.
const COSMETIC_LOD_ZOOM = 0.4;
/** The screen point the camera centres on: the middle of the window, as `screenToWorld` reads it. */
const screenCentre = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
/**
 * The Conversion level a send at a BASE is priced at: none. The server prices an arrival at
 * a base at the bare SUPERPROBE_COST, so quoting the sender's own Conversion here would put
 * the client's floor below what the server accepts and overstate what arrives.
 */
const BASE_CONVERSION_LEVEL = 0;

/** Screen offsets of a clan marker's flag from its body's centre. */
const MARKER_FLAG_DX = 10;
const MARKER_FLAG_RISE = 34;
// A black hole's status line (shielded, toll, instability countdown) sits under it, in
// screen pixels so it stays legible at every zoom.
const BLACKHOLE_STATUS_FONT = `600 ${FS.xs}px ${FONT_FAMILY}`;
/**
 * Width in screen pixels and alpha of a swarm line, per `SwarmTier`. Shared by the swarm lines
 * of the zoomed-out map and the route lines of the galaxy-disk view.
 */
const SWARM_TIER_STYLE: Record<SwarmTier, readonly [number, number]> = {
  others: [0.8, 0.22], supply: [1, 0.6], outgoing: [1.5, 0.85], incoming: [2, 1],
};
/** `hexOf` of the zero identity: the sender of a route row written before routes had one. */
const ZERO_HEX = "0".repeat(64);
/** Arm length of the chevron on an attack or route line, in screen pixels. */
const SWARM_CHEVRON_PX = 4;
// In the galaxy-disk view the same line moves into the middle of the disk, the only thing
// left of the galaxy at that zoom. A fraction of the disk's on-screen radius, so it keeps
// its proportions as the disks shrink, and hidden below a few pixels where it stops being
// a number and becomes a smudge.
const GALAXY_DISK_LABEL_FRAC = 0.3;
const GALAXY_DISK_LABEL_MIN_PX = 7;
// Body names: a screen-space label under the body, so it keeps one size at every zoom.
// Only drawn from NAME_LABEL_MIN_ZOOM in, where the bodies are far enough apart for a
// line of text each; a black hole's name is drawn at any zoom short of the disk view,
// since it is also its galaxy's name.
const NAME_LABEL_PX = 12;
const NAME_LABEL_GAP_PX = 4;
const NAME_LABEL_MIN_ZOOM = 0.25;

// The meteorite's time left, under it.
const METEORITE_TIMER_FONT = `600 ${FS.xs}px ${FONT_DISPLAY}`;
// Overlay text (drag readout, hover preview, failure notice) is drawn after the world
// transform is popped, so it keeps one size at every zoom level.
const OVERLAY_FONT = `500 ${FS.xs}px ${FONT_FAMILY}`;
const OVERLAY_LINE_H = 15;

// A drag-launch drops any active multi-selection on release (see handleMouseUp), so the
// rings fade out the moment the drag starts moving rather than vanishing at the end.
const SELECTION_FADE_MS = 220;
// How long a selected body may be missing from the local cache before it is dropped from the
// selection.
//
// The sweep below reads the cache, and the cache is a window on the world rather than the
// world: a body is absent because it was destroyed or taken, but also for the moment between
// the subscription that held it going away and the one that replaces it applying. Dropping on
// the first frame of absence conflated the two, and the second one cost a player their whole
// selection whenever the camera moved far enough to swap tiles. A few seconds is far longer
// than a subscription round trip and short enough that a body that really is gone leaves
// before it matters.
const SELECTION_PRUNE_GRACE_MS = 3000;
// How long a failure notice stays pinned to the map point where it was earned.
const FLASH_MS = 1800;
// Recompute the hover preview's aggregate at most this often. The lines redraw every
// frame; summing a few hundred sources' production does not need to.
const HOVER_AGG_INTERVAL_MS = 250;
// The modifier hint rides along with the drag readout for this many launches per
// session, then stops. Long enough to be read, short enough not to become furniture.
const DRAG_LEGEND_LAUNCHES = 6;
// The `+`/`-` keys' per-press step. Left as it was; changing the keyboard's feel is a
// separate player-visible change from adding on-screen buttons.
const KEY_ZOOM_STEP = 1.1;
// The on-screen zoom buttons' per-tap step: 10 taps crosses the map's default zoom (1)
// down to the zoomed-out grid threshold (0.12). Coarser than KEY_ZOOM_STEP, whose 1.1
// would take 46 taps to do the same and reads as broken on a button rather than a key.
const BUTTON_ZOOM_STEP = 1.25;
// How long a zoom button must be held before it starts ramping, roughly matching OS key
// repeat, so a plain tap never triggers the ramp.
const ZOOM_HOLD_DELAY_MS = 300;
// Ramp rate for a held zoom button, in zoom-factor-per-millisecond (applied as
// `exp(dir * rate * dt)` so it compounds correctly): the full MIN_ZOOM..MAX_ZOOM span in
// about 4 seconds of holding.
const ZOOM_RAMP_PER_MS = Math.log(MAX_ZOOM / MIN_ZOOM) / 4000;

/**
 * The id of the nearest row within radius `r` (world units) of a world point, or null.
 * Shared by findSunAt/findBlackHoleAt, which differ only in the table, id accessor and
 * radius — ties break toward whichever row is closest to the point, not table order.
 */
function nearestWithin<T>(
  rows: Iterable<T>,
  wx: number,
  wy: number,
  r: number,
  getPos: (row: T) => [number, number],
  getId: (row: T) => bigint,
): bigint | null {
  let closest: { id: bigint; dist: number } | null = null;
  for (const row of rows) {
    const [px, py] = getPos(row);
    const dx = px - wx;
    const dy = py - wy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= r && (!closest || dist < closest.dist)) {
      closest = { id: getId(row), dist };
    }
  }
  return closest?.id ?? null;
}

/**
 * Start an arrival shockwave, and count it.
 *
 * The count is a test hook in the same style as `__testIdentity` in db.ts: a canvas
 * animation is otherwise unobservable from a Playwright test, and what is worth
 * asserting is that a landing produces exactly one of these while panning the camera
 * (which also deletes swarm rows) produces none.
 */
function spawnImpact(list: Impact[], impact: Impact): void {
  addImpact(list, impact);
  const w = window as unknown as { __impactCount?: number };
  w.__impactCount = (w.__impactCount ?? 0) + 1;
}

/**
 * Test hook, published as `__swarmHeadTargets`: the target grid cell of every swarm whose
 * formation was drawn this frame, flattened as x0, y0, x1, y1, ... One array reused across
 * frames, so the swarm loop allocates nothing for it.
 */
const swarmHeadTargets: number[] = [];

/** A screen-space text block drawn over the map. The drag readout, the hover preview and
 *  the failure notice all use it, so map feedback reads as one thing. */
interface OverlayBlock {
  /** Top-left corner, clamped into the viewport at draw time. Or, with `above` set,
   *  bottom-left — see `drawOverlayBlock`. */
  sx: number;
  sy: number;
  lines: Array<{ text: string; color?: string }>;
  /** Whole-block opacity, for the notice that fades as it expires. */
  alpha?: number;
  /** Draw the block above `sy` instead of below it. The group-launch preview during a
   *  touch anchors on the fingertip, which the block would otherwise sit under and hide. */
  above?: boolean;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws one overlay block in the radial menus' caption style, kept inside the viewport. */
function drawOverlayBlock(ctx: CanvasRenderingContext2D, block: OverlayBlock, viewW: number, viewH: number) {
  ctx.save();
  ctx.globalAlpha = block.alpha ?? 1;
  ctx.font = OVERLAY_FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let textW = 0;
  for (const line of block.lines) textW = Math.max(textW, ctx.measureText(line.text).width);
  const w = textW + 16;
  const h = block.lines.length * OVERLAY_LINE_H + 10;
  const rawY = block.above ? block.sy - h : block.sy;
  const x = Math.min(Math.max(8, block.sx), Math.max(8, viewW - w - 8));
  const y = Math.min(Math.max(8, rawY), Math.max(8, viewH - h - 8));
  roundRectPath(ctx, x, y, w, h, RADIUS.md);
  ctx.fillStyle = SURFACE_BG;
  ctx.fill();
  ctx.strokeStyle = SURFACE_BORDER;
  ctx.lineWidth = 1;
  ctx.stroke();
  block.lines.forEach((line, i) => {
    ctx.fillStyle = line.color ?? CANVAS_TEXT_SOFT;
    ctx.fillText(line.text, x + 8, y + 5 + i * OVERLAY_LINE_H);
  });
  ctx.restore();
}

/**
 * A word on a pill over a body ("You", "Target"), drawn in world space at a constant
 * screen size: `zoom` scales the pill down as the map scales up. `y` is the pill's bottom.
 */
function drawMapTag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, zoom: number, fill: string, ink: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 / zoom, 1 / zoom);
  ctx.font = `700 ${FS.xs}px ${FONT_FAMILY}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(text).width + 14;
  const h = 20;
  roundRectPath(ctx, -w / 2, -h, w, h, 6);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText(text, 0, -h / 2 + 0.5);
  ctx.restore();
}

/**
 * What a payload becomes where it lands, as the target's own unit. Takes the count so the
 * noun agrees with it.
 *
 * Read off the tier table rather than named per body: this used to test planet, then sun,
 * then fall through to megaprobes, which called a base arrival and a comet arrival
 * megaprobes. A base takes super-probes and a comet takes probes.
 */
function arrivingUnit(t: TFunc, targetKind: BodyKind, count: number): string {
  return t(UNIT_KEY[TIER[targetKind]], count);
}

/**
 * What an exact send this source cannot afford would have taken. Both routes to the refusal
 * read it from here — the drag readout draws it while C is held, and `trySendExact` flashes
 * it on release — so the preview cannot promise something the release then refuses in other
 * words.
 */
function exactShortLine(t: TFunc, reason: ExactSendReason, arriving: number, targetKind: BodyKind): string {
  const unit = arrivingUnit(t, targetKind, arriving);
  return reason === "levelUp"
    ? t("flash.cannotLevelUp", arriving, unit)
    : reason === "defend"
      ? t("flash.cannotDefend", arriving, unit)
      : t("flash.cannotTake", arriving, unit);
}

/** Why there is no defend send to make, in the words both the drag readout and the flash
 *  on release use. */
type DefendRefusal = "holds" | "tooLate" | "automated" | "relay";

function defendRefusalLine(t: TFunc, why: DefendRefusal): string {
  return why === "holds" ? t("flash.defendHolds")
    : why === "tooLate" ? t("flash.defendTooLate")
    : why === "relay" ? t("flash.defendRelay")
    : t("flash.defendAutomated");
}

/**
 * The defend send can be refused for reasons an exact send has no use for: the planet holds
 * without help, the help lands too late, or the planet's own automation (Auto upgrade, or a
 * relay out of it) would spend it the moment it lands.
 */
type DefendSendQuote =
  | ExactSendQuote
  /** `close`: it only holds if the launch is stamped in time; see `defendQuote`. */
  | { kind: "send"; reason: ExactSendReason; probes: number; arriving: number; close: boolean }
  | { kind: "refused"; why: DefendRefusal };

/** Whether a quote is a send that is racing an attack, for the warning beside it. */
function isClose(q: DefendSendQuote | null | undefined): boolean {
  return q?.kind === "send" && "close" in q && q.close;
}

/**
 * The border-toll line a launch readout carries, or nothing when the launch stays inside
 * one galaxy. Shared by the hover aggregate and the drag readout so the two cannot
 * describe the same border differently.
 */
/**
 * One body a launch could leave from, priced for this particular target.
 *
 * Everything circumstantial is resolved once in `collectAttackSources` and carried, rather
 * than re-derived per consumer: the dial, the drag readout and the capture quote all have to
 * agree, and each of them re-deriving `unitCost` or `travelMs` is how they stop agreeing.
 */
interface AttackSource {
  id: bigint;
  max: number;
  distGU: number;
  velMult: number;
  travelMs: number;
  unitCost: number;
  floor: number;
  outOfRange: boolean;
  lossPct: number;
  /** The source owner's Assault level. */
  assault: number;
  /** The field multipliers of a planet fight launched from here (Staging over Shield,
   *  Bunker over Breach); `NO_FIELDS` for any other target. */
  fields: CombatFields;
  /** The source owner's Bombard, for a base launching at a sun or a black hole; else 0. */
  bombard: number;
  /** The border toll a Warp Gate jump pays into the exit gate's galaxy, after it loses
   *  `jumpLoss` of itself; null when the payload does not jump. `floor` already accounts for
   *  both; `lossPct` and `travelMs` are the exit gate's. */
  jumpTollPct: number | null;
  /** Percent the jump loses at its exit gate (less at an Anchor). */
  jumpLoss: number;
}

/** Where the source sits, which only the drawing passes need. */
interface AttackSourceGeometry {
  sourceX: number;
  sourceY: number;
  cx: number;
  cy: number;
}

function borderTollLine(t: TFunc, lossPct: number, alert: string): Array<{ text: string; color: string }> {
  if (lossPct <= 0) return [];
  if (lossPct >= UNREACHABLE_LOSS_PCT) return [{ text: t("drag.unreachable"), color: alert }];
  return [{ text: t("drag.intergalactic", lossPct), color: alert }];
}

/**
 * What the exact send against a target would cost, or why there is none. Produced by
 * `exactSendQuote` and consumed by both routes to the same launch: the dial's exact-send
 * detent and the held-C drag modifier.
 *
 * Two things a target can be worth an exact send for, and `reason` says which: a body that
 * is not yours can be TAKEN, and a planet that is yours can be LEVELLED UP. Everything from
 * "how many units must arrive" onwards is shared, so one quote carries both — only the copy
 * and the requirement differ.
 */
type ExactSendQuote =
  /** `probes` is what the source pays, `arriving` what has to land for the outcome. */
  | { kind: "send"; reason: ExactSendReason; probes: number; arriving: number }
  /** Worth doing, but out of this source's reach. `arriving` is what it would take. */
  | { kind: "tooExpensive"; reason: ExactSendReason; arriving: number }
  /** Nothing exact to send: a black hole, a group, a friendly sun, or a planet that has no
   *  level left to buy and cannot be taken either. */
  | { kind: "none" };

/**
 * What one source pays for `arriving` units to land, or that it cannot. From here on the
 * border toll and the tier conversion are the only things between an arriving count and a
 * payload, and `payloadToDeliver` inverts both, so every exact send prices the same way.
 */
function priceExact(s: AttackSource, arriving: number, reason: ExactSendReason): ExactSendQuote {
  let probes = s.outOfRange ? null : payloadToDeliver(arriving, s.unitCost, s.lossPct, s.jumpTollPct != null ? Infinity : s.max);
  // A jump halves the payload and pays its own toll first, so the source pays the
  // inverse of that too.
  if (probes != null && s.jumpTollPct != null) {
    probes = beforeJump(probes, s.jumpTollPct, s.jumpLoss);
    if (probes != null && probes > s.max) probes = null;
  }
  // Out of reach, or the payload lands under the launch floor the server gates on.
  if (probes == null || probes < s.floor) return { kind: "tooExpensive", reason, arriving };
  return { kind: "send", reason, probes, arriving };
}

/** What the dial says when G is pressed and there is no defend send to make. */
function defendNoteFor(t: TFunc, q: DefendSendQuote): string | undefined {
  if (q.kind === "refused") return defendRefusalLine(t, q.why);
  if (q.kind === "tooExpensive" && q.reason === "defend") return exactShortLine(t, "defend", q.arriving, "planet");
  return undefined;
}

/** The sendable part of a defend quote, for the dial's G key. */
function defendSent(q: DefendSendQuote): { probes: number; arriving: number } | undefined {
  return q.kind === "send" ? { probes: q.probes, arriving: q.arriving } : undefined;
}

/** The sendable part of a quote, for callers that can only act on one they can afford. */
function exactSent(q: ExactSendQuote): { probes: number; arriving: number; reason: ExactSendReason } | undefined {
  return q.kind === "send" ? { probes: q.probes, arriving: q.arriving, reason: q.reason } : undefined;
}

/** One source, as far as a payload is concerned. The subset of the attack-slider source
 *  that `trimmedSend` needs, so the drag path can hand it a freshly collected source and
 *  the dial the one it is holding. */
type PayloadSource = {
  max: number;
  unitCost: number;
  floor: number;
  outOfRange: boolean;
  lossPct: number;
  jumpTollPct?: number | null;
  jumpLoss?: number;
};

/** What one source's payload of `count` lands as at the target. */
function arrivingFrom(s: PayloadSource, count: number): number {
  return s.jumpTollPct != null
    ? arrivingAfterJump(count, s.jumpTollPct, s.lossPct, s.unitCost, s.jumpLoss)
    : Math.floor(applyCrossGalaxyLoss(count, s.lossPct) / s.unitCost);
}

/**
 * What a send percentage actually costs one source: the raw percentage of the stockpile,
 * trimmed to what converts. The probes above the last whole unit would be debited and
 * destroyed on arrival, so they stay at the source, and the server trims the same way.
 *
 * THE definition of a percentage send client-side — the dial's launch, its readout and the
 * held-digit drag readout all go through here, so none of them can quote a count another
 * one does not send.
 */
function trimmedSend(s: PayloadSource, percent: number): number {
  const raw = percent >= 100 ? s.max : computeSendCount(s.max, percent, 1);
  // A jump halves the payload and pays its own toll before the border, so the trim would not
  // line up with what converts; the server spends a jumped payload as asked, and so does this.
  if (s.jumpTollPct != null) return raw;
  return lossFreePayload(raw, s.unitCost, s.lossPct) ?? raw;
}

interface Camera {
  x: number;
  y: number;
  zoom: number;
}

interface DragState {
  type: "pan" | "launch" | "selectRect";
  startScreenX: number;
  startScreenY: number;
  sourcePlanetId?: bigint;
  sourceSunId?: bigint;
  // The galaxy whose black hole was clicked (for opening its collapse menu).
  sourceBlackHoleGalaxyId?: bigint;
  sourceBaseId?: bigint;
  sourceCometId?: bigint;
  sourceWorldX?: number;
  sourceWorldY?: number;
  currentScreenX: number;
  currentScreenY: number;
  /** When the pointer first travelled further than the click threshold. Undefined
   *  while the gesture could still turn out to be a click. */
  movedAt?: number;
  /** A marquee started by box-select mode rather than by Ctrl/Cmd. The two commit
   *  differently: box mode replaces the selection and clears it on a click, the
   *  modifier keeps its long-standing additive behaviour. */
  fromBoxMode?: boolean;
  /** Box-select mode was on `add` when this marquee started, so it adds rather than
   *  replaces. Captured at the start, not read at the end: the mode is a ref, and a box
   *  must commit the way it was drawn. */
  boxAdds?: boolean;
  /** A pan handed to the finger a pinch left on the screen. Lifting it is not a tap. */
  afterPinch?: boolean;
}

/**
 * Box-select mode. `add` is what Shift does to a `replace` box, as a mode rather than a
 * held key: Shift cannot be held on a touchscreen, so without it a phone can only ever
 * replace a selection with a box, never build one up.
 */
type BoxMode = "off" | "replace" | "add";

/** A body picked on the map, used as the target of a Command Center action. */
export interface PickedBody {
  id: bigint;
  isSun: boolean;
  x: number;
  y: number;
}

export interface GameCanvasHandle {
  /** Centre on the body this player owns with the most probes, a black hole outranking a
   *  sun and a sun a planet. False when they own nothing cached, in which case the camera
   *  went to their home position instead — the caller's cue to retry once rows arrive. */
  /** Centre on the player's main body. `fitQuest`, used at spawn: on a phone, zoom out just
   *  far enough that the first quest's target is on screen too. */
  focusPlayer: (opts?: { fitQuest?: boolean }) => boolean;
  focusIdentity: (identity: string) => boolean;
  focusPlanet: (x: number, y: number) => void;
  /** Every planet, sun and black hole this player owns, for the Focus panel's body
   *  list. Same enumeration `focusPlayer` ranks over, just returned instead of reduced
   *  to a single winner. */
  listOwnedBodies: () => FocusCandidate[];
  /** Every in-flight swarm relevant to this player, for the Focus panel's movement list.
   *  Lives here rather than in the panel so a swarm's target owner resolves through the
   *  canvas's dirty-flagged `getDerived()` cache instead of the SDK's scanning `find()` —
   *  see `collectMovements`. */
  listMovements: () => Movement[];
  /** Replace the map selection with these ids. This is how a Command Center query
   *  result reaches the existing selection toolbar. Planets and suns are pinned so
   *  off-screen ones stay subscribed; a base needs none, since `base` is already a
   *  whole-table subscription. */
  selectBodies: (kind: "planet" | "sun" | "base", ids: bigint[]) => void;
  /** The single body currently selected on the map, or null when the selection is
   *  empty or holds more than one. Reading the selection is what lets the panel take
   *  a target without a separate picking mode. */
  getPickedBody: () => PickedBody | null;
  /** Middle of the view in grid units. The other half of "centre this on somewhere I
   *  can see", for when the selection is not a single body. */
  getViewCenter: () => { x: number; y: number };
  /** Centre on one of your bodies and open its ring, as a tap with no selection does. The
   *  keyboard and screen reader route to a body's actions, from the Focus panel. False when
   *  the body is not loaded or not yours. */
  openBodyMenu: (kind: BodyKind, id: bigint) => boolean;
  /** Centre on `targetId` and open the send dial from `sourceId` at it, the dial a drag
   *  opens. With a selection live, the whole selection is the source instead, as a tap on
   *  the target would send it. False when the pairing cannot send. */
  openSendDial: (sourceKind: SourceKind, sourceId: bigint, targetKind: BodyKind, targetId: bigint) => boolean;
  /** What a send from one source at a target would do, from the same numbers the dial
   *  draws: travel time, the border toll, whether the source can field one unit, and the
   *  exact send that takes the target or levels it up if the source can afford it. */
  quoteSend: (sourceKind: SourceKind, sourceId: bigint, targetKind: BodyKind, targetId: bigint) => SendQuote | null;
  /** Add a body to the selection or take it out, as a Ctrl-click does. */
  toggleSelected: (kind: "planet" | "sun" | "base", id: bigint) => void;
  /** Add many bodies of one kind to the selection (dropping the other kinds, as a single
   *  select does), or take them out. One update for the lot. */
  setSelected: (kind: "planet" | "sun" | "base", ids: readonly bigint[], on: boolean) => void;
  /** Whether a body is in the selection, and how many bodies the selection holds. */
  isSelected: (kind: "planet" | "sun" | "base", id: bigint) => boolean;
  selectionSize: () => number;
  /** The map canvas, which a clip films. */
  getMapCanvas: () => HTMLCanvasElement | null;
  /** What the cinematic director could film right now, from the cache. */
  listMoments: () => Moment[];
  /** The camera in world pixels, for a camera move's start and end. */
  getCamera: () => { x: number; y: number; zoom: number };
  /** Tell the map a clip of this aspect and output width is recording, or that none is. */
  setCapture: (spec: { aspect: Aspect; outW: number } | null) => void;
}

/** See `GameCanvasHandle.quoteSend`. */
export interface SendQuote {
  travelMs: number;
  lossPct: number;
  /** The source cannot field one conversion unit at this target. */
  outOfRange: boolean;
  /** Set when the exact send is affordable: what it achieves and what it costs. */
  exact?: { reason: ExactSendReason; probes: number };
}

interface Props {
  conn: DbConnection;
  myIdentity: string;
  onPlayerSelect?: (identity: string) => void;
  /** The cinematic camera. While it steers, it sets the camera every frame; any camera
   *  input from the player hands control back. */
  cinematic?: CinematicCamera;
  /** Opens the recording panel, from the map's Record button. */
  onOpenRecord?: () => void;
}

/** A planet's production interval and rate, as `effectiveStats` returns them. */
type ProductionStats = readonly [number, number];

function newProductionStats(): RowMemo<ProductionStats> {
  return new RowMemo();
}

/**
 * Adds an open chevron to the current path: two arms of length `c` meeting at `(tx, ty)`,
 * pointing along the unit direction `(ux, uy)`. The attack lines of the zoomed-in map and
 * the route lines of the galaxy-disk view share it, so both arrows have one shape.
 */
function traceChevron(ctx: CanvasRenderingContext2D, tx: number, ty: number, ux: number, uy: number, c: number) {
  ctx.moveTo(tx - ux * c - uy * c * 0.8, ty - uy * c + ux * c * 0.8);
  ctx.lineTo(tx, ty);
  ctx.lineTo(tx - ux * c + uy * c * 0.8, ty - uy * c - ux * c * 0.8);
}

const GameCanvas = forwardRef<GameCanvasHandle, Props>(function GameCanvas({ conn, myIdentity, onPlayerSelect, cinematic, onOpenRecord }, ref) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<Camera>({ x: 0, y: 0, zoom: 1 });
  // Read by the render loop, so a new instance does not restart it.
  const cinematicRef = useRef(cinematic);
  useEffect(() => { cinematicRef.current = cinematic; }, [cinematic]);
  // While a clip records: its aspect and output width. The map then draws at the pixel
  // ratio that makes the filmed crop as sharp as the clip, and the cinematic camera frames
  // the crop rather than the whole window. `resizeNowRef` re-lays the canvas out on change.
  const captureRef = useRef<{ aspect: Aspect; outW: number } | null>(null);
  // The eased camera while filming (see cinematic/smoothCamera.ts); null when input moves
  // the camera directly. Written only by the render loop.
  const smoothRef = useRef<{ state: SmoothState; at: number } | null>(null);
  const resizeNowRef = useRef<(() => void) | null>(null);
  // Touching the map, or a pan or zoom key, takes the camera back from the cinematic
  // camera. Capture phase, so it runs before any handler that might stop the event.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const interrupt = () => cinematicRef.current?.interrupt();
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTextEntry(e.target as HTMLElement | null)) return;
      if (CAMERA_KEYS.has(e.key)) interrupt();
    };
    canvas.addEventListener("pointerdown", interrupt, { capture: true });
    canvas.addEventListener("wheel", interrupt, { capture: true, passive: true });
    window.addEventListener("keydown", onKey, { capture: true });
    return () => {
      canvas.removeEventListener("pointerdown", interrupt, { capture: true });
      canvas.removeEventListener("wheel", interrupt, { capture: true });
      window.removeEventListener("keydown", onKey, { capture: true });
    };
  }, []);
  // Every place zoom changes — the wheel, the +/- keys, pinch, and the two on-screen
  // buttons below — goes through this rather than writing `cameraRef.current.zoom`
  // directly, so the clamp is applied once.
  const zoomBy = useCallback((factor: number) => {
    cinematicRef.current?.interrupt();
    const cam = cameraRef.current;
    cam.zoom = clampZoom(cam.zoom * factor);
  }, []);
  // While a zoom button is held: which direction, and since when. Read by the render
  // loop's ramp, which is time-based rather than per-frame so it does not run at half
  // speed on the 30 fps phone path (TOUCH_FRAME_MS) it exists for.
  const zoomHoldRef = useRef<{ dir: 1 | -1; since: number } | null>(null);
  // Whether the hold above actually ramped the zoom, so releasing a long hold does not
  // also apply the button's ordinary per-tap step on top of it.
  const zoomRampedRef = useRef(false);
  const dragRef = useRef<DragState | null>(null);
  // Source of an in-progress drag-launch, pinned alongside the selection so it
  // stays subscribed if the camera pans/zooms out mid-drag (see refreshPins).
  const dragPinRef = useRef<{ planetId?: bigint; sunId?: bigint }>({});
  // Target of the open attack dial. Only its surrounding suns are pinned, not the body:
  // the dial quotes the target's defended garrison for as long as it is open, and the
  // camera is free to move in the meantime (see refreshPins).
  const targetPinRef = useRef<{ kind: TargetKind; id: bigint } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  // Extra world-space radius every body hit test allows, on top of the body's own radius.
  // Zero for a mouse, which lands where it is pointed. A fingertip covers the target it is
  // aiming at, and the radii are world-space (PLANET_RADIUS 38, SUN_BODY_RADIUS_PX 48), so
  // they shrink with the zoom until a planet is smaller than the finger picking it. Held
  // here rather than passed down so the hit-test callbacks keep their signatures, and with
  // them their identities — they are effect dependencies, and rebinding every listener on
  // a change of input device would be a strange way to widen a circle.
  const hitSlopRef = useRef(0);
  // The planet a touch player chose Send on in its ring: until it is used or the selection
  // is cleared, a tap on one of their own bodies is the send target rather than a selection
  // edit (see tapOnOwnBodyWhileSelected), so gathering between own planets works by tap too.
  const sendFromRef = useRef<bigint | null>(null);
  // Mirrors whether `sendFromRef` is set, for the render: the selection tray says "tap the
  // target" instead of its usual hint while a tap-to-send waits for one. Set only through
  // `setSendFrom`, which keeps the two in step.
  const [tapSending, setTapSending] = useState(false);
  const setSendFrom = useCallback((id: bigint | null) => {
    sendFromRef.current = id;
    setTapSending(id !== null);
  }, []);
  // Last known pointer position in screen coords, tracked with or without a drag so the
  // hover preview can hit-test the body under the cursor. Null when the pointer has left
  // the canvas, and cleared on touch end — a finger has no hover.
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  // Transient notice for an action that did nothing, pinned to the world point where it
  // was attempted so it reads as an answer to that click rather than as a system message.
  const flashRef = useRef<{ text: string; worldX: number; worldY: number; until: number } | null>(null);
  // Cached readout for the hover preview. The lines to the target redraw every frame;
  // summing what a few hundred sources can field does not need to (HOVER_AGG_INTERVAL_MS).
  const hoverAggRef = useRef<{ key: string; at: number; lines: string[]; crossLossPct: number } | null>(null);
  // Launches completed this session, gating the modifier hint on the drag readout.
  const launchesSeenRef = useRef(0);
  const animFrameRef = useRef<number>(0);
  const playerColorsRef = useRef<Map<string, { color: string; username: string; animation: number; particleEffect: number }>>(new Map());
  const myPlayerRef = useRef<object | null>(null);
  // Spatial grid index for fast planet lookup by world position
  // Planets by id and by grid cell, kept live from the table callbacks; see `PlanetIndex`.
  const planetIndexRef = useRef<PlanetIndex<Planet>>(new PlanetIndex<Planet>());
  // Cached set of active swarm paths (source→target) for render loop
  const activeSwarmPathsRef = useRef<Set<string>>(new Set());
  // Same, for sun swarms — lets the sun-automation indicator skip its dashed line
  // when a swarm is already in flight, without an O(automations*sun_swarms) scan.
  const activeSunSwarmPathsRef = useRef<Set<string>>(new Set());
  // Largest in-flight sun swarm, used to normalise supply-line opacity. Maintained
  // alongside the path set above so the zoomed-out pass does not rescan sun_swarm
  // once per frame just to find a maximum.
  const maxSunSwarmProbesRef = useRef(1);
  const maxSunSwarmProbesDirtyRef = useRef(true);
  // Cached automation rows, for menu state, the logistics blink, and the attack dial's
  // target-aware `matchAutomation` — own bodies only. The dedicated automation-link render
  // pass reads the automation tables directly instead, since it also draws clanmates'
  // links and needs each row's resolved target the same way, just for a different owner
  // set. Keyed by source id (a Map, not a Set) so `matchAutomation` can read the target and
  // threshold straight out of the cache instead of the SDK's scanning `find()` — the attack
  // dial evaluates it every render while open, over every selected source.
  const attackAutoRef = useRef<Map<bigint, AttackAutomation>>(new Map());
  const upgradeAutoRef = useRef<Set<bigint>>(new Set());
  const sunAutoRef = useRef<Map<bigint, SunAttackAutomation>>(new Map());
  const baseAutoRef = useRef<Map<bigint, BaseRelayAutomation>>(new Map());
  const idlePlanetsRef = useRef(new IdlePlanetIndex());
  const refreshIdlePlanet = useCallback((id: bigint) => {
    const p = planetIndexRef.current.byId.get(id);
    if (!p) { idlePlanetsRef.current.delete(id); return; }
    idlePlanetsRef.current.update({
      id, x: p.x, y: p.y, level: p.level, mine: p.ownerHex === myIdentity,
      hasRelay: attackAutoRef.current.has(id), hasAutoUpgrade: upgradeAutoRef.current.has(id),
    });
  }, [myIdentity]);
  // Cached clan/sun/planet aggregates, rebuilt only when those tables change.
  // The two halves carry their own dirty flags: `player_tech` and `clan_member`
  // are subscribed globally, so without the split any stranger's tech purchase
  // would force a full re-walk of every subscribed planet and sun.
  const playerDataRef = useRef<PlayerData | null>(null);
  const bodyDataRef = useRef<BodyData | null>(null);
  const playerDataDirtyRef = useRef(true);
  const bodyDataDirtyRef = useRef(true);
  // The merged view handed to the draw passes, rebuilt only when a half changes
  // so consumers can keep destructuring one object.
  const derivedRef = useRef<DerivedData | null>(null);
  // Black-hole collapse animation (client-only): we don't get a "collapsed"
  // event, so we diff the black_hole table each frame — a black hole that was
  // present last frame and is now gone triggers an implosion at its last spot.
  const blackHolesSeenRef = useRef<Map<bigint, { x: number; y: number; r: number; color: string; probeCount: number }>>(new Map());
  // `outcome` is decided once, at the moment the black hole vanishes: the garrison it
  // last carried was either near zero (spent by its own instability, see
  // `consume_unstable_black_holes`) or at least BLACK_HOLE_COLLAPSE_THRESHOLD (only
  // reachable by a player calling `collapse_black_hole`, which requires that many).
  // There is no cheaper signal available to every viewer — the log row the server writes
  // for the instability case is owner-scoped and most viewers of a given galaxy are not
  // its owner — so the last known garrison size is what tells the two apart here.
  const collapseAnimsRef = useRef<Array<{ x: number; y: number; r: number; color: string; start: number; outcome: "loss" | "victory" }>>([]);
  // Arrivals (client-only, same reasoning as the implosions above): a swarm landing is not
  // an event we receive, it is the swarm row being deleted by the server tick that resolved
  // it. See impacts.ts for how that is told apart from a row merely leaving the viewport
  // subscription.
  const impactsRef = useRef<Impact[]>([]);
  // Bodies that just changed hands, keyed by world position, with when and from whom: the
  // render loop redraws their outline in the new colour from the side the swarm came in.
  // Written by the row callbacks below, pruned by the render loop (interior mutability,
  // confined to those two).
  const capturesRef = useRef<Map<string, { start: number; oldOwnerHex: string | null }>>(new Map());
  // Track whether tab is visible for pausing RAF
  const tabVisibleRef = useRef(!document.hidden);

  /**
   * The cached aggregates, rebuilding only the half (or halves) whose source
   * tables changed since the last call. Called once per frame by the render loop
   * and on demand by the input handlers that need production estimates.
   */
  const getDerived = useCallback((): DerivedData => {
    let changed = false;
    if (playerDataDirtyRef.current || !playerDataRef.current) {
      playerDataRef.current = buildPlayerData(conn, myIdentity);
      playerDataDirtyRef.current = false;
      changed = true;
    }
    // Deliberately no body invalidation here. Body data reads `playerClanMap`, which
    // is built purely from `clan_member` — and that table's callback already marks
    // both halves. Forcing a rebuild on every player-data change would put
    // `player_tech` (unfiltered, so it churns with the whole world's purchases)
    // right back in the path of the expensive planet/sun walk.
    // Players are always rebuilt before bodies above, so the clan map is fresh.
    if (bodyDataDirtyRef.current || !bodyDataRef.current) {
      bodyDataRef.current = buildBodyData(conn, playerDataRef.current, planetIndexRef.current.byId);
      bodyDataDirtyRef.current = false;
      changed = true;
    }
    if (changed || !derivedRef.current) {
      derivedRef.current = { ...playerDataRef.current, ...bodyDataRef.current };
    }
    return derivedRef.current;
  }, [conn, myIdentity]);

  /** Whether a landing swarm's sender is on its target's side, read after the landing:
   *  the same owner, or both you and your clan. */
  const arrivalFriendly = useCallback((senderHex: string, targetHex: string | null | undefined): boolean => {
    if (!targetHex) return false;
    if (senderHex === targetHex) return true;
    const group = getDerived().myGroup;
    return isFriendly(strategicRelation(senderHex, myIdentity, group))
      && isFriendly(strategicRelation(targetHex, myIdentity, group));
  }, [getDerived, myIdentity]);

  const [, forceUpdate] = useState(0); // trigger re-render when automation subscriptions change (for menu highlight)
  // Layout only. Gesture behaviour keys off touch capability instead (`isTouchDevice`
  // inside the render effect), because the two are not the same device question.
  const { phone } = useViewport();
  // The cell a drag-to-empty-space is asking to raise a base on. Raising is free and
  // instant, so there is nothing to choose: the confirmation exists to say what appears
  // there, and that an empty base pays nothing and falls to any payload.
  const [raisePrompt, setRaisePrompt] = useState<{ x: number; y: number } | null>(null);
  const [abandonPrompt, setAbandonPrompt] = useState<{ baseId: bigint; empty: boolean } | null>(null);
  // The base whose Build panel is open, if any. Kept open across builds; it re-reads the
  // row from the subscription on every render.
  const [buildPanelBaseId, setBuildPanelBaseId] = useState<bigint | null>(null);
  // The clan marker picker on one body, and the small ring a clan member gets on a body that
  // is not theirs (Mark, Owner). Both clan members only.
  const [markerPopup, setMarkerPopup] = useState<{ body: NamedBody; screenX: number; screenY: number } | null>(null);
  const [foreignPopup, setForeignPopup] = useState<{
    kind: BodyKind;
    id: bigint;
    ownerHex: string | null;
    screenX: number;
    screenY: number;
  } | null>(null);
  // Guard for the handlers below that follow a reducer call with a toast asserting it
  // worked: without a socket that toast would be a lie, since the SDK queues the call on
  // a connection that is about to be discarded rather than rejecting it (see the
  // `SPAWN_CALL_TIMEOUT_MS` comment in App.tsx). Most reducer calls in this file rely on
  // the connection notice instead of an individual guard — this is only for the handlers
  // whose only feedback IS a claimed success.
  const requireConnection = useCallback(() => {
    if (isConnectionLive()) return true;
    showToast(t("conn.reconnecting"));
    return false;
  }, [t]);

  // Seconds left on the server's burst-rate lockout. Shown as a standing notice rather
  // than a toast: while it holds, every world-changing action is refused, and a refused
  // call writes nothing and so triggers no further row change to hang a toast off. A
  // player who kept clicking would otherwise watch the map do nothing in silence.
  const lockoutSeconds = useActionLockout(conn, myIdentity);
  // Announced once as the lockout begins, not every second of its countdown, which is all
  // the chip below changes by.
  const lockedOut = lockoutSeconds > 0;
  useEffect(() => {
    if (lockedOut) announce(t("toast.rateLimited", lockoutSeconds), "assertive");
    // Only on the transition into a lockout; the seconds are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedOut]);

  // Say why an action did nothing, at the point on the map where it was attempted.
  const showFlash = useCallback((text: string, worldX: number, worldY: number) => {
    flashRef.current = { text, worldX, worldY, until: Date.now() + FLASH_MS };
  }, []);

  // Mirror of the selection for the top-center header and its buttons. The selection
  // itself lives in refs (read imperatively by the canvas loop); this state is
  // updated alongside every selection mutation so the header re-renders reactively.
  // The ids and not just the sizes, because the buttons act on them and reading a ref
  // during render is exactly the stale read React warns about.
  const [selection, setSelection] = useState<
    { planets: bigint[]; suns: bigint[]; blackHoles: bigint[]; bases: bigint[] }
  >({ planets: [], suns: [], blackHoles: [], bases: [] });
  const [isDragging, setIsDragging] = useState(false);
  // The first-send coach mark's anchor: the player's planet on screen while the first quest
  // is open, or null. Updated at the quest guide's cadence from the render loop. Hidden for
  // the session once the player closes it.
  const [firstSendAnchor, setFirstSendAnchor] = useState<{ x: number; y: number; r: number; tx: number; ty: number } | null>(null);
  const [firstSendHidden, setFirstSendHidden] = useState(false);
  // Relation colours (you, your clan, everyone else) instead of each player's own, at every
  // zoom. A preference in the Account panel; the render loop reads the ref.
  const relations = useRelationColours();
  const relationColoursRef = useRef(relations);
  useEffect(() => { relationColoursRef.current = relations; }, [relations]);
  // What needs you: bodies under attack and idle planets. Idle membership is maintained by
  // row callbacks; incoming countdowns refresh at most four times a second. The two
  // counters step the camera through each list, so each keeps its own position in it.
  const [attention, setAttention] = useState<Attention>({ incoming: [], idle: [] });
  const attentionRef = useRef(attention);
  const attentionCursorRef = useRef({ incoming: 0, idle: 0 });
  const jumpToAttention = useCallback((which: "incoming" | "idle") => {
    const list = attentionRef.current[which];
    if (list.length === 0) return;
    const i = attentionCursorRef.current[which] % list.length;
    attentionCursorRef.current[which] = i + 1;
    const target = list[i];
    cameraRef.current.x = target.x * GRID_UNIT;
    cameraRef.current.y = target.y * GRID_UNIT;
    cameraRef.current.zoom = Math.max(cameraRef.current.zoom, 0.72);
  }, []);
  // Which lines the map draws: everything, in-flight swarms only, or none. Persisted like
  // the map mode; the render loop reads the ref.
  const [lineMode, setLineMode] = useState<LineMode>(() => parseLineMode(safeLocal.getItem("lineMode")));
  const lineModeRef = useRef(lineMode);
  useEffect(() => { lineModeRef.current = lineMode; safeLocal.setItem("lineMode", lineMode); }, [lineMode]);
  // Box-select mode: while it is on, dragging empty space draws a marquee instead of
  // panning. State drives the button and the cursor; the input handlers read the ref, so
  // toggling the mode never rebinds every listener. Deliberately not persisted — a mode
  // that takes away one-finger panning must not come back after a reload.
  const [boxMode, setBoxMode] = useState<BoxMode>("off");
  const boxModeRef = useRef(boxMode);
  useEffect(() => { boxModeRef.current = boxMode; }, [boxMode]);
  // The Colour vision setting. The render loop reads the ref; the player-colour map below
  // takes the value directly and re-seeds when it changes.
  const colourMode = useColourVision();
  const colourModeRef = useRef(colourMode);
  useEffect(() => { colourModeRef.current = colourMode; }, [colourMode]);
  // Attack/reinforce menu state. `sources` is the list of selected source planets
  // (a single-element list for drag-to-launch); the chosen percentage is applied
  // to each source individually. `aggMax`/`outOfRange` drive the menu's display +
  // enable state (outOfRange = every source empty). `distGU` per source drives the
  // travel-time range shown on the menu. `timeLabel` is the formatted min–max time.
  // One unified attack slider for all source→target combinations (planet→planet,
  // planet→sun, sun→sun, sun→black-hole). The `descriptor` (from attackControls)
  // carries the launch/automation reducers, conversion floor (`minPayload`), and
  // threshold-dial config, so a single open/send/auto/render path serves all four.
  // `outOfRange` per source = below one arriving conversion unit AFTER the cross-galaxy
  // toll, i.e. `max < minPayloadFor(descriptor.minPayload, lossPct)`;
  // `aggMax` sums only eligible sources so the preview never counts sources that would
  // be dropped on send. `distGU` per source drives the travel-time range.
  // `lossPct` per source: the target galaxy's border toll, 0 when the target sits in that
  // source's own galaxy and UNREACHABLE_LOSS_PCT when it takes no launch at all.
  // Per-source because a multi-selection can mix galaxies.
  const [attackSlider, setAttackSlider] = useState<{
    descriptor: AttackDescriptor;
    // `floor` is the per-source payload that lands one unit, already including the
    // cross-galaxy toll — the server rejects anything under it. Infinity for a source
    // whose target galaxy is unreachable, which makes it out of range at every payload.
    // `unitCost` is what one ARRIVING unit costs this source: the descriptor's flat
    // floor, except planet→sun, where the Conversion tech discounts it per source.
    sources: AttackSource[];
    targetId: bigint;
    aggMax: number;
    timeLabel: string;
    screenX: number;
    screenY: number;
    // The exact send, for the dial's detent. Recomputed while the menu is open, because
    // both requirements move: a defender's garrison grows, and so does a friendly planet's.
    exact?: { probes: number; arriving: number; reason: ExactSendReason };
    // The defend send for the dial's G key, on a planet of yours with hostile swarms
    // inbound. Recomputed alongside `exact`.
    defend?: { probes: number; arriving: number };
    // Why G has nothing to send, for the dial to say when it is pressed: the same line the
    // drag readout and its flash use.
    defendNote?: string;
    // A launch from your own Warp Gate: the friendly gates it could jump through, and the
    // one picked (null flies direct). Absent for every other source.
    jump?: { sourceId: bigint; gates: FriendlyGate[]; via: bigint | null };
  } | null>(null);

  const [planetPopup, setPlanetPopup] = useState<{
    planetId: bigint;
    screenX: number;
    screenY: number;
  } | null>(null);

  const [sunPopup, setSunPopup] = useState<{
    sunId: bigint;
    screenX: number;
    screenY: number;
  } | null>(null);

  const [basePopup, setBasePopup] = useState<{
    baseId: bigint;
    screenX: number;
    screenY: number;
  } | null>(null);

  const [blackHolePopup, setBlackHolePopup] = useState<{
    galaxyId: bigint;
    screenX: number;
    screenY: number;
  } | null>(null);

  // The emote ring, opened from any own-body ring's Emote entry (which it replaces, at the
  // same spot) or directly by clicking your own comet.
  const [emotePopup, setEmotePopup] = useState<{
    target: EmoteTarget;
    screenX: number;
    screenY: number;
  } | null>(null);

  // Galaxy awaiting collapse confirmation. Held here rather than in the radial menu
  // because that menu unmounts as soon as the click lands outside it.
  const [confirmCollapse, setConfirmCollapse] = useState<bigint | null>(null);

  // A handover in progress, in its two steps: pick a clanmate, then confirm. Held here
  // rather than in the radial menu for the reason `confirmCollapse` is: that menu unmounts
  // as soon as the click lands outside it, and the body stops being ours mid-flow.
  const [givePicker, setGivePicker] = useState<{ kind: BodyKind; ids: bigint[] } | null>(null);
  const [confirmGive, setConfirmGive] = useState<{
    kind: BodyKind;
    ids: bigint[];
    toHex: string;
    toName: string;
  } | null>(null);

  // The body whose rename dialog is open. Held here for the reason `givePicker` is.
  const [renaming, setRenaming] = useState<{ kind: BodyKind; id: bigint } | null>(null);

  // Whether any menu, dial or dialog is open, mirrored into a ref for the Escape
  // handler — it lives in the input effect and must not re-bind on every popup change.
  const menuOpenRef = useRef(false);
  useEffect(() => {
    menuOpenRef.current =
      planetPopup !== null || sunPopup !== null || basePopup !== null || blackHolePopup !== null ||
      emotePopup !== null || attackSlider !== null || confirmCollapse !== null ||
      givePicker !== null || confirmGive !== null || renaming !== null ||
      markerPopup !== null || foreignPopup !== null;
  }, [planetPopup, sunPopup, basePopup, blackHolePopup, emotePopup, attackSlider, confirmCollapse, givePicker, confirmGive, renaming, markerPopup, foreignPopup]);

  // While a black-hole menu is open, subscribe to every sun in that galaxy. The
  // collapse gate counts galaxy-wide sun control, but the viewport chunk subscription
  // only caches on-screen suns — without this the count under-reports and the button
  // would light up when the server would still reject the collapse.
  useEffect(() => {
    updateGalaxySunSubscription(blackHolePopup?.galaxyId ?? null);
    return () => updateGalaxySunSubscription(null);
  }, [blackHolePopup?.galaxyId]);

  // Selected sources (alternative to drag-and-drop), chosen via the explicit
  // Select button in a planet/sun/base radial menu, the Command Center's
  // "select on map", or via Ctrl+drag marquee (planets, suns and black holes only —
  // see the marquee handler). Kept in refs so the render loop can draw selection rings
  // without re-subscribing. Planets, suns, black holes and bases are mutually exclusive:
  // selecting one kind clears the other three. A black hole and a base both launch
  // nothing, so their selection carries only Give; the other two also drive the send
  // dial.
  const selectedPlanetIdsRef = useRef<Set<bigint>>(new Set());
  const selectedSunIdsRef = useRef<Set<bigint>>(new Set());
  const selectedBlackHoleIdsRef = useRef<Set<bigint>>(new Set());
  // Populated by the base radial menu's Select control and by the Command Center's
  // "select on map" for the base subject. Covers bases the caller does not own too: the
  // Command Center's base subject lists every base in the world, and the toolbar's Give
  // button is what gates on ownership, not this set.
  const selectedBaseIdsRef = useRef<Set<bigint>>(new Set());
  // Never populated: a comet has no automation and no level, so a selection of them
  // would have nothing to act on. Present so `Record<BodyKind, ...>` is total.
  const selectedCometIdsRef = useRef<Set<bigint>>(new Set());

  // When each selected body was first found missing from the local cache, for the staleness
  // sweep in the render loop. An entry lives only while its body is absent: it is cleared the
  // frame the row comes back, so a body evicted and re-streamed by a subscription swap never
  // accumulates towards SELECTION_PRUNE_GRACE_MS.
  const selectionMissingSinceRef = useRef<{
    planets: Map<bigint, number>;
    suns: Map<bigint, number>;
  }>({ planets: new Map(), suns: new Map() });

  const hasCenteredRef = useRef(false);

  // Convert screen coords (CSS pixels) to world coords
  const screenToWorld = useCallback(
    (sx: number, sy: number): [number, number] => {
      const cam = cameraRef.current;
      const lw = window.innerWidth;
      const lh = window.innerHeight;
      const wx = (sx - lw / 2) / cam.zoom + cam.x;
      const wy = (sy - lh / 2) / cam.zoom + cam.y;
      return [wx, wy];
    },
    []
  );

  // Convert world coords to screen coords (CSS pixels)
  const worldToScreen = useCallback(
    (wx: number, wy: number): [number, number] => {
      const cam = cameraRef.current;
      const lw = window.innerWidth;
      const lh = window.innerHeight;
      const sx = (wx - cam.x) * cam.zoom + lw / 2;
      const sy = (wy - cam.y) * cam.zoom + lh / 2;
      return [sx, sy];
    },
    []
  );

  // Find planet under cursor using spatial grid index
  const findPlanetAt = useCallback(
    (wx: number, wy: number) => {
      const slop = hitSlopRef.current;
      // Convert world coords to grid coords and check nearby cells
      const gx = wx / GRID_UNIT;
      const gy = wy / GRID_UNIT;
      const searchRadius = 2; // check nearby grid cells
      let closest: { id: bigint; dist: number } | null = null;
      const grid = planetIndexRef.current.byPos;
      for (let dx = -searchRadius; dx <= searchRadius; dx++) {
        for (let dy = -searchRadius; dy <= searchRadius; dy++) {
          const key = `${Math.round(gx) + dx},${Math.round(gy) + dy}`;
          const entry = grid.get(key);
          if (!entry) continue;
          const px = entry.x * GRID_UNIT;
          const py = entry.y * GRID_UNIT;
          const ddx = px - wx;
          const ddy = py - wy;
          const dist = Math.sqrt(ddx * ddx + ddy * ddy);
          if (dist <= PLANET_RADIUS + slop && (!closest || dist < closest.dist)) {
            closest = { id: entry.id, dist };
          }
        }
      }
      return closest?.id ?? null;
    },
    []
  );

  // Find planet in grid cell (for zoomed-out view hit testing)
  const findPlanetInGridCell = useCallback(
    (wx: number, wy: number): bigint | null => {
      const gx = Math.round(wx / GRID_UNIT);
      const gy = Math.round(wy / GRID_UNIT);
      const key = `${gx},${gy}`;
      const entry = planetIndexRef.current.byPos.get(key);
      return entry?.id ?? null;
    },
    []
  );

  // Find the black hole (by galaxy id) under the cursor.
  const findBlackHoleAt = useCallback(
    (wx: number, wy: number): bigint | null => {
      // Below the zoomed-out threshold a black hole is drawn as the same square as a
      // sun (see sunSquareSize) rather than at SUN_BODY_RADIUS_PX, so the hit radius
      // has to switch with it or the click area goes stale relative to what's on screen.
      const zoom = cameraRef.current.zoom;
      const r = (zoom < ZOOMED_OUT_GRID_THRESHOLD ? zoomedOutBodySize(zoom) / 2 : SUN_BODY_RADIUS_PX * 1.4)
        + hitSlopRef.current;
      return nearestWithin(
        conn.db.black_hole.iter(), wx, wy, r,
        (bh) => [bh.positionX * GRID_UNIT, bh.positionY * GRID_UNIT],
        (bh) => bh.galaxyId,
      );
    },
    [conn]
  );

  // Find sun under cursor
  const findSunAt = useCallback(
    (wx: number, wy: number): bigint | null => {
      // Below the zoomed-out threshold a sun is drawn as the sunSquareSize square, not
      // at SUN_BODY_RADIUS_PX, so the hit radius has to switch with it — otherwise a sun
      // that's clearly visible on the minimap falls outside its own click area.
      const zoom = cameraRef.current.zoom;
      const r = (zoom < ZOOMED_OUT_GRID_THRESHOLD ? zoomedOutBodySize(zoom) / 2 : SUN_BODY_RADIUS_PX)
        + hitSlopRef.current;
      return nearestWithin(
        conn.db.sun2.iter(), wx, wy, r,
        (sun) => [sun.positionX * GRID_UNIT, sun.positionY * GRID_UNIT],
        (sun) => sun.sunId,
      );
    },
    [conn]
  );

  // A base is drawn at the planet radius and sits on a cell nothing else can occupy, so it
  // needs no precedence rule of its own — it simply cannot collide with another body.
  const findBaseAt = useCallback(
    (wx: number, wy: number): bigint | null => {
      const zoom = cameraRef.current.zoom;
      // Zoomed out, the click area is the minimap marker, which is larger than a sun square.
      const r = (zoom < ZOOMED_OUT_GRID_THRESHOLD ? minimapBaseSize(zoomedOutBodySize(zoom), zoom) / 2 : PLANET_RADIUS)
        + hitSlopRef.current;
      return nearestWithin(
        conn.db.base.iter(), wx, wy, r,
        (b) => [b.positionX * GRID_UNIT, b.positionY * GRID_UNIT],
        (b) => b.baseId,
      );
    },
    [conn]
  );

  // A comet sits on a cell nothing else can occupy and is drawn at the planet radius, so
  // like a base it needs no precedence rule of its own.
  const findMeteoriteAt = useCallback(
    (wx: number, wy: number): bigint | null => {
      const zoom = cameraRef.current.zoom;
      const r = (zoom < ZOOMED_OUT_GRID_THRESHOLD ? zoomedOutBodySize(zoom) / 2 : PLANET_RADIUS)
        + hitSlopRef.current;
      return nearestWithin(
        conn.db.meteorite2.iter(), wx, wy, r,
        (m) => [m.positionX * GRID_UNIT, m.positionY * GRID_UNIT],
        (m) => m.meteoriteId,
      );
    },
    [conn]
  );

  // The body under a world point. `planetFirst` mirrors the drop handler for a planet
  // source, which tests the planet grid before anything else; every other path (clicks,
  // sun drags, the hover preview) tests black hole, then sun, then planet.
  const findBodyAt = useCallback(
    (wx: number, wy: number, planetFirst: boolean): { kind: BodyKind; id: bigint } | null => {
      if (planetFirst) {
        const p = findPlanetAt(wx, wy);
        if (p !== null) return { kind: "planet", id: p };
      }
      const bh = findBlackHoleAt(wx, wy);
      if (bh !== null) return { kind: "blackhole", id: bh };
      const s = findSunAt(wx, wy);
      if (s !== null) return { kind: "sun", id: s };
      const b = findBaseAt(wx, wy);
      if (b !== null) return { kind: "base", id: b };
      const m = findMeteoriteAt(wx, wy);
      if (m !== null) return { kind: "comet", id: m };
      if (planetFirst) return null;
      const p = findPlanetAt(wx, wy);
      return p !== null ? { kind: "planet", id: p } : null;
    },
    [findPlanetAt, findSunAt, findBlackHoleAt, findBaseAt, findMeteoriteAt],
  );

  // The target's grid position and galaxy, by kind. Planets, suns and black holes all
  // carry `galaxyId`, so the cross-galaxy check is a direct id comparison against each
  // source — no need to infer the galaxy from position.
  const resolveTarget = useCallback(
    (kind: BodyKind, targetId: bigint): { x: number; y: number; galaxyId: bigint } | null => {
      if (kind === "planet") {
        const t = conn.db.planet.planetId.find(targetId);
        return t ? { x: t.positionX, y: t.positionY, galaxyId: t.galaxyId } : null;
      }
      if (kind === "sun") {
        const t = conn.db.sun2.sun_id.find(targetId);
        return t ? { x: t.positionX, y: t.positionY, galaxyId: t.galaxyId } : null;
      }
      if (kind === "comet") {
        // Its own branch, and it must come before the black-hole fallthrough: comet ids and
        // galaxy ids are independent sequences. A comet does belong to a galaxy, so unlike a
        // base it carries a real `galaxyId` and pays that galaxy's toll.
        const t = conn.db.meteorite2.meteoriteId.find(targetId);
        return t ? { x: t.positionX, y: t.positionY, galaxyId: t.galaxyId } : null;
      }
      if (kind === "base") {
        const t = conn.db.base.baseId.find(targetId);
        if (!t) return null;
        // A base belongs to no galaxy, so the toll to reach it is that of the disk it is
        // native to, and NO_GALAXY (no toll) out in deep space or in a disk generated
        // around it. See `baseGalaxyId`.
        return {
          x: t.positionX,
          y: t.positionY,
          galaxyId: baseGalaxyId(conn.db.galaxy.iter(), t.positionX, t.positionY, Number(t.raisedAt.toMillis())),
        };
      }
      const t = conn.db.black_hole.galaxyId.find(targetId);
      return t ? { x: t.positionX, y: t.positionY, galaxyId: t.galaxyId } : null;
    },
    [conn],
  );

  // What each source can field against a given target, how far it has to travel and
  // whether it pays the cross-galaxy toll. Shared by the attack menu and the hover
  // preview, so the preview can never promise something the menu then contradicts.
  const collectAttackSources = useCallback(
    (
      sourceIds: Iterable<bigint>,
      descriptor: AttackDescriptor,
      target: { id: bigint; x: number; y: number; galaxyId: bigint },
      // The exit gate a base launch jumps through. The swarm departs from there.
      via?: { x: number; y: number; raisedAtMs: number },
    ) => {
      // Needed for BOTH source kinds. It used to be planet-only, because a sun launch took
      // no Velocity bonus and a sun needs no production estimate; now that a sun near a
      // friendly sun does take the bonus, `velocityMultiplier` reads these aggregates for a
      // sun source too, and a null here threw out of the mouseup handler — which is a sun
      // that silently cannot launch at anything. `getDerived` is cached and already called
      // once per frame by the render loop, so this costs nothing.
      const derived = getDerived();
      // Skip self-targeting only when source and target are the same kind (a body can't
      // attack itself); planet→sun / sun→black-hole use disjoint id spaces.
      const selfTargetable = descriptor.sourceKind === descriptor.targetKind;

      const full: Array<AttackSource & AttackSourceGeometry> = [];
      // Materialised once: the floor below needs the count, and an iterable may be single-use.
      const ids = Array.from(sourceIds);
      const now = serverNow();
      for (const id of ids) {
        if (selfTargetable && id === target.id) continue;
        let max: number;
        let sourceX: number;
        let sourceY: number;
        let velMult: number;
        let sourceGalaxyId: bigint;
        // The galaxy the border toll is priced from. The same as `sourceGalaxyId` except for
        // a base, which only counts as inside the galaxy it is native to (`baseGalaxyId`),
        // while its speed still follows the disk it physically stands in.
        let tollGalaxyId: bigint;
        // Carried for the Navigation gate, which asks about the launch point's owner and so
        // applies to a sun source as much as a planet one.
        let sourceOwnerId: Identity | null | undefined;
        // The Conversion level the spec rules take. A sun source has none: it launches
        // super-probes it already holds, so nothing converts on the way out.
        let conversion = 0;
        // Assault is the attacker's own, resolved per source alongside Conversion. A sun
        // source has none: the server's sun combat reads no probe tech.
        let assault = 0;
        // A base's owner's Bombard counts at a sun or a black hole.
        let bombard = 0;
        // A jump, through `via` or straight into the target gate.
        const gateJump = descriptor.gateJump === true;
        // Set below for a jumping base: the toll into the exit gate's galaxy, and what the
        // exit gate takes (less at an Anchor).
        let jumpTollPct: number | null = null;
        let jumpLoss = WARP_GATE_LOSS_PCT;
        if (descriptor.sourceKind === "base") {
          const source = conn.db.base.baseId.find(id);
          if (!source) continue;
          // The live count: the stored garrison is an anchor (see `baseSuperprobesNow`).
          max = baseSuperprobesNow(source, now);
          const depart = via ?? { x: source.positionX, y: source.positionY };
          sourceX = depart.x;
          sourceY = depart.y;
          sourceOwnerId = source.ownerId;
          velMult = velocityMultiplier(
            derived,
            { positionX: sourceX, positionY: sourceY, ownerId: sourceOwnerId },
            { target, fromBase: true },
          );
          const ownerHex = hexOfOrNull(source.ownerId);
          if (ownerHex && (descriptor.targetKind === "sun" || descriptor.targetKind === "blackhole")) {
            bombard = levelsOf(derived, ownerHex).bombard;
          }
          sourceGalaxyId = galaxyIdContaining(conn.db.galaxy.iter(), sourceX, sourceY);
          tollGalaxyId = baseGalaxyId(
            conn.db.galaxy.iter(), sourceX, sourceY, via ? via.raisedAtMs : Number(source.raisedAt.toMillis()),
          );
          // A jump crosses from the source gate's galaxy into the exit gate's and pays that
          // border like any launch from the source gate would. Mirror of `jump_toll`.
          const targetGate = gateJump ? conn.db.base.baseId.find(target.id) : undefined;
          const exit = via
            ?? (targetGate ? { x: target.x, y: target.y, raisedAtMs: Number(targetGate.raisedAt.toMillis()) } : null);
          if (exit) {
            jumpTollPct = jumpToll(derived, [...conn.db.galaxy.iter()], source, exit);
            const exitBase = derived.baseByPos.get(`${exit.x},${exit.y}`);
            if (exitBase) jumpLoss = jumpLossPct(baseEffectiveModules(derived, exitBase));
          }
        } else if (descriptor.sourceKind === "planet") {
          const source = planetIndexRef.current.byId.get(id)?.row;
          if (!source) continue;
          ({ conversionLevel: conversion } = launchInputs(derived, source));
          assault = attackerAssaultLevel(derived, source);
          const [srcInterval, srcRate] = effectiveStats(derived, source);
          max = computeProbes(
            probesOf(source),
            source.level,
            source.ownerId != null,
            Math.max(0, now - Number(source.lastUpdateTick.toMillis())),
            srcInterval,
            srcRate,
          );
          sourceX = source.positionX;
          sourceY = source.positionY;
          velMult = velocityMultiplier(derived, source, { target });
          sourceGalaxyId = source.galaxyId;
          tollGalaxyId = sourceGalaxyId;
          sourceOwnerId = source.ownerId;
        } else {
          const source = conn.db.sun2.sun_id.find(id);
          if (!source) continue;
          // The sun garrison is authoritative (fed only by combat); no materialization.
          max = probesOf(source);
          sourceX = source.positionX;
          sourceY = source.positionY;
          velMult = velocityMultiplier(derived, source, { target });
          sourceGalaxyId = source.galaxyId;
          tollGalaxyId = sourceGalaxyId;
          sourceOwnerId = source.ownerId;
        }
        const dx = target.x - sourceX;
        const dy = target.y - sourceY;
        const distGU = Math.sqrt(dx * dx + dy * dy);
        // The border toll is taken at launch and the conversion floors on arrival, so a
        // crossing source needs a bigger payload to land one unit, in proportion to the
        // target galaxy's toll. The spec folds both in, and it is the same call the
        // server's launch reducers gate on. A galaxy nobody has settled takes nothing at
        // any payload: Infinity leaves the source permanently out of range, which is the
        // state the rest of the dial already knows how to draw.
        // A jump straight into a gate lands at once: no flight, no border.
        const lossPct = gateJump ? 0 : launchToll(
          derived,
          { ownerId: sourceOwnerId },
          crossLossPctFor(conn.db.galaxy.iter(), tollGalaxyId, target.galaxyId),
        );
        // An arrival at a base is priced at the bare SUPERPROBE_COST however much Conversion
        // the sender has bought. `descriptor.key` is deliberately `planet->sun` for a base
        // send (the arithmetic is the same one), so the discount has to be suppressed here
        // rather than by the key.
        const convLevel = descriptor.targetKind === "base" ? BASE_CONVERSION_LEVEL : conversion;
        const directFloor = payloadFloor(descriptor.key, convLevel, lossPct) ?? Infinity;
        const floor = jumpTollPct != null ? jumpedFloor(directFloor, jumpTollPct, jumpLoss) : directFloor;
        // Staging/Shield and Bunker/Breach act on a planet fight only.
        const fields = descriptor.targetKind === "planet" && sourceOwnerId
          ? combatFields(
            derived,
            { x: sourceX, y: sourceY },
            target,
            hexOf(sourceOwnerId),
            derived.planetById.get(target.id)?.ownerHex ?? null,
          )
          : NO_FIELDS;
        const { cx, cy } = galaxyCenterFor(conn.db.galaxy.iter(), sourceX, sourceY);
        // Out in the void there is no centre to measure from, and the server flies the
        // swarm at rim speed, the fastest there is.
        const baseTravelMs = gateJump
          ? 0
          : descriptor.sourceKind === "base" && sourceGalaxyId === NO_GALAXY
            ? (distGU * PRODUCTION_INTERVAL_MS) / SWARM_SPEED_RIM
            : computeTravelTimeMs(distGU, sourceX, sourceY, cx, cy);
        full.push({
          id, max, distGU, velMult, sourceX, sourceY, cx, cy,
          // Carried rather than re-derived downstream: the travel-time label and the
          // capture requirement both need it, and the requirement needs it because the
          // defender keeps producing while the swarm is in the air.
          travelMs: baseTravelMs / velMult,
          jumpTollPct,
          jumpLoss,
          unitCost: unitCostFor(descriptor.key, convLevel),
          floor,
          outOfRange: max < floor,
          lossPct,
          assault,
          fields,
          bombard,
        });
      }
      return full;
    },
    [conn, getDerived],
  );

  // What the exact send against a target would cost, for the dial's detent and for the
  // held-C drag modifier. Either the send that takes the target, or — on a planet of your
  // own or an ally's — the one that buys it its next level.
  //
  // Three outcomes rather than a nullable one, because the modifier has to tell the two
  // failures apart: a target with no exact send at all is not the player's mistake and the
  // dial should just open, while a requirement they cannot afford is worth quoting.
  //
  // Single source only, and for capture that is a correctness limit rather than a
  // simplification. Several swarms land as separate battles, and Toughness hands the
  // defender part of its losses back on every hold (server `resolve_planet_combat`), so a
  // summed arriving count can clear the garrison on paper and still lose the planet: 1000
  // probes with Toughness 100 hold against two swarms of 600, recovering to 700 in between.
  // One landing has no such gap between the arithmetic and the outcome. A level-up has no
  // combat and would sum honestly, but it keeps the same shape so C behaves the same way
  // everywhere.
  const exactSendQuote = useCallback(
    (
      descriptor: AttackDescriptor,
      targetId: bigint,
      sources: AttackSource[],
    ): ExactSendQuote => {
      // A black hole accumulates megaprobes and never changes hands, so there is nothing
      // to mark.
      if (descriptor.targetKind === "blackhole") return { kind: "none" };
      if (sources.length !== 1) return { kind: "none" };
      const [s] = sources;

      const derived = getDerived();

      // The requirement stands whether or not this source can meet it, so it is computed
      // before affordability and reported either way. Shared by both reasons: from here on
      // the border toll and the tier conversion are the only things between an arriving
      // count and a payload, and `payloadToDeliver` inverts both.
      const priced = (arriving: number, reason: ExactSendReason) => priceExact(s, arriving, reason);

      if (descriptor.targetKind === "sun") {
        const sun = conn.db.sun2.sun_id.find(targetId);
        if (!sun) return { kind: "none" };
        // Reinforcement, not capture — and a sun has no level to fund either, so unlike a
        // friendly planet there is nothing exact to offer here.
        const ownerHex = hexOfOrNull(sun.ownerId);
        if (ownerHex && derived.myGroup.has(ownerHex)) return { kind: "none" };
        // A sun garrison is fed only by combat, so it does not grow while the swarm flies.
        // Sun combat reads no probe tech on either side; a swarm from one of the attacker's
        // bases counts its owner's Bombard (`resolve_bombard_combat`).
        return priced(arrivingToCaptureBombard(probesOf(sun), s.bombard), "capture");
      }

      if (descriptor.targetKind === "comet") {
        // A comet has no level to fund, produces nothing, and takes no defensive tech of its
        // own, so the only exact send is the one that takes it and its garrison is whatever
        // the last fight left. Before the planet lookup, for the id-space reason above.
        const comet = derived.meteoriteById.get(targetId);
        if (!comet) return { kind: "none" };
        const ownerHex = hexOfOrNull(comet.ownerId);
        if (ownerHex && derived.myGroup.has(ownerHex)) return { kind: "none" };
        const defence = ownerHex
          ? defenderDefenceLevel(derived, comet)
          : 0;
        return priced(arrivingToCaptureAt("comet", probesOf(comet), defence, s.assault), "capture");
      }
      if (descriptor.targetKind === "base") {
        // Its own branch, and it has to come before the planet lookup: base ids and planet
        // ids are independent sequences, so a base would otherwise be quoted against an
        // unrelated planet. A base has no level to fund and no tech to defend it, so the
        // only exact send is the one that takes it, and its garrison drains rather than
        // growing while the swarm flies.
        const base = derived.baseById.get(targetId);
        if (!base) return { kind: "none" };
        const ownerHex = hexOfOrNull(base.ownerId);
        if (ownerHex && derived.myGroup.has(ownerHex)) return { kind: "none" };
        const atArrival = baseSuperprobesNow(base, serverNow() + s.travelMs);
        // No probe tech applies at a base, but its own defence line (the steps its owner has
        // open) and its owner's Ramparts do: mirror of `resolve_base_combat`.
        return priced(
          arrivingToCaptureBase(
            atArrival,
            baseDefencePct(baseEffectiveModules(derived, base)),
            ownerHex ? levelsOf(derived, ownerHex).ramparts : 0,
          ),
          "capture",
        );
      }

      const planet = conn.db.planet.planetId.find(targetId);
      if (!planet) return { kind: "none" };
      const ownerHex = hexOfOrNull(planet.ownerId);
      const elapsed =
        Math.max(0, serverNow() - Number(planet.lastUpdateTick.toMillis())) + s.travelMs;

      if (ownerHex && derived.myGroup.has(ownerHex)) {
        // A friendly planet cannot be taken, but it can be levelled up: send exactly what
        // it still needs for its next level and the upgrade lands with the swarm. The
        // arrival path adds the payload and then calls `reschedule_planet_automation`,
        // whose greedy climb spends it — so with automation running this buys exactly one
        // level and leaves nothing over.
        const costAtLevel = upgradeCostLadder(derived, planet);
        // `productionPerTick` and not `effectiveStats`' rate: that rate is pinned to the
        // level the row holds now, and would keep producing at it after a level-up. Only
        // the interval comes from `effectiveStats`, which is right because Construction
        // does not move with the level.
        //
        // `upgrade_automation` is subscribed for our own planets only, so an ally's climb
        // is invisible and this projects production alone. Benign either way: the probes
        // join the garrison, so the worst case is the level firing off the ally's own
        // schedule a minute later instead of on arrival.
        const [interval] = effectiveStats(derived, planet);
        const at = projectPlanetGrowth({
          level: planet.level,
          probes: probesOf(planet),
          elapsedMs: elapsed,
          intervalMs: interval,
          rateAtLevel: productionPerTick,
          costAtLevel,
          autoUpgrade: conn.db.upgrade_automation.planetId.find(targetId) != null,
        });
        // Null at max level, and null when it already covers the level: nothing to send,
        // and the dial is the right thing to open for a plain reinforce.
        const need = arrivingToFundNextLevel(at.level, at.probes, costAtLevel);
        if (need == null) return { kind: "none" };
        return priced(need, "levelUp");
      }

      // The server brings the garrison up to date with production before resolving, so
      // the number to beat is the one at ARRIVAL. Projecting only to now would leave the
      // mark short on any journey longer than a production interval.
      const [interval, rate] = effectiveStats(derived, planet);
      const garrison = computeProbes(probesOf(planet), planet.level, planet.ownerId != null, elapsed, interval, rate);
      // Both sides' tech enters here: the target's Defense raises the bar and this source's
      // Assault lowers it, each under the field effects around the fight.
      return priced(
        arrivingToCaptureAt("planet", garrison, defenderDefenceLevel(derived, planet), s.assault, s.fields),
        "capture",
      );
    },
    [conn, getDerived],
  );

  // The defend send against one of your own planets: exactly what keeps it through every
  // hostile swarm already in the air at it, landing from this source. Held G and the dial's
  // G key both read it.
  //
  // Planets of your own only. The swarms inbound at your planets are always subscribed; an
  // ally's are only loaded while they are on screen, and a quote that missed one would be a
  // promise the arrival breaks. Single source, as for the exact send.
  const defendSendQuote = useCallback(
    (
      descriptor: AttackDescriptor,
      targetId: bigint,
      sources: AttackSource[],
    ): DefendSendQuote => {
      if (descriptor.targetKind !== "planet" || sources.length !== 1) return { kind: "none" };
      const [s] = sources;
      const planet = conn.db.planet.planetId.find(targetId);
      if (!planet || hexOfOrNull(planet.ownerId) !== myIdentity) return { kind: "none" };
      const derived = getDerived();

      const swarms: InboundSwarm[] = [];
      // By index: this runs every frame while G is held over the planet.
      for (const sw of conn.db.swarm.target_planet_id.filter(targetId)) {
        if (sw.targetSunId !== 0n || sw.targetBaseId !== 0n || sw.targetMeteoriteId !== 0n) continue;
        const arrivalMs = Number(sw.arrivalTime.toMillis());
        const ownerHex = hexOf(sw.ownerId);
        const hostile = !derived.myGroup.has(ownerHex);
        // A pact turns the swarm away at the border of the planet instead of fighting.
        if (hostile && napBlocks(conn, ownerHex, myIdentity, arrivalMs)) continue;
        // Tech and bases are both subscribed map-wide, so the sender's Assault and the field
        // effects at its launch point are the server's own inputs, read the same way.
        swarms.push({
          arrivalMs,
          arriving: probesOf(sw),
          hostile,
          assaultLevel: hostile ? levelsOf(derived, ownerHex).assault : 0,
          fields: hostile
            ? combatFields(derived, { x: sw.sourceX, y: sw.sourceY }, { x: planet.positionX, y: planet.positionY }, ownerHex, myIdentity)
            : NO_FIELDS,
        });
      }
      if (!swarms.some((sw) => sw.hostile)) return { kind: "none" };

      const [interval, rate] = effectiveStats(derived, planet);
      const defenseLevel = defenderDefenceLevel(derived, planet);
      const toughnessLevel = levelsOf(derived, myIdentity).toughness;
      const q = defendQuote(
        {
          probes: probesOf(planet),
          lastTickMs: Number(planet.lastUpdateTick.toMillis()),
          intervalMs: interval,
          rate,
          defenseLevel,
          toughnessLevel,
        },
        swarms,
        // The launch reaches the server a moment after the key, and its arrival time is set
        // there, so the landing is quoted over a window rather than at one instant.
        serverNow() + s.travelMs,
        serverNow() + s.travelMs + DEFEND_LANDING_MARGIN_MS,
      );
      if (q.kind === "none") return q;
      // Ahead of the holds check: that check counts the garrison growing until the attack
      // lands, but Auto upgrade spends it on levels and a relay sends it away, so neither a
      // "holds" nor an amount to send can be promised while either runs.
      if (conn.db.upgrade_automation.planetId.find(targetId) != null) return { kind: "refused", why: "automated" };
      if (conn.db.attack_automation.sourcePlanetId.find(targetId) != null) return { kind: "refused", why: "relay" };
      if (q.kind === "holds" || q.kind === "tooLate") return { kind: "refused", why: q.kind };
      const priced = priceExact(s, q.arriving, "defend");
      return priced.kind === "send" ? { ...priced, close: q.close } : priced;
    },
    [conn, myIdentity, getDerived],
  );

  // The Conversion level `launchSpec` takes for a planet source. A sun source never has
  // one: it launches super-probes it already holds, so nothing converts on the way out.
  const planetSpecInputs = useCallback(
    (planet: Parameters<typeof launchInputs>[1]): [number] => [launchInputs(getDerived(), planet).conversionLevel],
    [getDerived],
  );


  // Whether a non-aggression pact puts the target off limits. The quick sends check it and
  // fall through to `openAttackMenu`, which says why.
  const pactForbids = useCallback(
    (kind: BodyKind, id: bigint) => napBlocks(conn, myIdentity, bodyOwnerHex(conn, kind, id), serverNow()),
    [conn, myIdentity],
  );

  // Open the unified attack/reinforce radial menu for one or more sources → a target,
  // driven by an attack descriptor (source/target kind, conversion floor, reducers).
  // Shared by drag-to-launch (single source) and click-to-attack with a multi-selection.
  // Opens even when every source is below the conversion floor so the Auto button stays
  // reachable; the percentage send is then disabled (see AttackRadialMenu `sendDisabled`).
  //
  // Reports whether a dial actually went up. A legal pairing is not enough: the only source
  // may be the target itself, which `collectAttackSources` drops. The click handlers need to
  // tell the two apart, or a click that opens nothing also swallows the body's own menu.
  const openAttackMenu = useCallback(
    (
      sourceIds: bigint[],
      descriptor: AttackDescriptor,
      targetId: bigint,
      // Picked in the jump selector; `undefined` lets the default (nearest gate) decide.
      viaChoice?: bigint | null,
    ): boolean => {
      const target = resolveTarget(descriptor.targetKind, targetId);
      if (!target) return false;
      if (pactForbids(descriptor.targetKind, targetId)) {
        showToast(t("nap.sendRefused"), "error");
        return true;
      }
      const { x: tx, y: ty } = target;
      // A single Warp Gate source aimed at a sun or a black hole offers the jump.
      let jump: { sourceId: bigint; gates: FriendlyGate[]; via: bigint | null } | undefined;
      let viaPos: { x: number; y: number; raisedAtMs: number } | undefined;
      if (descriptor.sourceKind === "base" && descriptor.targetKind !== "base" && sourceIds.length === 1) {
        const src = conn.db.base.baseId.find(sourceIds[0]);
        if (src && isWarpGate(baseEffectiveModules(getDerived(), src))) {
          // A gate in a galaxy whose border is closed takes nothing in, so it is not offered.
          const galaxies = [...conn.db.galaxy.iter()];
          const gates = friendlyGates(conn.db.base.iter(), getDerived().myGroup, serverNow(), getDerived())
            .filter((g) => g.id !== src.baseId && jumpToll(getDerived(), galaxies, src, g) < UNREACHABLE_LOSS_PCT);
          const via = viaChoice !== undefined
            ? viaChoice
            : defaultJumpGate({ id: src.baseId, x: src.positionX, y: src.positionY }, target, gates);
          jump = { sourceId: src.baseId, gates, via };
          const exit = gates.find((g) => g.id === via);
          if (exit) viaPos = { x: exit.x, y: exit.y, raisedAtMs: exit.raisedAtMs };
          else jump.via = null;
        }
      }
      const full = collectAttackSources(sourceIds, descriptor, { id: targetId, ...target }, viaPos);
      if (full.length === 0) return false;
      // Preview and send only count sources that can actually field one conversion unit.
      const aggMax = full.reduce((s, x) => s + (x.outOfRange ? 0 : x.max), 0);
      const [tsx, tsy] = worldToScreen(tx * GRID_UNIT, ty * GRID_UNIT);
      // Carried whole, geometry included. It used to be copied field by field to drop the
      // four world coordinates, which cost a list that had to be extended by hand every time
      // a source gained an input — and world coordinates cannot go stale in state the way
      // screen ones would.
      setAttackSlider({
        descriptor,
        sources: full,
        targetId,
        aggMax,
        timeLabel: travelTimeRangeLabel(full),
        screenX: tsx,
        screenY: tsy,
        // The dial only draws a mark it can actually commit, so only a `send` reaches it.
        exact: exactSent(exactSendQuote(descriptor, targetId, full)),
        ...(() => {
          const q = defendSendQuote(descriptor, targetId, full);
          return { defend: defendSent(q), defendNote: defendNoteFor(t, q) };
        })(),
        jump,
      });
      return true;
    },
    [conn, t, pactForbids, getDerived, worldToScreen, resolveTarget, collectAttackSources, exactSendQuote, defendSendQuote],
  );

  /**
   * What a base dropped on another base does: a Warp Gate jump when every source and the
   * target are gates their owners have open, otherwise a relay to a friendly base. An
   * unfriendly target keeps the gate descriptor, whose send the server refuses by name.
   */
  const baseToBaseDescriptor = useCallback(
    (sourceIds: bigint[], targetBaseId: bigint): AttackDescriptor => {
      const derived = getDerived();
      const gate = (id: bigint) => {
        const b = conn.db.base.baseId.find(id);
        return !!b && isWarpGate(baseEffectiveModules(derived, b));
      };
      if (gate(targetBaseId) && sourceIds.every(gate)) return ATTACK.baseGate;
      const ownerHex = hexOfOrNull(conn.db.base.baseId.find(targetBaseId)?.ownerId);
      return ownerHex !== null && derived.myGroup.has(ownerHex) ? ATTACK.baseRelay : ATTACK.baseGate;
    },
    [conn, getDerived],
  );

  /**
   * If `sourceIds` (one selection set) is non-empty and can reach `targetKind`, send it at
   * `targetId` and report whether a dial actually opened. `groupTargetAllowed`/
   * `attackDescriptorFor` are the same rules the drag preview draws from, so a pairing that
   * isn't previewed can't fire here either. False when the set is empty, the pairing has no
   * attack, or the only source turns out to be the target itself (`openAttackMenu` finds no
   * source left to send) — every one of those has to fall through to the caller's
   * single-body behaviour, not just the first two.
   */
  const trySendGroup = useCallback(
    (sourceKind: SourceKind, sourceIds: Set<bigint>, targetKind: BodyKind, targetId: bigint): boolean => {
      if (sourceIds.size === 0) return false;
      if (!groupTargetAllowed(sourceKind, { kind: targetKind })) return false;
      const descriptor = sourceKind === "base" && targetKind === "base"
        ? baseToBaseDescriptor([...sourceIds], targetId)
        : attackDescriptorFor(sourceKind, targetKind);
      if (!descriptor) return false;
      return openAttackMenu([...sourceIds], descriptor, targetId);
    },
    [openAttackMenu, baseToBaseDescriptor],
  );

  /**
   * Send the live multi-selection at a clicked body that is not itself part of it (a
   * non-owned sun/planet, or a black hole). The three selection sets are mutually
   * exclusive, so trying sun before planet costs nothing when both are checked; the target
   * kind rules out the wrong one anyway (a sun selection never reaches a planet).
   */
  /** Whether a planet or sun selection holds anything besides `id`, i.e. whether sending it
   *  at `id` would send something. Planet and sun ids are separate spaces, so a planet
   *  selection is only excluded by a planet id and a sun one by a sun id; checking both
   *  sets for the same number can only under-report, never offer a send that sends nothing. */
  const selectionBesides = (id: bigint): boolean => {
    const planets = selectedPlanetIdsRef.current;
    const suns = selectedSunIdsRef.current;
    return planets.size - (planets.has(id) ? 1 : 0) > 0 || suns.size - (suns.has(id) ? 1 : 0) > 0;
  };

  const sendSelectionAt = useCallback(
    (targetKind: BodyKind, targetId: bigint): boolean => {
      const sent =
        trySendGroup("sun", selectedSunIdsRef.current, targetKind, targetId) ||
        trySendGroup("planet", selectedPlanetIdsRef.current, targetKind, targetId) ||
        trySendGroup("base", selectedBaseIdsRef.current, targetKind, targetId);
      // A tap-to-send is used up by the send it started.
      if (sent) setSendFrom(null);
      return sent;
    },
    [trySendGroup, setSendFrom],
  );

  /**
   * The exact-send quote for one dragged source at a target, resolved exactly the way the
   * dial resolves it — so the drag readout, the flash and the launch all quote one number.
   */
  const dragExactQuote = useCallback(
    (sourceId: bigint, descriptor: AttackDescriptor, targetId: bigint, defend = false): DefendSendQuote => {
      const target = resolveTarget(descriptor.targetKind, targetId);
      if (!target) return { kind: "none" };
      const sources = collectAttackSources([sourceId], descriptor, { id: targetId, ...target });
      if (sources.length === 0) return { kind: "none" };
      return defend ? defendSendQuote(descriptor, targetId, sources) : exactSendQuote(descriptor, targetId, sources);
    },
    [resolveTarget, collectAttackSources, exactSendQuote, defendSendQuote],
  );

  /**
   * A drop made with C held: launch the exact send, or say what it would have taken.
   * Returns true when the drop is fully handled and false to fall through to the ordinary
   * path, which is what a target with no exact send wants — reinforcing a friendly sun, or
   * a planet that already covers its next level, should still open the dial.
   *
   * Shared by all four pairings so the modifier cannot drift between them, and it goes
   * through `descriptor.launch` rather than naming a reducer, unlike the percentage
   * quick-sends beside it.
   */
  const trySendExact = useCallback(
    (
      sourceId: bigint,
      descriptor: AttackDescriptor,
      targetId: bigint,
      wx: number,
      wy: number,
      // Held G rather than C: the send that holds the planet instead of the one that takes
      // or levels it.
      defend = false,
    ): boolean => {
      if (pactForbids(descriptor.targetKind, targetId)) return false;
      const q = dragExactQuote(sourceId, descriptor, targetId, defend);
      if (q.kind === "refused") {
        showFlash(defendRefusalLine(t, q.why), wx, wy);
        return true;
      }
      if (q.kind === "send") {
        descriptor.launch(conn, { sourceId, targetId, count: q.probes });
        if (isClose(q)) showFlash(t("flash.defendClose"), wx, wy);
        return true;
      }
      if (q.kind === "tooExpensive") {
        // Quote the requirement rather than launching something that falls short of it. The
        // percentage quick-sends flash and stop the same way when they round below a floor.
        showFlash(exactShortLine(t, q.reason, q.arriving, descriptor.targetKind), wx, wy);
        return true;
      }
      return false;
    },
    [conn, pactForbids, dragExactQuote, showFlash, t],
  );

  /**
   * What a held-digit drop would actually debit from one dragged source, resolved through
   * the same `collectAttackSources` the dial uses. The drag readout quotes this rather than
   * the raw percentage: the launch below trims to what converts, and a readout of the
   * untrimmed figure names probes the player is not going to spend.
   *
   * `undefined` when the source is gone or cannot field one arriving unit, where the drop
   * falls through to the dial and the readout has nothing to promise anyway.
   */
  const dragPercentSend = useCallback(
    (
      sourceId: bigint,
      descriptor: AttackDescriptor,
      targetId: bigint,
      percent: number,
    ): number | undefined => {
      const target = resolveTarget(descriptor.targetKind, targetId);
      if (!target) return undefined;
      const [s] = collectAttackSources([sourceId], descriptor, { id: targetId, ...target });
      if (!s || s.outOfRange) return undefined;
      return trimmedSend(s, percent);
    },
    [resolveTarget, collectAttackSources],
  );

  // Keep the exact-send mark honest while the dial sits open. Both requirements move as the
  // target produces — a defender's garrison and a friendly planet's alike — so a mark frozen
  // at open time falls short by `rate` probes for every interval the player deliberates, and
  // this detent's whole promise is that releasing on it does the thing. A second is far finer
  // than production moves; `RadialSlider` freezes the detents it is dragging anyway, so a
  // refresh mid-drag never moves the handle out from under the pointer.
  const attackSliderOpen = attackSlider !== null;
  useEffect(() => {
    if (!attackSliderOpen) return;
    const id = setInterval(() => {
      setAttackSlider((prev) => {
        if (!prev) return prev;
        const next = exactSent(exactSendQuote(prev.descriptor, prev.targetId, prev.sources));
        // The defend requirement moves too: with the garrison, and with every swarm that
        // launches at the planet or lands on it while the dial is open.
        const dq = defendSendQuote(prev.descriptor, prev.targetId, prev.sources);
        const defend = defendSent(dq);
        const defendNote = defendNoteFor(t, dq);
        // Same mark: return the previous object so nothing re-renders. The reason is part of
        // "same" — a target can change hands while the dial sits open, which flips capture
        // to level-up without necessarily moving the count.
        if (
          next?.probes === prev.exact?.probes && next?.reason === prev.exact?.reason
          && defend?.probes === prev.defend?.probes && defendNote === prev.defendNote
        ) return prev;
        return { ...prev, exact: next, defend, defendNote };
      });
    }, 1000);
    return () => clearInterval(id);
    // Keyed on whether the dial is open, not on its contents: the interval reads the
    // latest state through the updater, so it never needs rebuilding as `exact` changes.
  }, [attackSliderOpen, exactSendQuote, defendSendQuote, t]);

  // Push the current selection sizes into state so the header re-renders. Safe to
  // read the refs here — this only runs from event handlers, never during render.
  // Keep every attack source subscribed even after the camera pans/zooms away
  // from it, so an attack can be launched from an off-screen source. Sources are
  // the multi-selection plus any in-progress drag-launch source. Call whenever
  // either changes; updatePinnedSubscriptions early-outs on an unchanged id set.
  const refreshPins = useCallback(() => {
    // "Is there anything to keep", not "which bodies": the pin is owner-scoped, so one
    // selected planet and nine hundred cost the same two queries. Everything selectable
    // here is the player's own, which is what makes that scoping sound.
    //
    // Black holes and bases are deliberately absent: `black_hole` and `base` are already
    // whole-table subscriptions (db.ts), so pinning either would open an owner-scoped
    // query for nothing. A base selection can also hold bodies the caller does not own,
    // which this scoping assumes never happens.
    // Armed from the first call, not from the first selection: the HUD's resource bar sums
    // every planet the player owns, so they have to be in the cache from the first frame.
    // The subscription is latched once armed either way (db.ts `ownBodiesArmed`), so this
    // only moves the moment it happens to the start of the session.
    const active = true;
    // The suns and bases the alliance holds, not just the player's: every tech bonus is
    // granted by any sun or base the clan holds within its radius (`friendlyInfluenceForOwner`),
    // and those bodies are separate rows from the bodies they boost. Without them the quoted
    // travel time, conversion cost and arrival count silently drop to the unboosted figures
    // whenever the camera leaves the granting body behind.
    const alliance = [...getAllianceHexes(conn, myIdentity)];
    // The dial's target keeps a position box instead: it can belong to anybody, and its
    // defended garrison is quoted from the suns friendly to ITS owner, whom no owner-scoped
    // query of ours would name. A black hole is skipped, carrying neither garrison nor bonus.
    const target = targetPinRef.current;
    let targetArea: { x: number; y: number } | null = null;
    if (target && target.kind !== "blackhole") {
      const derived = getDerived();
      // A base is looked up in its own index. Falling through to `sunById` would pin the
      // subscription around whichever sun shares the number, since the two id sequences are
      // independent. It grants and takes no bonus, so only its position matters here.
      const comet = target.kind === "comet" ? derived.meteoriteById.get(target.id) : undefined;
      const base = target.kind === "base" ? derived.baseById.get(target.id) : undefined;
      const body = comet
        ? { x: comet.positionX, y: comet.positionY }
        : base
        ? { x: base.positionX, y: base.positionY }
        : target.kind === "planet"
          ? derived.planetById.get(target.id)
          : derived.sunById.get(target.id);
      if (body) targetArea = { x: body.x, y: body.y };
    }
    updatePinnedSubscriptions(active, alliance, targetArea);
  }, [conn, myIdentity, getDerived]);

  // Follow the dial's target into the pin set for as long as it is open. Keyed on the
  // target itself rather than on the slider object, which the capture interval above
  // replaces every second.
  const sliderTargetId = attackSlider?.targetId;
  const sliderTargetKind = attackSlider?.descriptor.targetKind;
  useEffect(() => {
    targetPinRef.current =
      sliderTargetId != null && sliderTargetKind != null
        ? { kind: sliderTargetKind, id: sliderTargetId }
        : null;
    refreshPins();
  }, [sliderTargetId, sliderTargetKind, refreshPins]);

  const syncSelCounts = useCallback(() => {
    setSelection({
      planets: [...selectedPlanetIdsRef.current],
      suns: [...selectedSunIdsRef.current],
      blackHoles: [...selectedBlackHoleIdsRef.current],
      bases: [...selectedBaseIdsRef.current],
    });
    refreshPins();
  }, [refreshPins]);

  // Drop the whole multi-selection: click on empty space, Escape, the toolbar's X, a box
  // drawn around nothing, and starting a single-source drag-launch all land here. The
  // popups are closed too since any of these can happen with one open, and closing one
  // that's already shut is a no-op.
  const clearSelection = useCallback(() => {
    setSendFrom(null);
    selectedPlanetIdsRef.current.clear();
    selectedSunIdsRef.current.clear();
    selectedBlackHoleIdsRef.current.clear();
    selectedBaseIdsRef.current.clear();
    setPlanetPopup(null);
    setSunPopup(null);
    setBasePopup(null);
    syncSelCounts();
  }, [syncSelCounts, setSendFrom]);

  // Toggle membership of an own body in the multi-selection via the explicit Select
  // button. Selecting one clears the other three kinds (the four selectable sets are
  // mutually exclusive) and closes that kind's popup. forceUpdate so the header and any
  // open menu re-render.
  //
  // A comet is not selectable: it carries no automation, no level and cannot launch, so
  // there is nothing a multi-selection of them could do. It still needs an entry, because
  // `BodyKind` covers it — an empty set that never gains a member.
  const toggleSelection = useCallback((kind: BodyKind, id: bigint) => {
    const refs: Record<BodyKind, React.RefObject<Set<bigint>>> = {
      planet: selectedPlanetIdsRef,
      sun: selectedSunIdsRef,
      blackhole: selectedBlackHoleIdsRef,
      base: selectedBaseIdsRef,
      comet: selectedCometIdsRef,
    };
    const s = refs[kind].current;
    if (s.has(id)) {
      s.delete(id);
    } else {
      s.add(id);
      for (const other of ["planet", "sun", "blackhole", "base"] as const) {
        if (other !== kind) refs[other].current.clear();
      }
    }
    if (kind === "planet") setPlanetPopup(null);
    else if (kind === "sun") setSunPopup(null);
    else if (kind === "base") setBasePopup(null);
    else setBlackHolePopup(null);
    syncSelCounts();
  }, [syncSelCounts]);

  const handlePlanetSelectToggle = useCallback(
    (planetId: bigint) => toggleSelection("planet", planetId), [toggleSelection]);
  const handleSunSelectToggle = useCallback(
    (sunId: bigint) => toggleSelection("sun", sunId), [toggleSelection]);
  const handleBlackHoleSelectToggle = useCallback(
    (galaxyId: bigint) => toggleSelection("blackhole", galaxyId), [toggleSelection]);
  const handleBaseSelectToggle = useCallback(
    (baseId: bigint) => toggleSelection("base", baseId), [toggleSelection]);

  // Center camera on home (only on first load)
  useEffect(() => {
    if (hasCenteredRef.current) return;
    for (const player of conn.db.player.iter()) {
      if (hexOf(player.identity) === myIdentity) {
        cameraRef.current.x = player.homeX * GRID_UNIT;
        cameraRef.current.y = player.homeY * GRID_UNIT;
        hasCenteredRef.current = true;
        break;
      }
    }
  }, [conn, myIdentity]);

  // Keep player info map and myPlayer ref in sync with DB, one row at a time.
  //
  // Every client subscribes to the whole `player` table, so this fires for row events
  // from the entire world, not just the ones on screen. Rebuilding the map from scratch
  // per event made the work quadratic in player count: N events cost O(N) each, and a
  // `hueToColor` string per row per event. The planet, swarm and sun-swarm indices below
  // are all incremental for the same reason; this one was the exception.
  useEffect(() => {
    type PlayerRow = { identity: Identity; color: number; username: string; animation: number; particleEffect: number };
    const infoOf = (p: PlayerRow) => ({
      color: hueToColor(p.color, colourMode),
      username: p.username,
      animation: p.animation,
      particleEffect: p.particleEffect,
    });

    // One full pass to seed. The subscription has usually applied by now; anything that
    // has not arrived yet comes through as an insert.
    const map = new Map<string, { color: string; username: string; animation: number; particleEffect: number }>();
    let foundMyPlayer: object | null = null;
    for (const p of conn.db.player.iter()) {
      const hex = hexOf(p.identity);
      map.set(hex, infoOf(p));
      if (hex === myIdentity) foundMyPlayer = {};
    }
    playerColorsRef.current = map;
    myPlayerRef.current = foundMyPlayer;

    // The map is mutated in place rather than replaced. It is read through a ref by the
    // render loop, never by React, so identity does not matter and the copy would be pure
    // cost.
    const onUpsert = (ctx: unknown, p: PlayerRow) => {
      sampleFromEvent(ctx);
      const hex = hexOf(p.identity);
      playerColorsRef.current.set(hex, infoOf(p));
      if (hex === myIdentity) myPlayerRef.current ??= {};
    };
    const onUpdate = (ctx: unknown, _old: PlayerRow, p: PlayerRow) => onUpsert(ctx, p);
    const onDelete = (ctx: unknown, p: PlayerRow) => {
      sampleFromEvent(ctx);
      const hex = hexOf(p.identity);
      playerColorsRef.current.delete(hex);
      if (hex === myIdentity) myPlayerRef.current = null;
    };
    conn.db.player.onInsert(onUpsert);
    conn.db.player.onUpdate(onUpdate);
    conn.db.player.onDelete(onDelete);
    return () => {
      conn.db.player.removeOnInsert(onUpsert);
      conn.db.player.removeOnUpdate(onUpdate);
      conn.db.player.removeOnDelete(onDelete);
    };
  }, [conn, myIdentity, colourMode]);

  // Maintain the planet index incrementally. The body half of `getDerived` reads its
  // `byId` live, so these callbacks are all a planet change costs; nothing is rebuilt.
  useEffect(() => {
    const index = PlanetIndex.of(conn.db.planet.iter());
    planetIndexRef.current = index;
    idlePlanetsRef.current = new IdlePlanetIndex();
    for (const id of index.byId.keys()) refreshIdlePlanet(id);
    // Swapping in a new index invalidates the body half holding the old one's map.
    bodyDataDirtyRef.current = true;

    const onInsert = (ctx: unknown, p: Planet) => {
      sampleFromEvent(ctx);
      index.applyInsert(p);
      refreshIdlePlanet(p.planetId);
    };
    const onUpdate = (ctx: unknown, old: Planet, p: Planet) => {
      sampleFromEvent(ctx);
      index.applyUpdate(old, p);
      if (old.planetId !== p.planetId) idlePlanetsRef.current.delete(old.planetId);
      refreshIdlePlanet(p.planetId);
    };
    const onDelete = (ctx: unknown, p: Planet) => {
      sampleFromEvent(ctx);
      index.applyDelete(p);
      idlePlanetsRef.current.delete(p.planetId);
    };
    conn.db.planet.onInsert(onInsert);
    conn.db.planet.onUpdate(onUpdate);
    conn.db.planet.onDelete(onDelete);
    return () => {
      conn.db.planet.removeOnInsert(onInsert);
      conn.db.planet.removeOnUpdate(onUpdate);
      conn.db.planet.removeOnDelete(onDelete);
    };
  }, [conn, refreshIdlePlanet]);

  // Record owner changes for the capture sweep. Every body kind a swarm can take, keyed by
  // world position like the arrivals, so the sweep can find the swarm that did it. A body
  // going back to nobody (a base released, a meteorite falling neutral) plays nothing.
  useEffect(() => {
    type Owned = { ownerId?: Identity | null; positionX: number; positionY: number };
    const record = (_ctx: unknown, old: Owned, next: Owned) => {
      const before = hexOfOrNull(old.ownerId);
      const after = hexOfOrNull(next.ownerId);
      if (before === after || after === null) return;
      capturesRef.current.set(`${next.positionX * GRID_UNIT},${next.positionY * GRID_UNIT}`, {
        start: Date.now(),
        oldOwnerHex: before,
      });
    };
    conn.db.planet.onUpdate(record);
    conn.db.sun2.onUpdate(record);
    conn.db.meteorite2.onUpdate(record);
    conn.db.base.onUpdate(record);
    return () => {
      conn.db.planet.removeOnUpdate(record);
      conn.db.sun2.removeOnUpdate(record);
      conn.db.meteorite2.removeOnUpdate(record);
      conn.db.base.removeOnUpdate(record);
    };
  }, [conn]);

  // Maintain cached set of active swarm paths incrementally
  useEffect(() => {
    const paths = new Set<string>();
    for (const s of conn.db.swarm.iter()) {
      paths.add(`${s.sourceX},${s.sourceY}->${s.targetX},${s.targetY}`);
    }
    activeSwarmPathsRef.current = paths;

    const onInsert = (ctx: unknown, s: { sourceX: number; sourceY: number; targetX: number; targetY: number }) => {
      sampleFromEvent(ctx);
      activeSwarmPathsRef.current.add(`${s.sourceX},${s.sourceY}->${s.targetX},${s.targetY}`);
    };
    const onDelete = (ctx: { event?: { tag?: string } }, s: SwarmRow) => {
      sampleFromEvent(ctx);
      activeSwarmPathsRef.current.delete(`${s.sourceX},${s.sourceY}->${s.targetX},${s.targetY}`);
      // The row going away IS the landing, so this is where the arrival starts. Whether the
      // sender was on the target's side is read off the target's owner now, after the tick
      // that landed it; a capture reads as friendly here and is told apart at draw time.
      if (!isArrivalDelete(ctx.event?.tag ?? "", Number(s.arrivalTime.toMillis()), serverNow())) return;
      const ownerHex = hexOf(s.ownerId);
      spawnImpact(impactsRef.current, {
        x: s.targetX * GRID_UNIT,
        y: s.targetY * GRID_UNIT,
        r: outerRadius(swarmTargetKind(s)) - 4,
        ownerHex,
        start: Date.now(),
        friendly: arrivalFriendly(ownerHex, swarmTargetOwner(s, getDerived())),
        amount: probesOf(s),
        fromAngle: Math.atan2(s.sourceY - s.targetY, s.sourceX - s.targetX),
      });
    };
    conn.db.swarm.onInsert(onInsert);
    conn.db.swarm.onDelete(onDelete);
    return () => {
      conn.db.swarm.removeOnInsert(onInsert);
      conn.db.swarm.removeOnDelete(onDelete);
    };
  }, [conn, arrivalFriendly, getDerived]);

  // Maintain cached set of active sun-swarm paths incrementally (mirrors the
  // planet swarm-paths index above).
  useEffect(() => {
    const paths = new Set<string>();
    for (const s of conn.db.sun_swarm2.iter()) {
      paths.add(`${s.sourceX},${s.sourceY}->${s.targetX},${s.targetY}`);
    }
    activeSunSwarmPathsRef.current = paths;
    maxSunSwarmProbesDirtyRef.current = true;

    type SunSwarmRow = {
      sourceX: number; sourceY: number; targetX: number; targetY: number; probeCount: number; probeCountHi: number;
      arrivalTime: { toMillis(): bigint | number }; ownerId: Identity; targetSunId: bigint; targetBlackHole: boolean;
    };
    const onInsert = (ctx: unknown, s: SunSwarmRow) => {
      sampleFromEvent(ctx);
      activeSunSwarmPathsRef.current.add(`${s.sourceX},${s.sourceY}->${s.targetX},${s.targetY}`);
      // A new swarm can only raise the maximum, so no rescan is needed.
      if (probesOf(s) > maxSunSwarmProbesRef.current) maxSunSwarmProbesRef.current = probesOf(s);
    };
    const onDelete = (ctx: { event?: { tag?: string } }, s: SunSwarmRow) => {
      sampleFromEvent(ctx);
      activeSunSwarmPathsRef.current.delete(`${s.sourceX},${s.sourceY}->${s.targetX},${s.targetY}`);
      // Removing the row that held the maximum lowers it; the next reader rescans.
      if (probesOf(s) >= maxSunSwarmProbesRef.current) maxSunSwarmProbesDirtyRef.current = true;
      // Super-probes land on a sun or a black hole.
      if (!isArrivalDelete(ctx.event?.tag ?? "", Number(s.arrivalTime.toMillis()), serverNow())) return;
      const ownerHex = hexOf(s.ownerId);
      spawnImpact(impactsRef.current, {
        x: s.targetX * GRID_UNIT,
        y: s.targetY * GRID_UNIT,
        r: outerRadius(s.targetBlackHole ? "blackhole" : "sun") - 4,
        ownerHex,
        start: Date.now(),
        friendly: arrivalFriendly(ownerHex, sunSwarmTargetOwner(s, getDerived())),
        amount: probesOf(s),
        fromAngle: Math.atan2(s.sourceY - s.targetY, s.sourceX - s.targetX),
      });
    };
    const onUpdate = (ctx: unknown) => {
      sampleFromEvent(ctx);
      maxSunSwarmProbesDirtyRef.current = true;
    };
    conn.db.sun_swarm2.onInsert(onInsert);
    conn.db.sun_swarm2.onDelete(onDelete);
    conn.db.sun_swarm2.onUpdate?.(onUpdate);
    return () => {
      conn.db.sun_swarm2.removeOnInsert(onInsert);
      conn.db.sun_swarm2.removeOnDelete(onDelete);
      conn.db.sun_swarm2.removeOnUpdate?.(onUpdate);
    };
  }, [conn, arrivalFriendly, getDerived]);

  // Cache automation states to avoid per-planet DB lookups in render loop
  useEffect(() => {
    // `attackAutoRef`/`upgradeAutoRef` drive menu state (is this planet on auto?) and the
    // logistics blink, both of which mean "my own automation" — so filter to own rows even
    // though `attack_automation` can now also hold clanmates' (see the clan-automation
    // subscription), which the dedicated link-drawing pass reads separately, unfiltered by
    // owner beyond self/ally. The actual link target does not matter to either consumer, so
    // unlike the render pass this only needs the source ids.
    //
    // A rebuild re-renders only when something the menus show changed: the selection
    // toolbar and the radial menus read these refs during render, and without it they showed
    // the old state until something unrelated re-rendered the canvas. A firing automation
    // only stamps its row's `lastFiredAt`, so it changes nothing here (see automationIndex).
    // Row events are coalesced to one rebuild per frame, since a large empire's automations
    // fire many times a second.
    const rebuildAttack = () => {
      const rows = new Map<bigint, AttackAutomation>();
      for (const a of conn.db.attack_automation.iter()) {
        if (hexOf(a.ownerId) !== myIdentity) continue;
        rows.set(a.sourcePlanetId, a);
      }
      if (sameRows(attackAutoRef.current, rows, sameAttackAutomation)) return false;
      const previous = attackAutoRef.current;
      attackAutoRef.current = rows;
      for (const id of previous.keys()) if (!rows.has(id)) refreshIdlePlanet(id);
      for (const id of rows.keys()) if (!previous.has(id)) refreshIdlePlanet(id);
      return true;
    };
    const rebuildUpgrade = () => {
      const ids = new Set<bigint>();
      for (const a of conn.db.upgrade_automation.iter()) {
        ids.add(a.planetId);
      }
      if (sameSet(upgradeAutoRef.current, ids)) return false;
      const previous = upgradeAutoRef.current;
      upgradeAutoRef.current = ids;
      for (const id of previous) if (!ids.has(id)) refreshIdlePlanet(id);
      for (const id of ids) if (!previous.has(id)) refreshIdlePlanet(id);
      return true;
    };
    const rebuildSunAttack = () => {
      const rows = new Map<bigint, SunAttackAutomation>();
      for (const a of conn.db.sun_attack_automation.iter()) {
        if (hexOf(a.ownerId) !== myIdentity) continue;
        rows.set(a.sourceSunId, a);
      }
      if (sameRows(sunAutoRef.current, rows, sameSunAttackAutomation)) return false;
      sunAutoRef.current = rows;
      return true;
    };
    const rebuildBaseRelay = () => {
      const rows = new Map<bigint, BaseRelayAutomation>();
      for (const a of conn.db.base_relay_automation.iter()) {
        if (hexOf(a.ownerId) !== myIdentity) continue;
        rows.set(a.sourceBaseId, a);
      }
      if (sameRows(baseAutoRef.current, rows, sameBaseRelay)) return false;
      baseAutoRef.current = rows;
      return true;
    };
    const ATTACK = 1, UPGRADE = 2, SUN = 4, BASE = 8;
    let dirty = 0;
    let flushRaf = 0;
    const flush = () => {
      flushRaf = 0;
      const d = dirty;
      dirty = 0;
      // Every rebuild runs even when an earlier one already changed, so no ref goes stale.
      let changed = false;
      if (d & ATTACK) changed = rebuildAttack() || changed;
      if (d & UPGRADE) changed = rebuildUpgrade() || changed;
      if (d & SUN) changed = rebuildSunAttack() || changed;
      if (d & BASE) changed = rebuildBaseRelay() || changed;
      if (changed) forceUpdate((n) => n + 1);
    };
    const mark = (bit: number) => () => {
      dirty |= bit;
      if (!flushRaf) flushRaf = requestAnimationFrame(flush);
    };
    const onAttack = mark(ATTACK);
    const onUpgrade = mark(UPGRADE);
    const onSunAttack = mark(SUN);
    const onBaseRelay = mark(BASE);
    dirty = ATTACK | UPGRADE | SUN | BASE;
    flush();
    conn.db.attack_automation.onInsert(onAttack);
    conn.db.attack_automation.onDelete(onAttack);
    // Re-pointing an existing automation to a new target is an UPDATE (the row's
    // source id is the primary key), not insert/delete — common with multi-select
    // Auto where some selected planets already auto-attack elsewhere. Without this
    // the rendered line keeps pointing at the stale old target.
    conn.db.attack_automation.onUpdate?.(onAttack);
    conn.db.upgrade_automation.onInsert(onUpgrade);
    conn.db.upgrade_automation.onDelete(onUpgrade);
    conn.db.upgrade_automation.onUpdate?.(onUpgrade);
    conn.db.sun_attack_automation.onInsert(onSunAttack);
    conn.db.sun_attack_automation.onDelete(onSunAttack);
    conn.db.sun_attack_automation.onUpdate?.(onSunAttack);
    conn.db.base_relay_automation.onInsert(onBaseRelay);
    conn.db.base_relay_automation.onDelete(onBaseRelay);
    conn.db.base_relay_automation.onUpdate?.(onBaseRelay);

    return () => {
      cancelAnimationFrame(flushRaf);
      conn.db.attack_automation.removeOnInsert(onAttack);
      conn.db.attack_automation.removeOnDelete(onAttack);
      conn.db.attack_automation.removeOnUpdate?.(onAttack);
      conn.db.upgrade_automation.removeOnInsert(onUpgrade);
      conn.db.upgrade_automation.removeOnDelete(onUpgrade);
      conn.db.upgrade_automation.removeOnUpdate?.(onUpgrade);
      conn.db.sun_attack_automation.removeOnInsert(onSunAttack);
      conn.db.sun_attack_automation.removeOnDelete(onSunAttack);
      conn.db.sun_attack_automation.removeOnUpdate?.(onSunAttack);
      conn.db.base_relay_automation.removeOnInsert(onBaseRelay);
      conn.db.base_relay_automation.removeOnDelete(onBaseRelay);
      conn.db.base_relay_automation.removeOnUpdate?.(onBaseRelay);
    };
  }, [conn, myIdentity, refreshIdlePlanet]);

  // Keep clanmates' automation rows (and the bodies they point at) subscribed, so their
  // attack/relay links draw at every zoom too — see `updateClanAutomationSubscription`.
  // Driven off `clan_member` rather than the automation tables themselves: it is
  // clan membership that decides which owners' automations to pull in, and it changes
  // far less often than any player's automations do.
  useEffect(() => {
    // Reads `clan_member` directly rather than through the cached `derived` aggregates:
    // those are only guaranteed fresh once the dirty-flag effect's own listener has run,
    // and listener order between independent effects is registration order, not
    // something worth depending on here.
    const refreshClanAutomationPin = () => {
      let myClanId: bigint | undefined;
      for (const m of conn.db.clan_member2.iter()) {
        if (hexOf(m.playerId) === myIdentity) { myClanId = m.clanId; break; }
      }
      const others: string[] = [];
      if (myClanId !== undefined) {
        for (const m of conn.db.clan_member2.iter()) {
          if (m.clanId === myClanId && hexOf(m.playerId) !== myIdentity) {
            others.push(hexOf(m.playerId));
          }
        }
      }
      updateClanAutomationSubscription(others);
      // The selection pin holds the alliance's suns, so it moves with membership too: joining
      // a clan brings its suns' tech bonuses into every quote, and leaving takes them out.
      // Nothing else calls this on a membership change.
      refreshPins();
    };
    refreshClanAutomationPin();
    conn.db.clan_member2.onInsert(refreshClanAutomationPin);
    conn.db.clan_member2.onDelete(refreshClanAutomationPin);
    conn.db.clan_member2.onUpdate(refreshClanAutomationPin);
    return () => {
      conn.db.clan_member2.removeOnInsert(refreshClanAutomationPin);
      conn.db.clan_member2.removeOnDelete(refreshClanAutomationPin);
      conn.db.clan_member2.removeOnUpdate(refreshClanAutomationPin);
    };
  }, [conn, myIdentity, refreshPins]);

  // Invalidate the cached clan/sun/planet aggregates whenever any of the source
  // tables change, so the render loop rebuilds them at most once per frame
  // (and never while nothing has changed) instead of every animation frame.
  useEffect(() => {
    playerDataDirtyRef.current = true;
    bodyDataDirtyRef.current = true;
    // `player_tech` only feeds the player half. Splitting the flags is the point
    // of the exercise: that table is subscribed unfiltered, so it churns with the
    // whole world's tech purchases while the planet/sun maps stay valid.
    const markPlayers = () => { playerDataDirtyRef.current = true; };
    // Clan membership feeds both halves — it groups the friendly-sun lists.
    const markBoth = () => { playerDataDirtyRef.current = true; bodyDataDirtyRef.current = true; };
    const markBodies = () => { bodyDataDirtyRef.current = true; };
    // No planet callbacks: `planetById` is the live `PlanetIndex`, so a planet change no
    // longer needs the full rebuild. That rebuild, once per planet change and so up to once
    // per frame over every subscribed planet, was the heaviest allocation in the client.
    conn.db.sun2.onInsert(markBodies);
    conn.db.sun2.onUpdate(markBodies);
    conn.db.sun2.onDelete(markBodies);
    conn.db.meteorite2.onInsert(markBodies);
    conn.db.meteorite2.onUpdate(markBodies);
    conn.db.meteorite2.onDelete(markBodies);
    // `base` and `black_hole` feed `baseById`/`baseByPos`/`blackHoleById` (derivedData.ts)
    // but were missing here — masked so far because planet churn marks the flag several
    // times a second anyway, refreshing them incidentally. That stops being harmless once
    // a consumer trusts these maps instead of re-scanning the table itself (movements.ts,
    // next), and worse once the Focus panel's rebuild cadence drops.
    conn.db.base.onInsert(markBodies);
    conn.db.base.onUpdate(markBodies);
    conn.db.base.onDelete(markBodies);
    conn.db.black_hole.onInsert(markBodies);
    conn.db.black_hole.onUpdate(markBodies);
    conn.db.black_hole.onDelete(markBodies);
    conn.db.clan_member2.onInsert(markBoth);
    conn.db.clan_member2.onUpdate(markBoth);
    conn.db.clan_member2.onDelete(markBoth);
    conn.db.player_tech.onInsert(markPlayers);
    conn.db.player_tech.onUpdate(markPlayers);
    conn.db.player_tech.onDelete(markPlayers);
    return () => {
      conn.db.sun2.removeOnInsert(markBodies);
      conn.db.sun2.removeOnUpdate(markBodies);
      conn.db.sun2.removeOnDelete(markBodies);
      conn.db.meteorite2.removeOnInsert(markBodies);
      conn.db.meteorite2.removeOnUpdate(markBodies);
      conn.db.meteorite2.removeOnDelete(markBodies);
      conn.db.base.removeOnInsert(markBodies);
      conn.db.base.removeOnUpdate(markBodies);
      conn.db.base.removeOnDelete(markBodies);
      conn.db.black_hole.removeOnInsert(markBodies);
      conn.db.black_hole.removeOnUpdate(markBodies);
      conn.db.black_hole.removeOnDelete(markBodies);
      conn.db.clan_member2.removeOnInsert(markBoth);
      conn.db.clan_member2.removeOnUpdate(markBoth);
      conn.db.clan_member2.removeOnDelete(markBoth);
      conn.db.player_tech.removeOnInsert(markPlayers);
      conn.db.player_tech.removeOnUpdate(markPlayers);
      conn.db.player_tech.removeOnDelete(markPlayers);
    };
  }, [conn]);

  // Track tab visibility to pause rendering when hidden
  useEffect(() => {
    const handler = () => { tabVisibleRef.current = !document.hidden; };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);

  // Every body a focus jump could land on, as a lazy sequence so a player holding one
  // planet does not pay to build a list of the whole cache. Garrisons move three
  // different ways here: a planet's grows while nobody is looking, so it is projected
  // FORWARD by `computeProbes`; a base's drains between the events that settle it, so it is
  // projected BACKWARD by `baseSuperprobesNow`, the same helper its radial menu reads for
  // exactly this reason; a sun's, a black hole's and a comet's move through combat alone
  // and are read as stored.
  const [productionStats] = useState(newProductionStats);
  const focusCandidates = useCallback(function* (identity: string): Generator<FocusCandidate> {
    const derived = getDerived();
    const now = serverNow();
    // `identityIs` compares the underlying u256 directly — no hex string, not even the
    // `hexOf` memo's Map lookup — the same primitive the draw passes use for this exact
    // per-row ownership test. `key` is null for a malformed identity, which matches
    // nothing, same as `hexOfOrNull(...) !== identity` would.
    const key = hexKey(identity);
    if (key === null) return;
    // A planet's production interval only moves with its row or its owner's circles and
    // Construction level, so it is kept between calls: the Focus panel asks once a second.
    const stats = productionStats;
    stats.begin(productionInputsKey(derived, identity));
    for (const planet of conn.db.planet.iter()) {
      if (!identityIs(planet.ownerId, key)) continue;
      const [interval, rate] = stats.get(planet, (row) => effectiveStats(derived, row));
      const elapsed = Math.max(0, now - Number(planet.lastUpdateTick.toMillis()));
      yield {
        kind: "planet",
        id: planet.planetId,
        level: planet.level,
        ownerHex: identity,
        positionX: planet.positionX,
        positionY: planet.positionY,
        probes: computeProbes(probesOf(planet), planet.level, true, elapsed, interval, rate),
      };
    }
    for (const sun of conn.db.sun2.iter()) {
      if (!identityIs(sun.ownerId, key)) continue;
      yield {
        kind: "sun",
        id: sun.sunId,
        level: 0,
        ownerHex: identity,
        positionX: sun.positionX,
        positionY: sun.positionY,
        probes: probesOf(sun),
      };
    }
    for (const bh of conn.db.black_hole.iter()) {
      if (!identityIs(bh.ownerId, key)) continue;
      yield {
        kind: "blackHole",
        id: bh.galaxyId,
        level: 0,
        ownerHex: identity,
        positionX: bh.positionX,
        positionY: bh.positionY,
        probes: probesOf(bh),
      };
    }
    for (const base of conn.db.base.iter()) {
      if (!identityIs(base.ownerId, key)) continue;
      yield {
        kind: "base",
        id: base.baseId,
        level: base.level,
        ownerHex: identity,
        positionX: base.positionX,
        positionY: base.positionY,
        probes: baseSuperprobesNow(base, now),
      };
    }
    for (const comet of conn.db.meteorite2.iter()) {
      if (!identityIs(comet.ownerId, key)) continue;
      yield {
        kind: "comet",
        id: comet.meteoriteId,
        level: 0,
        ownerHex: identity,
        positionX: comet.positionX,
        positionY: comet.positionY,
        probes: probesOf(comet),
      };
    }
  }, [conn, getDerived, productionStats]);

  // Lives outside the handle rather than as a method the other one reaches through `this`:
  // two handle methods that call each other make the object's type circular, and the
  // contextual type collapses to `{}`.
  const focusIdentity = useCallback((identity: string) => {
    const target = pickFocusTarget(identity, focusCandidates(identity));
    if (target) {
      cameraRef.current.x = target.positionX * GRID_UNIT;
      cameraRef.current.y = target.positionY * GRID_UNIT;
      cameraRef.current.zoom = 1;
      return true;
    }
    // Nothing of theirs is cached. Fall back to where they started, and report the miss
    // so a caller focusing right after spawn can wait for the rows and try again.
    for (const player of conn.db.player.iter()) {
      if (hexOf(player.identity) === identity) {
        cameraRef.current.x = player.homeX * GRID_UNIT;
        cameraRef.current.y = player.homeY * GRID_UNIT;
        cameraRef.current.zoom = 1;
        break;
      }
    }
    return false;
  }, [conn, focusCandidates]);

  /** The furthest out the first quests' framing goes: below this a planet's number is too
   *  small to read, and the pair would be two dots. */
  const QUEST_FRAME_MIN_ZOOM = 0.5;
  // At spawn, the nearest neutral planet can be several cells sideways of a phone screen
  // that shows under two at zoom 1. Frame it together with the centred body, while the quest
  // is still one about taking neutrals, inside the part of the screen the HUD leaves free.
  // Also run again when a phone rotates, which otherwise leaves both under the HUD.
  const fitQuestTarget = useCallback(() => {
    const kind = questProgress(
      [...conn.db.player_quest2.iter()]
        .filter((q) => hexOf(q.playerId) === myIdentity)
        .map((q) => q.questKind),
    ).current?.kind;
    if (kind !== QUEST_CONQUER_PLANET && kind !== QUEST_EXPAND) return;
    const bodies: GuideBody[] = [];
    for (const p of conn.db.planet.iter()) {
      const hex = hexOfOrNull(p.ownerId);
      const owner = hex === null ? "neutral" : hex === myIdentity ? "mine" : "other";
      bodies.push({ kind: "planet", id: p.planetId, x: p.positionX, y: p.positionY, owner, probes: probesOf(p) });
    }
    const guide = questTarget(kind, bodies);
    if (!guide) return;
    const cam = cameraRef.current;
    const view = fitView(
      { x: cam.x, y: cam.y },
      { x: guide.target.x * GRID_UNIT, y: guide.target.y * GRID_UNIT },
      // Inside the band the HUD leaves free, with room under the planets for the coach
      // mark that explains the first send.
      // On a short screen (a phone on its side) the card goes beside the planets instead.
      {
        width: window.innerWidth - screenInsetsWithHud().right,
        height: window.innerHeight,
        topReserve: screenInsetsWithHud().top + 24,
        bottomReserve: screenInsetsWithHud().bottom + (window.innerHeight > window.innerWidth ? 150 : 24),
      },
      60,
      // No further out than the planets' numbers stay readable.
      QUEST_FRAME_MIN_ZOOM,
      1,
    );
    cam.x = view.x;
    cam.y = view.y;
    cam.zoom = view.zoom;
  }, [conn, myIdentity]);

  // A phone turned on its side (or back) re-frames the first quests' pair for the new
  // shape, which the HUD covers differently.
  useEffect(() => {
    let portrait = window.innerHeight >= window.innerWidth;
    const onResize = () => {
      const now = window.innerHeight >= window.innerWidth;
      if (now === portrait) return;
      portrait = now;
      fitQuestTarget();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fitQuestTarget]);

  // Centre on one of your bodies and open its ring, as a tap with no selection does. The
  // keyboard route to a body's actions: the Focus panel's handle and the map cursor's Enter.
  // False when the body is not loaded.
  const openBodyRing = useCallback((kind: BodyKind, id: bigint): boolean => {
    const target = resolveTarget(kind, id);
    if (!target) return false;
    cameraRef.current.x = target.x * GRID_UNIT;
    cameraRef.current.y = target.y * GRID_UNIT;
    cameraRef.current.zoom = Math.max(cameraRef.current.zoom, 1);
    const [sx, sy] = worldToScreen(target.x * GRID_UNIT, target.y * GRID_UNIT);
    setPlanetPopup(null);
    setSunPopup(null);
    setBasePopup(null);
    setBlackHolePopup(null);
    if (kind === "planet") setPlanetPopup({ planetId: id, screenX: sx, screenY: sy });
    else if (kind === "sun") setSunPopup({ sunId: id, screenX: sx, screenY: sy });
    else if (kind === "base") setBasePopup({ baseId: id, screenX: sx, screenY: sy });
    else if (kind === "blackhole") setBlackHolePopup({ galaxyId: id, screenX: sx, screenY: sy });
    else return false;
    return true;
  }, [resolveTarget, worldToScreen]);

  // The keyboard cursor on the map (mapCursor.ts, mapCursorKeys.ts). A mode, switched by M,
  // the Cursor button or Tab onto the map: while it is on, the arrow keys step the cursor
  // instead of panning. Remembered per browser. The cursor itself is a ref like the
  // selection, read by the render loop to draw its ring, and written only by the key
  // handler, the mouse press, the mode switch and the reconcile interval below. The last
  // sentence it said is kept as state too, for the caption under the map.
  const mapCursorRef = useRef<CursorState>(EMPTY_CURSOR);
  const fmt = useFmt();
  // The render loop below is one long-lived effect that does not re-run on a language
  // change, so it reads the formatter through this ref (interior mutability: written only
  // here, read only by the draw passes).
  const fmtRef = useRef(fmt);
  useEffect(() => { fmtRef.current = fmt; }, [fmt]);
  // Same reason as `fmtRef`: callbacks read the current translations without re-binding.
  const tRef = useRef(t);
  useEffect(() => { tRef.current = t; }, [t]);
  const [cursorMode, setCursorModeState] = useState(() => safeLocal.getItem("mapCursor") === "on");
  const cursorModeRef = useRef(cursorMode);
  const [cursorCaption, setCursorCaption] = useState<string | null>(null);
  const say = useCallback((text: string, politeness?: Politeness) => {
    announce(text, politeness);
    setCursorCaption(text);
  }, []);

  // What sending the live selection at a body would take, from the same sources and
  // travel-time range the dial draws. Suns before planets, as `sendSelectionAt` tries them.
  const quoteSelection = useCallback((target: { kind: BodyKind; id: bigint }): SelectionQuote | null => {
    const planets = selectedPlanetIdsRef.current;
    const suns = selectedSunIdsRef.current;
    if (planets.size + suns.size === 0) return null;
    const at = resolveTarget(target.kind, target.id);
    const fromKind = (kind: SourceKind, ids: Set<bigint>) => {
      if (ids.size === 0 || !at || !groupTargetAllowed(kind, { kind: target.kind })) return null;
      const descriptor = attackDescriptorFor(kind, target.kind);
      return descriptor ? collectAttackSources(ids, descriptor, { id: target.id, ...at }) : null;
    };
    const sources = fromKind("sun", suns) ?? fromKind("planet", planets);
    if (!sources || sources.length === 0) return { kind: "cannot" };
    const label = travelTimeRangeLabel(sources);
    return label ? { kind: "time", label } : { kind: "outOfRange" };
  }, [resolveTarget, collectAttackSources]);

  const mapCursorDeps = useCallback((): MapCursorDeps => {
    const derived = getDerived();
    const now = serverNow();
    const cam = cameraRef.current;
    const selectionSize = () =>
      selectedPlanetIdsRef.current.size + selectedSunIdsRef.current.size
      + selectedBlackHoleIdsRef.current.size + selectedBaseIdsRef.current.size
      + selectedCometIdsRef.current.size;
    return {
      t,
      fmt,
      now,
      say,
      bodies: collectMapBodies(conn, myIdentity, getAllianceHexes(conn, myIdentity), derived, now),
      galaxies: [...conn.db.galaxy.iter()],
      incoming: incomingAttacks(collectMovements(conn, myIdentity, derived)),
      viewCenter: { x: cam.x / GRID_UNIT, y: cam.y / GRID_UNIT },
      centerOn: (x, y) => {
        cam.x = x * GRID_UNIT;
        cam.y = y * GRID_UNIT;
      },
      panToward: (dir: ArrowDir) => {
        // Most of a screen, so the area that streams in overlaps the one just left.
        const dx = (window.innerWidth * 0.8) / cam.zoom;
        const dy = (window.innerHeight * 0.8) / cam.zoom;
        if (dir === "left") cam.x -= dx;
        else if (dir === "right") cam.x += dx;
        else if (dir === "up") cam.y -= dy;
        else cam.y += dy;
      },
      goHome: () => {
        focusIdentity(myIdentity);
      },
      openRing: (b) => openBodyRing(b.kind, b.id),
      sendSelectionAt: (target) => sendSelectionAt(target.kind, target.id),
      openOwnerCard: (hex) => onPlayerSelect?.(hex),
      toggleSelected: (b) => {
        toggleSelection(b.kind, b.id);
        return selectionSize();
      },
      quoteSelection,
    };
  }, [t, fmt, say, conn, myIdentity, getDerived, focusIdentity, openBodyRing, sendSelectionAt, onPlayerSelect, toggleSelection, quoteSelection]);

  // Switching the mode on also focuses the map: a screen reader only hands the arrow keys
  // to a focused `role="application"`. Switching it off leaves focus alone.
  const setCursorMode = useCallback((on: boolean) => {
    cursorModeRef.current = on;
    setCursorModeState(on);
    safeLocal.setItem("mapCursor", on ? "on" : "off");
    if (!on) {
      announce(t("cursor.off"));
      setCursorCaption(null);
      return;
    }
    canvasRef.current?.focus();
    mapCursorRef.current = enterMap(mapCursorRef.current, mapCursorDeps());
  }, [t, mapCursorDeps]);

  // Called by the map's key handler, for keys the map owns (`mapOwnsKey`). True when the key
  // was the cursor's, which then keeps it away from panning and the drag modifiers.
  const mapCursorKeyRef = useRef<(e: KeyboardEvent) => boolean>(() => false);
  // Escape's last layer, for the same reason: the input effect below does not re-run.
  const leaveCursorModeRef = useRef<() => void>(() => {});
  useEffect(() => {
    leaveCursorModeRef.current = () => setCursorMode(false);
    mapCursorKeyRef.current = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === "m" || e.key === "M") {
        if (e.repeat || document.activeElement?.closest('[role="dialog"]')) return false;
        e.preventDefault();
        setCursorMode(!cursorModeRef.current);
        return true;
      }
      if (!cursorModeRef.current) return false;
      // Space held through a drag is the automation modifier, not a selection toggle; and
      // with a control focused, Space presses that control.
      if (e.key === " " && (dragRef.current || !focusOnMap(e.target as HTMLElement | null, { canvas: canvasRef.current, body: document.body }))) return false;
      const r = handleMapCursorKey(e, mapCursorRef.current, mapCursorDeps());
      mapCursorRef.current = r.state;
      if (r.handled) e.preventDefault();
      return r.handled;
    };
  }, [setCursorMode, mapCursorDeps]);

  // Tab onto the map is the screen reader's way in, so keyboard focus switches the mode on.
  // A click never gives the canvas focus (see its onMouseDown), and a mode already on is
  // left as it is.
  const handleMapFocus = useCallback(() => {
    const c = canvasRef.current;
    if (!cursorModeRef.current && c?.matches(":focus-visible")) setCursorMode(true);
  }, [setCursorMode]);

  // In cursor mode a press on a body moves the cursor there, so a sighted player can point
  // and carry on with the arrow keys. The press still does whatever it does otherwise.
  const placeCursorAt = useCallback((clientX: number, clientY: number) => {
    if (!cursorModeRef.current) return;
    const [wx, wy] = screenToWorld(clientX, clientY);
    const hit = findBodyAt(wx, wy, true);
    if (hit) mapCursorRef.current = placeCursor(mapCursorRef.current, mapCursorDeps(), hit);
  }, [screenToWorld, findBodyAt, mapCursorDeps]);

  // What changes under the cursor without a key press: the body it is on changing hands.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!cursorModeRef.current) return;
      const bodies = collectMapBodies(conn, myIdentity, getAllianceHexes(conn, myIdentity), getDerived(), serverNow());
      const r = reconcileCursor(mapCursorRef.current, bodies, t, fmt);
      mapCursorRef.current = r.state;
      if (r.notice) say(r.notice, "assertive");
    }, 1000);
    return () => window.clearInterval(id);
  }, [conn, myIdentity, getDerived, say, t, fmt]);

  // Expose focusPlayer to parent via ref
  useImperativeHandle(ref, () => ({
    focusPlayer(opts?: { fitQuest?: boolean }) {
      const found = focusIdentity(myIdentity);
      if (found && opts?.fitQuest) fitQuestTarget();
      return found;
    },
    openBodyMenu: openBodyRing,
    openSendDial(sourceKind: SourceKind, sourceId: bigint, targetKind: BodyKind, targetId: bigint) {
      const target = resolveTarget(targetKind, targetId);
      if (!target) return false;
      cameraRef.current.x = target.x * GRID_UNIT;
      cameraRef.current.y = target.y * GRID_UNIT;
      cameraRef.current.zoom = Math.max(cameraRef.current.zoom, 1);
      if (sendSelectionAt(targetKind, targetId)) return true;
      const descriptor = attackDescriptorFor(sourceKind, targetKind);
      if (!descriptor) return false;
      return openAttackMenu([sourceId], descriptor, targetId);
    },
    quoteSend(sourceKind: SourceKind, sourceId: bigint, targetKind: BodyKind, targetId: bigint) {
      const descriptor = attackDescriptorFor(sourceKind, targetKind);
      const target = resolveTarget(targetKind, targetId);
      if (!descriptor || !target) return null;
      const [src] = collectAttackSources([sourceId], descriptor, { id: targetId, ...target });
      if (!src) return null;
      const q = dragExactQuote(sourceId, descriptor, targetId);
      return {
        travelMs: src.travelMs,
        lossPct: src.lossPct,
        outOfRange: src.outOfRange,
        exact: q.kind === "send" ? { reason: q.reason, probes: q.probes } : undefined,
      };
    },
    toggleSelected(kind: "planet" | "sun" | "base", id: bigint) {
      if (kind === "planet") handlePlanetSelectToggle(id);
      else if (kind === "sun") handleSunSelectToggle(id);
      else handleBaseSelectToggle(id);
    },
    setSelected(kind: "planet" | "sun" | "base", ids: readonly bigint[], on: boolean) {
      applyBulkSelection({
        planet: selectedPlanetIdsRef.current,
        sun: selectedSunIdsRef.current,
        blackhole: selectedBlackHoleIdsRef.current,
        base: selectedBaseIdsRef.current,
      }, kind, ids, on);
      if (kind === "planet") setPlanetPopup(null);
      else if (kind === "sun") setSunPopup(null);
      else setBasePopup(null);
      syncSelCounts();
    },
    isSelected(kind: "planet" | "sun" | "base", id: bigint) {
      const set = kind === "planet" ? selectedPlanetIdsRef.current
        : kind === "sun" ? selectedSunIdsRef.current
          : selectedBaseIdsRef.current;
      return set.has(id);
    },
    selectionSize() {
      return selectedPlanetIdsRef.current.size + selectedSunIdsRef.current.size
        + selectedBlackHoleIdsRef.current.size + selectedBaseIdsRef.current.size;
    },
    focusIdentity,
    focusPlanet(x: number, y: number) {
      cameraRef.current.x = x * GRID_UNIT;
      cameraRef.current.y = y * GRID_UNIT;
      cameraRef.current.zoom = 1;
    },
    listOwnedBodies() {
      return [...focusCandidates(myIdentity)];
    },
    listMovements() {
      return collectMovements(conn, myIdentity, getDerived());
    },
    selectBodies(kind: "planet" | "sun" | "base", ids: bigint[]) {
      // Planets, suns and bases are mutually exclusive selections, so setting one
      // clears the other two — same rule the click and marquee paths follow. Black
      // holes are cleared too even though this handle never sets that kind: without
      // it, a black hole selected on the map would survive a Command Center
      // planet/sun/base select and violate the mutual-exclusivity every other path
      // maintains.
      selectedPlanetIdsRef.current = new Set(kind === "planet" ? ids : []);
      selectedSunIdsRef.current = new Set(kind === "sun" ? ids : []);
      selectedBaseIdsRef.current = new Set(kind === "base" ? ids : []);
      selectedBlackHoleIdsRef.current = new Set();
      setPlanetPopup(null);
      setSunPopup(null);
      setBasePopup(null);
      syncSelCounts();
    },
    getPickedBody() {
      const planets = selectedPlanetIdsRef.current;
      const suns = selectedSunIdsRef.current;
      if (planets.size === 1 && suns.size === 0) {
        const id = [...planets][0];
        const p = conn.db.planet.planetId.find(id);
        return p ? { id, isSun: false, x: p.positionX, y: p.positionY } : null;
      }
      if (suns.size === 1 && planets.size === 0) {
        const id = [...suns][0];
        const s = conn.db.sun2.sunId.find(id);
        return s ? { id, isSun: true, x: s.positionX, y: s.positionY } : null;
      }
      return null;
    },
    getMapCanvas() {
      return canvasRef.current;
    },
    listMoments() {
      const d = getDerived();
      return collectMoments({ conn, owners: d, myIdentity, myGroup: d.myGroup, now: serverNow() });
    },
    getCamera() {
      return { ...cameraRef.current };
    },
    setCapture(spec) {
      captureRef.current = spec;
      resizeNowRef.current?.();
    },
    getViewCenter() {
      // The camera rides in pixels; every body position the game talks about is in
      // grid units, so divide before handing it out.
      return {
        x: Math.round(cameraRef.current.x / GRID_UNIT),
        y: Math.round(cameraRef.current.y / GRID_UNIT),
      };
    },
  }), [conn, myIdentity, syncSelCounts, focusIdentity, fitQuestTarget, focusCandidates, getDerived, resolveTarget, openBodyRing, sendSelectionAt, openAttackMenu, collectAttackSources, dragExactQuote, handlePlanetSelectToggle, handleSunSelectToggle, handleBaseSelectToggle]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    // The u256 behind `myIdentity`, so the per-entity "is this mine?" tests in the
    // draw passes are a bigint compare instead of a hex conversion plus a string
    // compare. Null for a malformed identity, which `identityIs` treats as no match.
    const myIdentityKey = hexKey(myIdentity);

    // Per-context scratch, reused across frames (interior mutability, confined to this
    // effect): the planets' level rings collect into one batch and are stroked once per
    // colour per frame.
    const levelBatch = new SegmentBatch(() => new Path2D());
    // The zoomed-out map's bodies, collected per kind and colour and drawn once each.
    const glyphBatch = new GlyphBatch(() => new Path2D());
    let lastAttentionAt = 0;
    // Swarm heads drawn last frame, which sizes this frame's share of FORMATION_DOT_BUDGET.
    let lastSwarmHeads = 0;
    // Read once per frame: a player who turns on reduced motion gets still rays, still
    // rings and no wobble from the next frame on.
    const motionQuery = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

    const touch = isTouchDevice();
    // The drop target the last frame's haptic tick was for, so each body ticks once.
    let lastDropKey: string | null = null;
    // Cap the backing buffer at 2x on every device: a 3x phone, a 4K monitor or a zoomed
    // browser window would otherwise fill several times the pixels each frame for no
    // visible gain, which Firefox's canvas feels most.
    const maxDpr = MAX_CANVAS_DPR;
    const getClampedDpr = () => Math.min(window.devicePixelRatio || 1, maxDpr);
    // The render loop needs the DPR every frame to derive logical dimensions, but
    // `window.devicePixelRatio` is a layout-adjacent read. It only changes when the
    // window moves between displays or zooms, both of which fire a resize.
    let currentDpr = getClampedDpr();

    // The size the canvas was last laid out at, so a height-only change (a mobile toolbar
    // sliding in or out) can keep the map still on screen. See cameraYAfterResize.
    let laidOut = { width: 0, height: 0 };
    const resize = () => {
      const now = { width: window.innerWidth, height: window.innerHeight };
      const cam = cameraRef.current;
      cam.y = cameraYAfterResize(cam.y, cam.zoom, laidOut, now);
      laidOut = now;
      currentDpr = getClampedDpr();
      const capture = captureRef.current;
      if (capture) {
        const crop = centredCrop(now.width, now.height, aspectRatio(capture.aspect));
        currentDpr = captureDpr(crop.w, capture.outW, currentDpr, MAX_CAPTURE_DPR);
      }
      canvas.width = window.innerWidth * currentDpr;
      canvas.height = window.innerHeight * currentDpr;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
    };
    resize();
    resizeNowRef.current = resize;
    // Reassigning canvas.width reallocates and clears the backing store, so this is
    // not something to run per event: a dragged window corner, and the mobile URL bar
    // showing and hiding, both fire resize continuously. Coalesce into one frame.
    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); });
    };
    window.addEventListener("resize", onResize);

    // Hit-testing a point walks the sun and black-hole tables, and the pointer overlays
    // want it every frame. The answer only changes when the pointer or the camera moves,
    // so it is memoized against both: a cursor resting over a live selection then costs
    // nothing per frame. Bodies never move, so a stale entry can only outlive a body that
    // was just destroyed, and the position lookup returns null for those anyway.
    const hitCache = {
      px: NaN, py: NaN, camX: NaN, camY: NaN, zoom: NaN, planetFirst: false,
      body: null as { kind: BodyKind; id: bigint } | null,
    };
    const bodyUnder = (screenX: number, screenY: number, planetFirst: boolean) => {
      const c = cameraRef.current;
      if (screenX === hitCache.px && screenY === hitCache.py && c.x === hitCache.camX &&
          c.y === hitCache.camY && c.zoom === hitCache.zoom && planetFirst === hitCache.planetFirst) {
        return hitCache.body;
      }
      const [wx, wy] = screenToWorld(screenX, screenY);
      hitCache.px = screenX;
      hitCache.py = screenY;
      hitCache.camX = c.x;
      hitCache.camY = c.y;
      hitCache.zoom = c.zoom;
      hitCache.planetFirst = planetFirst;
      hitCache.body = findBodyAt(wx, wy, planetFirst);
      return hitCache.body;
    };

    const PAN_SPEED = 5;
    const EDGE_PAN_ZONE = 50;
    const EDGE_PAN_SPEED = 8;
    let lastChunkUpdate = 0;
    // The quest guide marker (see questGuide.ts): which body it is on, re-picked at the
    // chunk cadence rather than per frame, since it walks both body tables.
    let lastGuideUpdate = 0;
    let guide: GuideTarget | null = null;
    let guideKind: number | undefined;
    // 30 fps on touch devices to save battery, 60 on desktop (see frameCap.ts).
    const FRAME_MS = touch ? TOUCH_FRAME_MS : DESKTOP_FRAME_MS;
    let frameDue = 0;
    // When the previous frame rendered, so keyboard and edge pan move by time, not by frame.
    let lastRenderAt: number | null = null;
    // Time of the last zoom-hold ramp tick, or 0 between holds (see below).
    let lastZoomRampAt = 0;

    const render = () => {
      // Skip rendering when tab is hidden
      if (tabVisibleRef.current === false) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }
      const frameAt = performance.now();
      const gate = frameGate(frameAt, frameDue, FRAME_MS);
      frameDue = gate.due;
      if (!gate.render) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }
      // PAN_SPEED and EDGE_PAN_SPEED are per 60 fps frame, scaled to the time that passed.
      const pan = panScale(frameAt, lastRenderAt);
      lastRenderAt = frameAt;
      // Handle keyboard pan
      const keys = keysRef.current;
      if (keys.has("ArrowLeft") || keys.has("a"))
        cameraRef.current.x -= (PAN_SPEED * pan) / cameraRef.current.zoom;
      if (keys.has("ArrowRight") || keys.has("d"))
        cameraRef.current.x += (PAN_SPEED * pan) / cameraRef.current.zoom;
      if (keys.has("ArrowUp") || keys.has("w"))
        cameraRef.current.y -= (PAN_SPEED * pan) / cameraRef.current.zoom;
      if (keys.has("ArrowDown") || keys.has("s"))
        cameraRef.current.y += (PAN_SPEED * pan) / cameraRef.current.zoom;

      // Hold-to-zoom ramp for the on-screen zoom buttons. Time-based, not per-frame:
      // TOUCH_FRAME_MS caps this loop to 30 fps on touch, and a per-frame factor would
      // ramp at half the speed on exactly the phones the buttons are for.
      const zoomHold = zoomHoldRef.current;
      if (zoomHold && performance.now() - zoomHold.since > ZOOM_HOLD_DELAY_MS) {
        const nowMs = performance.now();
        // Capped, so a tab that stalls mid-hold does not resume with one huge jump.
        const dt = Math.min(100, lastZoomRampAt ? nowMs - lastZoomRampAt : 0);
        lastZoomRampAt = nowMs;
        if (dt > 0) {
          zoomBy(Math.exp(zoomHold.dir * ZOOM_RAMP_PER_MS * dt));
          zoomRampedRef.current = true;
        }
      } else {
        lastZoomRampAt = 0;
      }

      // Edge-of-screen auto-pan during launch drag
      const drag = dragRef.current;
      if (drag && drag.type === "launch") {
        const ex = drag.currentScreenX;
        const ey = drag.currentScreenY;
        const w0 = window.innerWidth;
        const h0 = window.innerHeight;
        // The zone starts inside the safe area, clear of the notch and of the edges a phone
        // reserves for its own swipes (which would cancel the drag outright), and pans only
        // while the pointer is over the map itself: over the map controls or the quest card
        // the player is aiming at the chrome, not asking to scroll.
        const ins = safeAreaInsets();
        const left = ins.left, top = ins.top;
        const right = w0 - ins.right, bottom = h0 - ins.bottom;
        let edgeDx = 0;
        let edgeDy = 0;
        if (ex < left + EDGE_PAN_ZONE) edgeDx = -Math.min(1, 1 - (ex - left) / EDGE_PAN_ZONE);
        else if (ex > right - EDGE_PAN_ZONE) edgeDx = Math.min(1, (ex - (right - EDGE_PAN_ZONE)) / EDGE_PAN_ZONE);
        if (ey < top + EDGE_PAN_ZONE) edgeDy = -Math.min(1, 1 - (ey - top) / EDGE_PAN_ZONE);
        else if (ey > bottom - EDGE_PAN_ZONE) edgeDy = Math.min(1, (ey - (bottom - EDGE_PAN_ZONE)) / EDGE_PAN_ZONE);
        if ((edgeDx !== 0 || edgeDy !== 0) && document.elementFromPoint(ex, ey) !== canvasRef.current) {
          edgeDx = 0;
          edgeDy = 0;
        }
        if (edgeDx !== 0 || edgeDy !== 0) {
          cameraRef.current.x += (edgeDx * EDGE_PAN_SPEED * pan) / cameraRef.current.zoom;
          cameraRef.current.y += (edgeDy * EDGE_PAN_SPEED * pan) / cameraRef.current.zoom;
        }
      }

      const cam = cameraRef.current;
      const dpr = currentDpr;
      const w = canvas.width;
      const h = canvas.height;
      // Logical (CSS pixel) dimensions for coordinate math
      const lw = w / dpr;
      const lh = h / dpr;
      const now = Date.now();
      // Server-corrected clock: everything compared against a server `Timestamp` (swarm
      // progress, production projection, arrival countdowns) reads this instead of `now`.
      // `now` itself stays the clock for animation phase (impacts, cosmetics, halos).
      const serverTime = serverNow();

      // The cinematic camera, when it is steering, places the camera for this frame. It
      // frames the part of the window a clip films, so a portrait clip is composed for
      // portrait even on a wide screen.
      const cine = cinematicRef.current;
      if (cine && cine.getMode().kind !== "manual") {
        const capture = captureRef.current;
        const view = capture ? centredCrop(lw, lh, aspectRatio(capture.aspect)) : { w: lw, h: lh };
        const framing = cine.frame({
          now: serverTime,
          cam,
          viewW: view.w,
          viewH: view.h,
          moments: () => {
            const d = getDerived();
            return collectMoments({ conn, owners: d, myIdentity, myGroup: d.myGroup, now: serverTime });
          },
          ownSwarmSince: (since) => newestOwnSwarm(conn, myIdentity, since),
        });
        if (framing) {
          cam.x = framing.x;
          cam.y = framing.y;
          cam.zoom = clampZoom(framing.zoom);
        }
      }
      // While filming, or while the director steers, the camera eases instead of jumping,
      // manual input included. Outside that, input moves it directly as always.
      const steering = !!cine && cine.getMode().kind !== "manual";
      if (steering || captureRef.current) {
        const t = performance.now();
        const prev = smoothRef.current;
        const next = prev
          ? smoothCamera(prev.state, {
              cam, absolute: steering, dtMs: Math.min(100, t - prev.at),
              viewW: lw, viewH: lh, clampZoom,
            })
          : startSmoothing(cam);
        smoothRef.current = { state: next, at: t };
        cam.x = next.shown.x;
        cam.y = next.shown.y;
        cam.zoom = next.shown.zoom;
      } else {
        smoothRef.current = null;
      }

      // Throttled chunk subscription update (~2/sec)
      if (!lastChunkUpdate || now - lastChunkUpdate > 500) {
        lastChunkUpdate = now;
        // Planet swarms draw at every zoom on the one map: as formations zoomed in, as lines
        // zoomed out, where an attack on you also needs its line and countdown ring.
        const includeSwarms = true;
        updateChunkSubscriptions(cam.x, cam.y, lw, lh, cam.zoom, includeSwarms);
      }

      // Clear
      ctx.fillStyle = MAP_BG;
      ctx.fillRect(0, 0, w, h);

      // Apply DPR scale so all drawing is in CSS pixel coordinates
      ctx.save();
      ctx.scale(dpr, dpr);

      // Grid
      ctx.save();
      ctx.translate(lw / 2, lh / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      const left = cam.x - lw / 2 / cam.zoom;
      const right = cam.x + lw / 2 / cam.zoom;
      const top = cam.y - lh / 2 / cam.zoom;
      const bottom = cam.y + lh / 2 / cam.zoom;
      // Shared by every segment cull this frame: swarm lines, automation lines, and the
      // zoomed-out map lines.
      const viewBox: ViewportBox = { left, right, top, bottom };

      // A small cross at every grid corner, heavier every ten cells, spaced out by powers
      // of two as the camera pulls back so the marks never crowd into a wash.
      drawGridMarks(ctx, viewBox, cam.zoom, GRID_UNIT);

      // Build player color map (cached in ref, rebuilt only when player table changes)
      const playerColors = playerColorsRef.current;
      const colourMode = colourModeRef.current;
      const pal = PALETTES[colourMode];
      // On the strategic map everything of yours is the relation "self" colour, so your
      // selection rings, marquee and drag lines are too, rather than your own hue.
      const strategicShown = relationColoursRef.current;
      const myColor = strategicShown ? pal.self : playerColors.get(myIdentity)?.color || ACCENT;
      const isZoomedOut = cam.zoom < ZOOMED_OUT_GRID_THRESHOLD;
      const reducedMotion = motionQuery?.matches ?? false;
      // Cosmetic skins draw up to 60 individually filled arcs per owned body and 25 per
      // swarm head. Between the zoomed-out threshold and this one the whole scene is
      // scaled down far enough that those arcs land on a pixel or two each, so a few
      // hundred owned bodies cost thousands of fills for detail nobody can resolve.
      const showCosmetics = cam.zoom >= COSMETIC_LOD_ZOOM;
      // The level gauge goes the same way one step further in: see PLANET_GAUGE_LOD_ZOOM.
      const showGauge = cam.zoom >= GAUGE_LOD_ZOOM;
      const lod: Lod = { gauge: showGauge, counts: cam.zoom >= COUNT_LOD_ZOOM };
      // Galaxy-cluster view: planets are neither streamed (see updateChunkSubscriptions)
      // nor drawn — only suns and black holes. Implies isZoomedOut (threshold is lower).
      const isGalaxyView = cam.zoom < GALAXY_VIEW_ZOOM;
      // Galaxy-disk view, one level further out: a galaxy is a single filled disk in the
      // colour of whoever holds its black hole, and nothing else draws but the grid.
      // Nothing streams here either, so the planet/sun/swarm caches are empty.
      const isDiskView = cam.zoom < GALAXY_DISK_ZOOM;
      const lines = linesShown(lineModeRef.current);
      // Collected by the world passes, drawn with the screen-space text after them, so the
      // pills and labels keep one size at every zoom.
      const automationBadges: Array<{ x: number; y: number; threshold: number; color: string }> = [];
      const swarmPills: Array<{ x: number; y: number; ux: number; uy: number; text: string; color: string; superProbes: boolean }> = [];
      const threats = new Map<string, { x: number; y: number; kind: BodyKind; remaining: number; etaMs: number; color: string }>();
      const blackHoleStatus: Array<{ x: number; y: number; text: string; amber: boolean }> = [];

      // Rebuild the cached clan/sun/planet aggregates only when a source table
      // has changed since the last frame (see the dirty-flag effect above).
      const derived = getDerived();

      // The Incoming and Idle counters, at most four times a second.
      if (now - lastAttentionAt > 250) {
        lastAttentionAt = now;
        const friendly = (hex: string | null | undefined) =>
          !!hex && isFriendly(strategicRelation(hex, myIdentity, derived.myGroup));
        const swarms: AttentionSwarm[] = [];
        for (const sw of conn.db.swarm.iter()) {
          if (friendly(hexOf(sw.ownerId)) || !friendly(swarmTargetOwner(sw, derived))) continue;
          const kind = swarmTargetKind(sw);
          const id = kind === "sun" ? sw.targetSunId : kind === "base" ? sw.targetBaseId
            : kind === "comet" ? sw.targetMeteoriteId : sw.targetPlanetId;
          swarms.push({
            senderFriendly: false, targetFriendly: true, arrivalMs: Number(sw.arrivalTime.toMillis()),
            target: { kind, id, x: sw.targetX, y: sw.targetY },
          });
        }
        for (const sw of conn.db.sun_swarm2.iter()) {
          if (friendly(hexOf(sw.ownerId)) || !friendly(sunSwarmTargetOwner(sw, derived))) continue;
          swarms.push({
            senderFriendly: false, targetFriendly: true, arrivalMs: Number(sw.arrivalTime.toMillis()),
            target: { kind: sw.targetBlackHole ? "blackhole" : "sun", id: sw.targetSunId, x: sw.targetX, y: sw.targetY },
          });
        }
        const next = { incoming: incomingAttention(swarms, serverTime), idle: idlePlanetsRef.current.snapshot() };
        if (!sameAttention(next, attentionRef.current)) {
          setAttention(next);
        }
        // The cycling targets can change even when their count stays the same.
        attentionRef.current = next;
      }

      // The self/ally/enemy classification shared by every pass that needs one: the
      // zoomed-in automation-link pass, the black-hole pass and the zoomed-out strategic/
      // logistics map. Anything not me and not in my clan, including unowned, is "enemy".
      const strategicRelationOf = (ownerHex: string | null | undefined): StrategicRelation =>
        strategicRelation(ownerHex, myIdentity, derived.myGroup);
      // The colour of a body owned by `ownerHex` (null: neutral), shared by every body the
      // zoomed-out map draws: relation colours on the strategic map, player colours on the
      // default and logistics maps.
      const mapOwnerColor = (ownerHex: string | null, neutralColor: string): string => {
        if (!ownerHex) return neutralColor;
        if (strategicShown) return strategicColor(strategicRelationOf(ownerHex), colourMode);
        if (ownerHex === myIdentity) return myColor;
        return playerColors.get(ownerHex)?.color || pal.alert;
      };
      const ownerColorOf = mapOwnerColor;

      // A body that changed hands in the last moment redraws its outline in the new owner's
      // colour, sweeping round from the side the swarm came in. Records are made by the row
      // callbacks (see capturesRef) and dropped here once they have played.
      const captures = capturesRef.current;
      for (const [key, c] of captures) if (now - c.start > 2000) captures.delete(key);
      const captureAt = (x: number, y: number, neutralColor: string): CaptureSweep | null => {
        const c = captures.get(`${x},${y}`);
        if (!c) return null;
        const progress = captureProgress(c.start, now);
        if (progress >= 1) return null;
        let fromAngle = -Math.PI / 2;
        for (const i of impactsRef.current) {
          if (i.x === x && i.y === y && Math.abs(i.start - c.start) < 1500) fromAngle = i.fromAngle;
        }
        return { oldColor: ownerColorOf(c.oldOwnerHex, neutralColor), progress, fromAngle };
      };
      // The colour an arrival is drawn in, and whether it reads as a hit: a swarm that just
      // took its target is a hit even though the target is now the sender's.
      const impactColor = (i: Impact): string => ownerColorOf(i.ownerHex, pal.alert);
      const impactIsHit = (i: Impact): boolean =>
        impactKind(i.friendly, captures.has(`${i.x},${i.y}`)) === "hit";

      // Zoomed out, every kind is a glyph of a fixed screen size, scaled down a little in the
      // galaxy view where the bodies sit closer than the glyphs are wide.
      const glyphScale = Math.max(0.45, Math.min(1, (GRID_UNIT * cam.zoom) / 13));
      // World units per glyph pixel.
      const glyphK = glyphScale / cam.zoom;
      const drawWorldGlyph = (px: number, py: number, kind: GlyphKind, color: string, ring?: string) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(glyphScale / cam.zoom, glyphScale / cam.zoom);
        drawGlyph(ctx, kind, 0, 0, color, ring);
        ctx.restore();
      };

      // Base radius discs: the tinted circle a base's field effects act inside. Suns grant no
      // tech any more, so they draw none. Batched per owner colour into a single Path2D and
      // filled once: nonzero winding unions an owner's circles, so two of their bases
      // overlapping read like one. Two different owners still layer.
      //
      // The sun body pass further down needs the culled set of suns with their owner
      // resolution, so collect it once here instead of walking the table twice.
      // The walk itself is the cost worth avoiding: the Command Center subscription can
      // put the whole sun table in the cache, far more rows than are ever on screen.
      const visibleSuns: Array<{
        sun: Sun; px: number; py: number; ownerHex: string; isMine: boolean; sunColor: string;
      }> = [];
      if (!isZoomedOut) {
        const discs: Array<{ x: number; y: number; r: number; color: string }> = [];
        const addDisc = (px: number, py: number, rPx: number, color: string) => {
          discs.push({ x: px, y: py, r: rPx, color });
        };

        const radiusPx = SUN_RADIUS * GRID_UNIT;
        for (const sun of conn.db.sun2.iter()) {
          const px = sun.positionX * GRID_UNIT;
          const py = sun.positionY * GRID_UNIT;

          // Viewport culling (include radius circle in check)
          if (px - radiusPx > right || px + radiusPx < left || py - radiusPx > bottom || py + radiusPx < top) continue;

          const isOwned = sun.ownerId != null;
          const ownerHex = isOwned ? hexOf(sun.ownerId!) : "";
          const isMine = identityIs(sun.ownerId, myIdentityKey);
          const sunColor = isMine ? myColor : isOwned ? (playerColors.get(ownerHex)?.color || pal.alert) : NEUTRAL_SUN;
          visibleSuns.push({ sun, px, py, ownerHex, isMine, sunColor });
        }

        // A base's disc is its effective radius: the radius step its owner has open.
        // Test hook in the style of `__diskLabels`: each base disc drawn, in grid units.
        const drawnBaseDiscs: { baseId: string; r: number }[] = [];
        for (const base of conn.db.base.iter()) {
          // A dormant base does nothing, so it draws no disc. Nor does one with nothing
          // (open) on its radius line.
          if (baseIsDormant(base)) continue;
          const reach = baseReach({ level: base.level, modules: baseEffectiveModules(derived, base) });
          if (reach <= 0) continue;
          const rPx = reach * GRID_UNIT;
          const px = base.positionX * GRID_UNIT;
          const py = base.positionY * GRID_UNIT;
          if (px - rPx > right || px + rPx < left || py - rPx > bottom || py + rPx < top) continue;
          drawnBaseDiscs.push({ baseId: base.baseId.toString(), r: reach });

          const isOwned = base.ownerId != null;
          const ownerHex = isOwned ? hexOf(base.ownerId!) : "";
          const color = identityIs(base.ownerId, myIdentityKey)
            ? myColor
            : isOwned ? (playerColors.get(ownerHex)?.color || pal.alert) : NEUTRAL_SUN;
          addDisc(px, py, rPx, color);
        }
        (window as unknown as { __baseDiscs?: typeof drawnBaseDiscs }).__baseDiscs = drawnBaseDiscs;

        drawInfluence(ctx, discs, cam.zoom);
      }

      // Black holes: one at each galaxy center — the contested top-tier garrison and
      // the win objective (collapse at BLACK_HOLE_COLLAPSE_THRESHOLD megaprobes).
      // Always subscribed, so they
      // render even when zoomed out.
      const seen = blackHolesSeenRef.current;
      const stillPresent = new Set<bigint>();
      // In strategic mode the zoomed-out map recolors owners by relation (self/ally/
      // enemy) rather than by player color, through the same resolver every other body
      // on that map uses.
      // Owner colour and garrison per galaxy, for the galaxy-disk pass below. Filled from
      // this loop rather than walked again there: the two want exactly the same colour,
      // including the strategic-mode recolouring, and the disk's countdown needs the same
      // garrison figures the label under a zoomed-in black hole reads.
      const bhByGalaxy = isDiskView
        ? new Map<bigint, { color: string; consumed: number; garrison: number }>()
        : null;
      for (const bh of conn.db.black_hole.iter()) {
        const px = bh.positionX * GRID_UNIT;
        const py = bh.positionY * GRID_UNIT;
        // Floor to a minimum screen size in cluster view so galaxy centers stay visible.
        const r = isGalaxyView
          ? Math.max(SUN_BODY_RADIUS_PX, (GALAXY_ENTITY_MIN_PX * 1.8) / cam.zoom)
          : SUN_BODY_RADIUS_PX;

        const ringColor = mapOwnerColor(hexOfOrNull(bh.ownerId), pal.neutralRing);
        bhByGalaxy?.set(bh.galaxyId, {
          color: ringColor,
          consumed: Number(bh.consumedMegaprobes),
          garrison: probesOf(bh),
        });

        // Remember it (last known position/color/garrison) so we can animate its
        // collapse once it vanishes from the table, and tell a self-destruction from a
        // player's win by the garrison it carried at that last sighting (see
        // collapseAnimsRef below). This has to run before the viewport cull below:
        // culling first would leave a black hole that scrolled off-screen with a stale
        // entry, and collapsing it would then implode at the wrong place.
        // Mutated in place — black_hole is subscribed world-wide, so allocating a
        // fresh object per galaxy per frame is a steady drip of garbage.
        stillPresent.add(bh.galaxyId);
        const prev = seen.get(bh.galaxyId);
        if (prev) {
          prev.x = px; prev.y = py; prev.r = r; prev.color = ringColor; prev.probeCount = probesOf(bh);
        } else {
          seen.set(bh.galaxyId, { x: px, y: py, r, color: ringColor, probeCount: probesOf(bh) });
        }

        // In the galaxy-disk view the black hole is not drawn — its owner colours the
        // whole galaxy disk instead. Only the drawing is skipped: the bookkeeping above
        // has to keep running, or `stillPresent` would come out empty and the collapse
        // detection below would implode every galaxy in the world at once.
        if (isDiskView) continue;

        // Cull against the void gradient, the widest thing the body draws.
        const reach = r * 2.7;
        if (px - reach > right || px + reach < left || py - reach > bottom || py + reach < top) continue;

        // The galaxy's clock, read once and shared by the body's motion below and the
        // countdown label after it, instead of the label repeating this same lookup on
        // its own. Shielded while the border refuses everything, capturable while the border
        // toll has not yet decayed to zero, unstable once the instability clock has run out,
        // stable in between — exclusive and exhaustive, so this always lands on exactly one.
        //
        // A missing galaxy row fails CLOSED at UNREACHABLE_LOSS_PCT, the same guess
        // `galaxyLossPct` makes: the client subscribes to the whole table, so this is a row
        // that has not arrived rather than a galaxy that does not exist, and drawing it as
        // freely reachable is the worse of the two.
        const galaxy = conn.db.galaxy.galaxyId.find(bh.galaxyId);
        const ageMs = galaxy ? serverTime - Number(galaxy.createdAt.toMillis()) : 0;
        const clock = blackHoleClock(ageMs, galaxy?.crossLossPct ?? UNREACHABLE_LOSS_PCT);
        const { unstableFor, phase } = clock;
        const unstable = phase === "unstable";

        if (isZoomedOut) {
          drawWorldGlyph(px, py, "blackhole", ringColor, unstable ? pal.meteorite : ringColor);
        } else {
          const speed = phase === "shielded"
            ? BH_SPEED_SHIELDED
            : unstable ? unstableRingSpeed(unstableFor, BH_UNSTABLE_RAMP_MS, BH_SPEED_UNSTABLE_MAX) : 1;
          drawBlackHole(ctx, {
            x: px, y: py, color: ringColor, ringColor: unstable ? pal.meteorite : ringColor, phase, speed,
            count: fmtRef.current.compact(probesOf(bh)), shield: ACCENT,
          }, cam.zoom, lod, now, reducedMotion);
          // The galaxy's clock in one line under it: shielded, toll, or the countdown to
          // instability and then to an empty garrison. Only the last is amber.
          if (galaxy) {
            blackHoleStatus.push({
              x: px, y: py, amber: unstable,
              text: blackHoleStatusLabel(clock, Number(bh.consumedMegaprobes), probesOf(bh)),
            });
          }
        }
      }

      // A black hole that was here last frame and is gone now → it collapsed. Spawn an
      // implosion animation at its last known spot. Whether that plays as a win or a
      // loss is decided here, once, from the garrison it last carried: self-destruction
      // empties the garrison before removing the galaxy (see
      // `consume_unstable_black_holes`), so only a player's collapse — which requires
      // BLACK_HOLE_COLLAPSE_THRESHOLD megaprobes to even attempt — can still show that
      // many at the moment it vanishes.
      for (const [galaxyId, info] of seen) {
        if (!stillPresent.has(galaxyId)) {
          const { x, y, r, color } = info;
          collapseAnimsRef.current.push({
            x, y, r, color, start: now,
            outcome: info.probeCount >= BLACK_HOLE_COLLAPSE_THRESHOLD ? "victory" : "loss",
          });
          seen.delete(galaxyId);
        }
      }

      // The countdowns the disk pass below draws, for `window.__diskLabels`: a test hook in
      // the same style as `__linkDraws` further down, since canvas text is otherwise
      // unobservable from a Playwright test. Rebuilt every frame, including the frames that
      // draw no disks at all, so a stale list cannot outlive the view that made it.
      const drawnDiskLabels: string[] = [];
      // The galaxy names the disk pass draws, for `window.__diskNames`.
      const drawnDiskNames: string[] = [];

      // Galaxy-disk view: one filled disk per galaxy at the true galaxy radius, in the
      // colour of whoever holds its black hole. A galaxy with no black_hole row has been
      // collapsed and is not drawn at all — an empty patch of grid is what a collapsed
      // galaxy looks like from out here. Drawn before the implosions below so a collapse
      // in progress plays on top of the disk it is destroying.
      if (bhByGalaxy) {
        const diskR = GALAXY_RADIUS * GRID_UNIT;
        // The countdown in the middle of a disk is the same line a zoomed-in black hole
        // carries under its garrison count. Sized as a fraction of the disk on screen so
        // it keeps its proportions as the disks shrink, and dropped entirely once that
        // lands under a few pixels, where it would be a smudge rather than a number.
        // Measured in screen pixels and drawn under a counter-scale rather than as a
        // world-space font: at this zoom the equivalent world size runs into five figures,
        // past where a browser will still honour a font-size.
        const diskLabelPx = diskR * cam.zoom * GALAXY_DISK_LABEL_FRAC;
        const diskLabels = diskLabelPx >= GALAXY_DISK_LABEL_MIN_PX;
        const diskLabelFont = `${diskLabelPx}px ${FONT_FAMILY}`;
        for (const g of conn.db.galaxy.iter()) {
          const bhInfo = bhByGalaxy.get(g.galaxyId);
          if (!bhInfo) continue;
          const color = bhInfo.color;
          const cx = g.centerX * GRID_UNIT;
          const cy = g.centerY * GRID_UNIT;
          if (cx - diskR > right || cx + diskR < left || cy - diskR > bottom || cy + diskR < top) continue;

          ctx.save();
          // Neutral galaxies sit back so the owned ones read first.
          ctx.globalAlpha = color === pal.neutralRing ? 0.35 : 0.7;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(cx, cy, diskR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Mark the rim of a galaxy that either cannot be invaded yet or is running out of
          // time, since nothing else draws at this zoom level to say so. Cyan while its
          // border still refuses everything, amber once its black hole has turned unstable.
          //
          // Off the phase, not the age: the world keeps one galaxy that was created with no
          // shield, and ringing that one cyan would advertise the single galaxy anyone can
          // invade at full strength as the one nobody can touch.
          const ageMs = serverTime - Number(g.createdAt.toMillis());
          const clock = blackHoleClock(ageMs, g.crossLossPct);
          const rim = clock.phase === "shielded"
            ? ACCENT
            : clock.phase === "unstable"
              ? pal.meteorite
              : null;
          if (rim) {
            ctx.save();
            ctx.globalAlpha = 0.5 + 0.35 * Math.sin(now * 0.004);
            ctx.strokeStyle = rim;
            ctx.lineWidth = 3 / cam.zoom;
            ctx.beginPath();
            ctx.arc(cx, cy, diskR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // The countdown itself, centred on the disk. The disk is already painted in the
          // owner's colour, so the text takes the colour of the deadline instead: cyan
          // while shielded, amber once unstable, white for the toll and the wait before
          // it.
          if (diskLabels) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.scale(1 / cam.zoom, 1 / cam.zoom);
            ctx.font = diskLabelFont;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = clock.phase === "shielded"
              ? ACCENT
              : clock.phase === "unstable" ? pal.meteorite : WHITE;
            const label = blackHoleStatusLabel(clock, bhInfo.consumed, bhInfo.garrison);
            ctx.fillText(label, 0, 0);
            // The galaxy's name is its black hole's, one line above the countdown.
            const galaxyName = bodyNameOf(conn, "blackhole", g.galaxyId);
            if (galaxyName) {
              ctx.fillStyle = WHITE;
              ctx.fillText(galaxyName, 0, -diskLabelPx * 1.3);
              drawnDiskNames.push(galaxyName);
            }
            ctx.restore();
            drawnDiskLabels.push(label);
          }
        }
      }
      // Fleets moving between galaxies, or to a base in the void: one line per route, over
      // the disks, laid out by `routeLines` (rim trimming, the two-way shift, dropping a route
      // whose target is gone). Each row carries its sender and the target's holder, so the
      // line takes the sender's colour and the strength of a swarm line on the zoomed-out map,
      // quietest first, with the attack chevron at its tip. It follows the same line toggle.
      const drawnRoutes: Array<[number, number, number, number]> = [];
      const drawnRouteStyles: string[] = [];
      if (isDiskView && lines.swarmTrails) {
        const centres = new Set<string>();
        for (const g of conn.db.galaxy.iter()) centres.add(`${g.centerX},${g.centerY}`);
        const routes = routeLines(conn.db.galaxyRoute.iter(), centres, derived.baseByPos, {
          gridUnit: GRID_UNIT,
          rimRadius: GALAXY_RADIUS * GRID_UNIT,
          pairGap: 4 / cam.zoom,
          head: SWARM_CHEVRON_PX / cam.zoom,
        });
        const layers: Record<SwarmTier, Map<string, typeof routes>> = {
          others: new Map(), supply: new Map(), outgoing: new Map(), incoming: new Map(),
        };
        for (const entry of routes) {
          const l = entry.line;
          if (!segmentIntersectsViewport(l.sx, l.sy, l.tx, l.ty, viewBox)) continue;
          const ownerHex = hexOf(entry.route.ownerId);
          const targetHex = hexOfOrNull(entry.route.targetOwner);
          // A row from before routes carried a sender reads the zero identity until the next
          // maintenance tick replaces it: drawn grey and quiet, as every route used to be.
          const unknownSender = ownerHex === ZERO_HEX;
          const tier = unknownSender ? "others" : swarmTier(
            isFriendly(strategicRelationOf(ownerHex)),
            targetHex !== null && isFriendly(strategicRelationOf(targetHex)),
          );
          const color = unknownSender ? pal.neutralRing
            : tier === "incoming" && strategicShown ? pal.enemy : mapOwnerColor(ownerHex, pal.alert);
          let list = layers[tier].get(color);
          if (!list) layers[tier].set(color, (list = []));
          list.push(entry);
        }
        ctx.save();
        ctx.lineCap = "butt";
        ctx.lineJoin = "round";
        for (const tier of SWARM_TIERS) {
          const [width, alpha] = SWARM_TIER_STYLE[tier];
          ctx.lineWidth = width / cam.zoom;
          for (const [color, list] of layers[tier]) {
            ctx.strokeStyle = withAlpha(color, alpha);
            ctx.beginPath();
            for (const { route: r, line: l } of list) {
              ctx.moveTo(l.sx, l.sy);
              ctx.lineTo(l.tx, l.ty);
              traceChevron(ctx, l.tx, l.ty, l.ux, l.uy, l.head);
              drawnRoutes.push([r.fromX, r.fromY, r.toX, r.toY]);
              drawnRouteStyles.push(`${tier} ${color}`);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      // Test hooks in the style of `__diskLabels`: each route drawn, in grid units, and in
      // the same order its tier and colour as `"<tier> <colour>"`.
      (window as unknown as { __routeLines?: Array<[number, number, number, number]> }).__routeLines = drawnRoutes;
      (window as unknown as { __routeStyles?: string[] }).__routeStyles = drawnRouteStyles;
      (window as unknown as { __diskLabels?: string[] }).__diskLabels = drawnDiskLabels;
      (window as unknown as { __diskNames?: string[] }).__diskNames = drawnDiskNames;

      // Arrival shockwaves expire on a wall clock, so they are pruned at every zoom
      // level: the draw passes below only run zoomed in, and a list that is only
      // cleaned while it is being drawn would still be holding the landings from
      // before you zoomed out.
      pruneImpacts(impactsRef.current, now);

      // Collapses still playing: the rings rush in, the horizon closes, and a player's win
      // sends one white ring out. A galaxy that ran dry plays the first two in grey and
      // stops there: nobody won it.
      if (collapseAnimsRef.current.length > 0) {
        const anims = collapseAnimsRef.current;
        for (let i = anims.length - 1; i >= 0; i--) {
          const a = anims[i];
          const t = now - a.start;
          if (t >= COLLAPSE_MS) { anims.splice(i, 1); continue; }
          const reach = a.r * 5;
          if (a.x - reach > right || a.x + reach < left || a.y - reach > bottom || a.y + reach < top) continue;
          const victory = a.outcome === "victory";
          drawCollapse(ctx, a.x, a.y, victory ? a.color : pal.neutralRing, t, victory, cam.zoom);
        }
      }

      if (!isZoomedOut) {
      // playerUpgrades and friendly suns come from the cached `derived`
      // aggregates built once per change above (not rebuilt every frame).

      // Both tech-priced numbers the planet pass needs: the production interval behind the
      // clock arc, and the upgrade cost behind the affordable ring. Same pricing as
      // `effectiveStats` and `effectiveUpgradeCost`, taking an owner hex and a position
      // rather than a planet row because the draw pass has already destructured both.
      const getPlanetTechNumbers = (
        ownerHex: string,
        planetX: number,
        planetY: number,
        level: number,
      ): { interval: number; upgradeCost: number } => {
        return {
          interval: productionInterval(derived, ownerHex, planetX, planetY, level),
          upgradeCost: upgradeCostAtTerraforming(upgradeCost(level), levelsOf(derived, ownerHex).terraforming),
        };
      };


      // Arrivals: a ring out for a hit, a ring in for a reinforcement, in the sender's
      // colour. The floating number is drawn with the screen-space text further down.
      for (const impact of impactsRef.current) {
        const reach = impactReach(impact.r);
        if (impact.x - reach > right || impact.x + reach < left) continue;
        if (impact.y - reach > bottom || impact.y + reach < top) continue;
        const t = now - impact.start;
        if (impactIsHit(impact)) drawHitRing(ctx, impact.x, impact.y, impact.r, impactColor(impact), t, cam.zoom);
        else drawReinforceRing(ctx, impact.x, impact.y, impact.r, impactColor(impact), t, cam.zoom);
      }

      // Draw bases. Their own pass, because a base is not a planet row: its garrison is in
      // super-probes and it has no galaxy. The hexagon outline is what separates one from a
      // planet at a glance, and the fittings around it show what it has built. The count at
      // the centre and the dim level number match a planet on purpose, so
      // a base reads as a kind of body rather than a different kind of thing. Ownership
      // still reads through the colour. A neutral base (a released player's, running down)
      // gets the amber treatment a meteorite gets; a dormant one keeps its owner's colour.
      // Both get a dashed ring, which is the whole signal for "this base is not working":
      // no text label, exactly as a neutral planet carries no caption of its own.
      // The Warp Gate network: a faint line from each of your supplied gates to the nearest
      // other friendly gate, so the network reads on the map. A handful of rows at most.
      {
        const gates = friendlyGates(conn.db.base.iter(), derived.myGroup, serverNow(), derived);
        ctx.save();
        ctx.strokeStyle = myColor;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        for (const g of gates) {
          if (g.ownerHex !== myIdentity) continue;
          let nearest: FriendlyGate | null = null;
          let best = Infinity;
          for (const o of gates) {
            if (o.id === g.id) continue;
            const d = (o.x - g.x) ** 2 + (o.y - g.y) ** 2;
            if (d < best) { best = d; nearest = o; }
          }
          if (!nearest) continue;
          const [ax, ay, bx, by] = [g.x * GRID_UNIT, g.y * GRID_UNIT, nearest.x * GRID_UNIT, nearest.y * GRID_UNIT];
          if (Math.max(ax, bx) < left || Math.min(ax, bx) > right || Math.max(ay, by) < top || Math.min(ay, by) > bottom) continue;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Test hook in the style of `__mapBaseDraws`: per on-screen base, the lines whose
      // modules were drawn and the slot pips' states, both unreadable off the canvas.
      const drawnBases: { id: string; lines: string[]; slots: SlotState[] | null }[] = [];
      {
        const reach = outerRadius("base");
        for (const base of conn.db.base.iter()) {
          const px = base.positionX * GRID_UNIT;
          const py = base.positionY * GRID_UNIT;
          if (px + reach < left || px - reach > right || py + reach < top || py - reach > bottom) continue;
          const ownerHex = hexOfOrNull(base.ownerId);
          // A neutral base keeps the warning colour it shares with meteorites.
          const color = ownerColorOf(ownerHex, pal.meteorite);
          const fit = decodeFit(base.modules);
          const states = slotStates(base.level, fit ? totalSlotsUsed(fit, base.extraModules) : base.level);
          drawnBases.push({
            id: base.baseId.toString(),
            lines: fit ? BASE_LINES.filter((l) => fit[l] > 0) : [],
            slots: showGauge ? states : null,
          });
          // The garrison, counted down live from the last settle, which the server only
          // writes when something happens to the base.
          drawBase(ctx, {
            x: px, y: py, color,
            idle: ownerHex === null || baseIsDormant(base),
            shapes: fit ? fitShapes(fit, base.extraModules) : [],
            pips: states,
            count: fmtRef.current.compact(baseSuperprobesNow(base, serverNow())),
            capture: captureAt(px, py, pal.meteorite),
          }, cam.zoom, lod);
        }
      }
      (window as unknown as { __baseDraws?: typeof drawnBases }).__baseDraws = drawnBases;

      // Draw planets
      const r = PLANET_RADIUS;
      const autoAttackSources = attackAutoRef.current;
      const autoUpgradePlanets = upgradeAutoRef.current;
      const cullR = showCosmetics ? r + COSMETIC_BODY_REACH : outerRadius("planet");
      for (const planet of planetIndexRef.current.inBounds(
        (left - cullR) / GRID_UNIT, (top - cullR) / GRID_UNIT,
        (right + cullR) / GRID_UNIT, (bottom + cullR) / GRID_UNIT,
      )) {
        const px = planet.positionX * GRID_UNIT;
        const py = planet.positionY * GRID_UNIT;

        // Viewport culling: skip planets entirely off-screen. With cosmetics on, a planet
        // just past the edge still has particles on screen, so it is kept by its reach.
        if (px + cullR < left || px - cullR > right || py + cullR < top || py - cullR > bottom) continue;

        const isOwned = planet.ownerId != null;
        // Resolve the owner hex once and reuse it for the mine-check, colour lookup, and
        // lazy-production owner key below.
        const ownerHex = isOwned ? hexOf(planet.ownerId!) : "";
        const isMine = isOwned && ownerHex === myIdentity;
        const ringColor = isOwned ? ownerColorOf(ownerHex, pal.neutralRing) : pal.neutralRing;

        // Compute client-side lazy production (ownerHex resolved once above).
        const techNumbers = isOwned
          ? getPlanetTechNumbers(ownerHex, planet.positionX, planet.positionY, planet.level)
          : { interval: PRODUCTION_INTERVAL_MS, upgradeCost: upgradeCost(planet.level) };
        const interval = techNumbers.interval;
        const rate = productionPerTick(planet.level);
        const lastTickMs = Number(planet.lastUpdateTick.toMillis());
        const elapsedMs = Math.max(0, serverTime - lastTickMs);
        const displayProbes = computeProbes(probesOf(planet), planet.level, isOwned, elapsedMs, interval, rate);

        const upgradeReady = isMine && planet.level < MAX_LEVEL && displayProbes >= techNumbers.upgradeCost;
        const autoUpgrade = isMine && autoUpgradePlanets.has(planet.planetId);
        drawPlanet(ctx, {
          x: px, y: py, color: ringColor, owned: isOwned,
          neutralFill: pal.neutralFill, neutralText: pal.neutralText,
          level: planet.level,
          count: fmtRef.current.compact(displayProbes),
          production: isOwned ? computeProductionFraction(elapsedMs, interval) : null,
          // The next level segment pulses while the upgrade is affordable.
          upgradePulse: upgradeReady ? (reducedMotion ? 1 : 0.5 + 0.5 * Math.sin(now / 320)) : null,
          autoUpgrade,
          idle: isMine && planetIsIdle(autoAttackSources.has(planet.planetId), autoUpgrade, planet.level),
          capture: captureAt(px, py, pal.neutralRing),
        }, cam.zoom, lod, levelBatch);

        // Owner's cosmetic animation (owned skin; rendered for all viewers)
        if (isOwned && showCosmetics) {
          const owner = playerColors.get(ownerHex);
          const drawBody = getAnimation(owner?.animation ?? 0).drawBody;
          if (drawBody) {
            withParticleEffect(ctx, owner?.particleEffect ?? 0, ringColor, now, (sink, t) =>
              drawBody(sink, px, py, r, displayProbes, t),
            );
          }
        }
      }

      // Meteorites: an irregular rock outline, the one body that is not geometric, with its
      // hour as twelve five-minute segments and the time left under it.
      for (const comet of derived.meteoriteById.values()) {
        const px = comet.positionX * GRID_UNIT;
        const py = comet.positionY * GRID_UNIT;
        const reach = outerRadius("comet") + 20;
        if (px + reach < left || px - reach > right || py + reach < top || py - reach > bottom) continue;
        const ownerHex = hexOfOrNull(comet.ownerId);
        const remainingMs = Math.max(0, Number(comet.expiresAt.toMillis()) - serverTime);
        drawMeteorite(ctx, {
          x: px, y: py,
          seed: seedOf("meteorite", comet.positionX, comet.positionY),
          ownerColor: ownerHex === null ? null : ownerColorOf(ownerHex, pal.meteorite),
          amber: pal.meteorite,
          neutralText: pal.neutralText,
          // The garrison. A meteorite produces nothing, so this needs no lazy projection.
          count: fmtRef.current.compact(probesOf(comet)),
          remaining: Math.min(1, remainingMs / METEORITE_LIFETIME_MS),
          capture: captureAt(px, py, pal.meteorite),
        }, cam.zoom, lod);
        if (showGauge) {
          ctx.fillStyle = pal.meteorite;
          ctx.font = METEORITE_TIMER_FONT;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillText(formatTravelTime(remainingMs), px, py + outerRadius("comet") + 6);
        }
      }

      // The level rings: one stroke per colour for the lit segments and one for the unlit.
      levelBatch.flush(ctx, LEVEL_RING_WIDTH, SEGMENT_UNLIT_ALPHA);

      // Test hook, in the style of `__impactCount`: a canvas draw is otherwise
      // unobservable from a Playwright test. Written once below, after every dash and
      // swarm pass for this frame has had a chance to count into it.
      let linkDashDraws = 0;
      let linkSwarmDraws = 0;
      let linkRouteDraws = 0;
      swarmHeadTargets.length = 0;
      const dotCap = formationDotCap(lastSwarmHeads);
      // Test hook: the smallest progress fed to a swarm head this frame. A negative value
      // is the head sitting on the far side of its source planet — see serverClock.ts.
      let minSwarmProgress = Infinity;

      // Standing automations, yours and your clan's: dotted lines crawling from source to
      // target, batched per colour, with the threshold in a badge at the midpoint (drawn with
      // the screen-space text). A link stays drawn as long as either end is on screen, so it
      // walks the automation tables rather than riding on the planet pass. It also stays
      // drawn while a swarm flies the same route: the badge is what says the route repeats.
      if (lines.automations) {
        const byColor = new Map<string, Array<{ sx: number; sy: number; ex: number; ey: number }>>();
        const addLink = (
          ownerHex: string, gx0: number, gy0: number, srcKind: BodyKind,
          gx1: number, gy1: number, tgtKind: BodyKind, threshold: number,
        ) => {
          const sx = gx0 * GRID_UNIT, sy = gy0 * GRID_UNIT;
          const tx = gx1 * GRID_UNIT, ty = gy1 * GRID_UNIT;
          if (!segmentIntersectsViewport(sx, sy, tx, ty, viewBox)) return;
          const d = Math.hypot(tx - sx, ty - sy);
          const a = edgeRadius(srcKind), b = edgeRadius(tgtKind);
          if (d <= a + b) return;
          const ux = (tx - sx) / d, uy = (ty - sy) / d;
          const color = ownerColorOf(ownerHex, pal.alert);
          let list = byColor.get(color);
          if (!list) byColor.set(color, (list = []));
          const link = { sx: sx + ux * a, sy: sy + uy * a, ex: tx - ux * b, ey: ty - uy * b };
          list.push(link);
          automationBadges.push({ x: (link.sx + link.ex) / 2, y: (link.sy + link.ey) / 2, threshold, color });
          linkDashDraws++;
        };

        for (const a of conn.db.attack_automation.iter()) {
          const ownerHex = hexOf(a.ownerId);
          if (!isFriendly(strategicRelationOf(ownerHex))) continue;
          const src = derived.planetById.get(a.sourcePlanetId);
          if (!src) continue;
          // A planet can relay to a planet, a sun or a base; exactly one target id is set.
          const tgt = automationTargetPos(a, derived);
          if (!tgt) continue;
          const tgtKind: BodyKind = a.targetSunId !== 0n ? "sun" : a.targetBaseId !== 0n ? "base" : "planet";
          addLink(ownerHex, src.x, src.y, "planet", tgt.x, tgt.y, tgtKind, a.threshold);
        }

        for (const a of conn.db.sun_attack_automation.iter()) {
          const ownerHex = hexOf(a.ownerId);
          if (!isFriendly(strategicRelationOf(ownerHex))) continue;
          const src = derived.sunById.get(a.sourceSunId);
          if (!src) continue;
          // `targetSunId` holds a GALAXY id on a black-hole relay, not a sun id: the two are
          // independent auto_inc sequences, so it resolves through `blackHoleById`.
          if (a.targetBlackHole) {
            const bh = derived.blackHoleById.get(a.targetSunId);
            if (!bh) continue;
            addLink(ownerHex, src.x, src.y, "sun", bh.positionX, bh.positionY, "blackhole", a.threshold);
          } else {
            const tgt = derived.sunById.get(a.targetSunId);
            if (!tgt) continue;
            addLink(ownerHex, src.x, src.y, "sun", tgt.x, tgt.y, "sun", a.threshold);
          }
        }

        for (const a of conn.db.base_relay_automation.iter()) {
          const ownerHex = hexOf(a.ownerId);
          if (!isFriendly(strategicRelationOf(ownerHex))) continue;
          const src = derived.baseById.get(a.sourceBaseId);
          const tgt = derived.baseById.get(a.targetBaseId);
          if (!src || !tgt) continue;
          addLink(ownerHex, src.positionX, src.positionY, "base", tgt.positionX, tgt.positionY, "base", a.threshold);
        }

        for (const [color, list] of byColor) drawAutomationLines(ctx, list, color, cam.zoom, now, reducedMotion);
      }

      // Swarms in flight. The route ahead of a swarm is drawn and the part behind it is a
      // hairline; the swarm itself is a small formation with its count in a pill (drawn
      // with the screen-space text). A fight between two other players draws faint. A
      // hostile swarm aimed at you or a clan member also puts a countdown ring on its target.
      const drawSwarm = (
        sourceX: number, sourceY: number, targetX: number, targetY: number,
        launchTime: bigint, arrivalTime: bigint, probeCount: number, ownerId: string,
        srcKind: BodyKind, tgtKind: BodyKind, targetOwner: string | null | undefined,
        isSuper = false,
      ) => {
        const sx0 = sourceX * GRID_UNIT;
        const sy0 = sourceY * GRID_UNIT;
        const tx = targetX * GRID_UNIT;
        const ty = targetY * GRID_UNIT;

        // Exact segment cull, so a long line that merely crosses the screen still draws.
        // The margin covers the formation trailing the head.
        if (!segmentIntersectsViewport(sx0, sy0, tx, ty, viewBox, 30)) return;
        linkSwarmDraws++;

        const launchMs = Number(launchTime);
        const arrivalMs = Number(arrivalTime);
        const progress = computeSwarmProgress(launchMs, arrivalMs, serverTime);
        if (progress < minSwarmProgress) minSwarmProgress = progress;

        const color = ownerColorOf(ownerId, pal.alert);
        const senderFriendly = isFriendly(strategicRelationOf(ownerId));
        const targetFriendly = !!targetOwner && isFriendly(strategicRelationOf(targetOwner));
        const incoming = !senderFriendly && targetFriendly;

        // The route runs between the bodies' edges, not their centres.
        const d = Math.hypot(tx - sx0, ty - sy0) || 1;
        const ux = (tx - sx0) / d, uy = (ty - sy0) / d;
        const a = Math.min(edgeRadius(srcKind), d / 3);
        const b = Math.min(edgeRadius(tgtKind), d / 3);
        const sw: SwarmDraw = {
          sx: sx0 + ux * a, sy: sy0 + uy * a, ex: tx - ux * b, ey: ty - uy * b,
          progress: Math.max(0, Math.min(1, progress)),
          color,
          superProbes: isSuper,
          count: probeCount,
          seed: seedOf(sourceX, sourceY, targetX, targetY, launchMs),
          quiet: !senderFriendly && !targetFriendly,
        };
        // The Lines toggle hides every route, attacks on you included: in a mass attack those
        // routes bury the planets under them. The countdown ring on the target stays.
        if (lines.swarmTrails) { drawSwarmRoute(ctx, sw, cam.zoom); linkRouteDraws++; }
        const head = swarmHead(sw);
        // The route can cross the screen while the swarm itself is off it; its formation is
        // most of the layer's cost in a busy view, so it is only drawn when it can show.
        const reach = FORMATION_REACH * formationScale(cam.zoom);
        if (
          head.x >= viewBox.left - reach && head.x <= viewBox.right + reach &&
          head.y >= viewBox.top - reach && head.y <= viewBox.bottom + reach
        ) {
          drawSwarmHead(ctx, sw, cam.zoom, now, reducedMotion, dotCap);
          swarmHeadTargets.push(targetX, targetY);
        }
        if (cam.zoom >= PILL_LOD_ZOOM) {
          swarmPills.push({
            x: head.x, y: head.y, ux: head.ux, uy: head.uy,
            text: fmtRef.current.compact(probeCount), color, superProbes: isSuper,
          });
        }
        if (incoming) {
          const key = `${targetX},${targetY}`;
          const remaining = remainingFraction(launchMs, arrivalMs, serverTime);
          const prev = threats.get(key);
          if (!prev || remaining < prev.remaining) {
            threats.set(key, {
              x: tx, y: ty, kind: tgtKind, remaining,
              etaMs: Math.max(0, arrivalMs - serverTime),
              color: strategicShown ? pal.enemy : color,
            });
          }
        }

        // Owner's cosmetic animation (owned skin; rendered for all viewers). Culled on the
        // head, not the line: a swarm whose line crosses the view can have its head, and so
        // its cosmetic, well off screen.
        const owner = showCosmetics ? playerColors.get(ownerId) : undefined;
        const drawTransit = owner ? getAnimation(owner.animation).drawTransit : undefined;
        if (
          owner && drawTransit &&
          head.x + COSMETIC_TRANSIT_REACH >= left && head.x - COSMETIC_TRANSIT_REACH <= right &&
          head.y + COSMETIC_TRANSIT_REACH >= top && head.y - COSMETIC_TRANSIT_REACH <= bottom
        ) {
          const travelAngle = Math.atan2(ty - sy0, tx - sx0);
          withParticleEffect(ctx, owner.particleEffect, color, now, (sink, t) =>
            drawTransit(sink, head.x, head.y, probeCount, t, isSuper, travelAngle),
          );
        }
      };

      // Planet swarms, on top of the planets.
      for (const swarm of conn.db.swarm.iter()) {
        drawSwarm(
          swarm.sourceX, swarm.sourceY, swarm.targetX, swarm.targetY,
          swarm.launchTime.toMillis(), swarm.arrivalTime.toMillis(),
          probesOf(swarm), hexOf(swarm.ownerId),
          "planet", swarmTargetKind(swarm), swarmTargetOwner(swarm, derived),
        );
      }

      // Suns: a disc in the owner's colour with rays turning once every 90 s, the count
      // knocked out of it. Iterates the culled set the influence pass collected.
      for (const { sun, px, py, ownerHex, sunColor } of visibleSuns) {
        const isOwned = sun.ownerId != null;
        // Super-probe garrison (combat-fed; no auto-production, so no interpolation).
        const displayProbes = probesOf(sun);
        drawSun(ctx, {
          x: px, y: py, color: sunColor,
          count: fmtRef.current.compact(displayProbes),
          capture: captureAt(px, py, NEUTRAL_SUN),
        }, cam.zoom, lod, now, reducedMotion);

        // Owner's cosmetic animation (owned skin; rendered for all viewers)
        if (isOwned && showCosmetics) {
          const owner = playerColors.get(ownerHex);
          const drawBody = getAnimation(owner?.animation ?? 0).drawBody;
          if (drawBody) {
            withParticleEffect(ctx, owner?.particleEffect ?? 0, sunColor, now, (sink, t) =>
              drawBody(sink, px, py, SUN_BODY_RADIUS_PX, displayProbes, t),
            );
          }
        }
      }

      // Sun swarms: super-probes from a sun or a Shipyard, at a sun or a black hole.
      for (const swarm of conn.db.sun_swarm2.iter()) {
        drawSwarm(
          swarm.sourceX, swarm.sourceY, swarm.targetX, swarm.targetY,
          swarm.launchTime.toMillis(), swarm.arrivalTime.toMillis(),
          probesOf(swarm), hexOf(swarm.ownerId),
          "sun", swarm.targetBlackHole ? "blackhole" : "sun", sunSwarmTargetOwner(swarm, derived), true,
        );
      }

      // Threat countdowns: one ring per body under attack, emptying until the first hostile
      // swarm lands. The time itself is drawn with the screen-space text.
      for (const t of threats.values()) {
        drawThreatRing(ctx, t.x, t.y, outerRadius(t.kind), t.remaining, t.color, cam.zoom);
      }
      // Test hook in the style of `__mapBaseDraws`: the grid cells carrying a countdown ring.
      (window as unknown as { __threatRings?: string[] }).__threatRings =
        [...threats.values()].map((t) => `${t.x / GRID_UNIT},${t.y / GRID_UNIT}`);

      // Quest guide: a ring and a pointer on the body the current quest wants, and for the
      // gather quest a dashed line from where to send; an arrow at the screen edge when the
      // body is off screen. Only zoomed in, where the bodies are.
      if (now - lastGuideUpdate > 500) {
        lastGuideUpdate = now;
        // Read off the table here rather than from React state: at most five rows, and the
        // marker then cannot lag the quest it is drawn for.
        const kind = questProgress(
          [...conn.db.player_quest2.iter()]
            .filter((q) => hexOf(q.playerId) === myIdentity)
            .map((q) => q.questKind),
        ).current?.kind;
        guideKind = kind;
        guide = null;
        if (kind !== undefined) {
          const bodies: GuideBody[] = [];
          const ownerOf = (id: Parameters<typeof hexOfOrNull>[0]): GuideBody["owner"] => {
            const hex = hexOfOrNull(id);
            return hex === null ? "neutral" : hex === myIdentity ? "mine" : "other";
          };
          for (const p of conn.db.planet.iter()) {
            bodies.push({ kind: "planet", id: p.planetId, x: p.positionX, y: p.positionY, owner: ownerOf(p.ownerId), probes: probesOf(p) });
          }
          for (const sun of conn.db.sun2.iter()) {
            bodies.push({ kind: "sun", id: sun.sunId, x: sun.positionX, y: sun.positionY, owner: ownerOf(sun.ownerId), probes: probesOf(sun) });
          }
          guide = questTarget(kind, bodies);
        }
        // Where the first-send coach mark points: the source planet, on screen.
        {
          const src = guideKind === QUEST_CONQUER_PLANET && !isZoomedOut ? guide?.source : undefined;
          const toScreen = (b: { x: number; y: number }) => ({
            x: Math.round(window.innerWidth / 2 + (b.x * GRID_UNIT - cam.x) * cam.zoom),
            y: Math.round(window.innerHeight / 2 + (b.y * GRID_UNIT - cam.y) * cam.zoom),
          });
          const next = src && guide
            ? (() => {
                const a = toScreen(src);
                const t = toScreen(guide.target);
                return { x: a.x, y: a.y, r: Math.round(PLANET_RADIUS * cam.zoom), tx: t.x, ty: t.y };
              })()
            : null;
          setFirstSendAnchor((prev) =>
            prev === next ||
            (prev && next && prev.x === next.x && prev.y === next.y && prev.r === next.r && prev.tx === next.tx && prev.ty === next.ty)
              ? prev
              : next,
          );
        }
        // Test hook, like `__linkDraws` below: the marker is canvas-only otherwise.
        (window as unknown as { __questGuide?: unknown }).__questGuide = guide && {
          kind: guide.target.kind,
          id: String(guide.target.id),
          sourceId: guide.source ? String(guide.source.id) : null,
        };
      }
      if (guide && !isZoomedOut) {
        const { target, source } = guide;
        const gx = target.x * GRID_UNIT;
        const gy = target.y * GRID_UNIT;
        const beat = 0.5 + 0.5 * Math.sin(now * 0.004);
        const ringR = outerRadius(target.kind === "sun" ? "sun" : "planet") + 12 + 6 * beat;
        ctx.save();
        ctx.strokeStyle = ACCENT;
        ctx.fillStyle = ACCENT;
        if (source) {
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.lineDashOffset = -(now * 0.02) % 18;
          ctx.beginPath();
          ctx.moveTo(source.x * GRID_UNIT, source.y * GRID_UNIT);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.globalAlpha = 0.4 + 0.5 * beat;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(gx, gy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        // Tags in words: "Target" over the body to take, and, until the first quest is done,
        // "You" over the planet to send from, which the playtests found new players could
        // not otherwise tell apart. The first quest also gets a dot travelling the line, the
        // drag the player is asked to make.
        ctx.globalAlpha = 1;
        if (guideKind !== QUEST_GATHER) drawMapTag(ctx, t("map.tagTarget"), gx, gy - ringR - 6 / cam.zoom, cam.zoom, ACCENT, ACCENT_INK);
        if (source && guideKind === QUEST_CONQUER_PLANET) {
          const sx = source.x * GRID_UNIT;
          const sy = source.y * GRID_UNIT;
          drawMapTag(ctx, t("map.tagYou"), sx, sy - PLANET_RADIUS - 10 / cam.zoom, cam.zoom, myColor, WHITE);
          const phase = (now % 2400) / 2400;
          if (phase < 0.8) {
            const k = phase / 0.8;
            ctx.globalAlpha = Math.min(1, (0.8 - phase) * 6, phase * 10);
            ctx.fillStyle = WHITE;
            ctx.beginPath();
            ctx.arc(sx + (gx - sx) * k, sy + (gy - sy) * k, 9 / cam.zoom, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = ACCENT;
        }
        // Off screen, the ring is no help: an arrow at the edge points the way. Kept clear
        // of the quest card and map controls along the bottom of a phone.
        const arrow = edgeArrow(viewBox, { x: gx, y: gy }, {
          side: 36 / cam.zoom,
          bottom: (hudInsetsPx().bottom + 72) / cam.zoom,
          top: (hudInsetsPx().top + 16) / cam.zoom,
        });
        (window as unknown as { __questArrow?: boolean }).__questArrow = arrow !== null;
        if (arrow) {
          const size = 16 / cam.zoom;
          ctx.translate(arrow.x, arrow.y);
          ctx.rotate(arrow.angle);
          ctx.globalAlpha = 0.6 + 0.4 * beat;
          ctx.beginPath();
          ctx.moveTo(size, 0);
          ctx.lineTo(-size, -size * 0.8);
          ctx.lineTo(-size * 0.5, 0);
          ctx.lineTo(-size, size * 0.8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      (window as unknown as { __linkDraws?: { dashes: number; swarms: number; routes: number } }).__linkDraws =
        { dashes: linkDashDraws, swarms: linkSwarmDraws, routes: linkRouteDraws };
      (window as unknown as { __swarmHeadTargets?: number[] }).__swarmHeadTargets = swarmHeadTargets;
      lastSwarmHeads = swarmHeadTargets.length / 2;
      (window as unknown as { __formationDotCap?: number }).__formationDotCap = dotCap;
      // __serverClockOffsetMs is published by serverClock.ts itself, on every sample.
      (window as unknown as { __minSwarmProgress?: number | null }).__minSwarmProgress =
        linkSwarmDraws > 0 ? minSwarmProgress : null;

      } else {
      // The zoomed-out map. Every kind keeps its shape as a glyph of a fixed screen size, your
      // idle planets are hollow, lines are layered by how much they concern you (quietest
      // first, so the ones that matter sit on top), and a body under attack carries a
      // steady countdown ring. Nothing blinks.
      const friendlyOwner = (hex: string | null | undefined): boolean => isFriendly(strategicRelationOf(hex));
      const autoAttackSources = attackAutoRef.current;
      const autoUpgradePlanets = upgradeAutoRef.current;

      // Test hook, like `__linkDraws`: the automation lines this map drew.
      let mapAutomationLines = 0;
      let mapSwarmLines = 0;
      const glyphThreats = new Map<string, { x: number; y: number; remaining: number; color: string }>();
      if (!isDiskView) {
        type Tier = SwarmTier;
        const layers: Record<Tier, Map<string, number[]>> = {
          others: new Map(), supply: new Map(), outgoing: new Map(), incoming: new Map(),
        };
        const collect = (
          ownerHex: string, targetHex: string | null | undefined,
          gx0: number, gy0: number, gx1: number, gy1: number, launchMs: number, arrivalMs: number,
        ) => {
          const senderF = friendlyOwner(ownerHex);
          const targetF = !!targetHex && friendlyOwner(targetHex);
          const tier: Tier = swarmTier(senderF, targetF);
          const color = mapOwnerColor(ownerHex, pal.alert);
          if (tier === "incoming") {
            const key = `${gx1},${gy1}`;
            const remaining = remainingFraction(launchMs, arrivalMs, serverTime);
            const prev = glyphThreats.get(key);
            if (!prev || remaining < prev.remaining) {
              glyphThreats.set(key, { x: gx1 * GRID_UNIT, y: gy1 * GRID_UNIT, remaining, color: strategicShown ? pal.enemy : color });
            }
          }
          // Hidden lines hide the attacks on you too; their countdown ring stays.
          if (!lines.swarmTrails) return;
          const x1 = gx0 * GRID_UNIT, y1 = gy0 * GRID_UNIT, x2 = gx1 * GRID_UNIT, y2 = gy1 * GRID_UNIT;
          if (!segmentIntersectsViewport(x1, y1, x2, y2, viewBox, 16)) return;
          const lineColor = tier === "incoming" && strategicShown ? pal.enemy : color;
          let list = layers[tier].get(lineColor);
          if (!list) layers[tier].set(lineColor, (list = []));
          list.push(x1, y1, x2, y2);
          mapSwarmLines++;
        };
        for (const swarm of conn.db.swarm.iter()) {
          collect(hexOf(swarm.ownerId), swarmTargetOwner(swarm, derived),
            swarm.sourceX, swarm.sourceY, swarm.targetX, swarm.targetY,
            Number(swarm.launchTime.toMillis()), Number(swarm.arrivalTime.toMillis()));
        }
        for (const swarm of conn.db.sun_swarm2.iter()) {
          collect(hexOf(swarm.ownerId), sunSwarmTargetOwner(swarm, derived),
            swarm.sourceX, swarm.sourceY, swarm.targetX, swarm.targetY,
            Number(swarm.launchTime.toMillis()), Number(swarm.arrivalTime.toMillis()));
        }

        ctx.save();
        ctx.lineCap = "butt";
        ctx.lineJoin = "round";
        // Standing automations, yours and your clan's, under every swarm: solid and faint
        // with a chevron at the midpoint for direction. Batched into one path per colour.
        if (lines.automations) {
          const autoBatches = new Map<string, number[]>();
          const addAuto = (gx0: number, gy0: number, gx1: number, gy1: number, color: string) => {
            const x1 = gx0 * GRID_UNIT, y1 = gy0 * GRID_UNIT, x2 = gx1 * GRID_UNIT, y2 = gy1 * GRID_UNIT;
            if (!segmentIntersectsViewport(x1, y1, x2, y2, viewBox)) return;
            let list = autoBatches.get(color);
            if (!list) autoBatches.set(color, (list = []));
            list.push(x1, y1, x2, y2);
            mapAutomationLines++;
          };
          for (const a of conn.db.attack_automation.iter()) {
            const ownerHex = hexOf(a.ownerId);
            if (!friendlyOwner(ownerHex)) continue;
            const src = derived.planetById.get(a.sourcePlanetId);
            if (!src) continue;
            // A planet can relay to a planet, a sun or a base; exactly one target id is set.
            const tgt = automationTargetPos(a, derived);
            if (!tgt) continue;
            addAuto(src.x, src.y, tgt.x, tgt.y, mapOwnerColor(ownerHex, pal.alert));
          }
          for (const a of conn.db.sun_attack_automation.iter()) {
            const ownerHex = hexOf(a.ownerId);
            if (!friendlyOwner(ownerHex)) continue;
            const src = derived.sunById.get(a.sourceSunId);
            if (!src) continue;
            // `targetSunId` holds a GALAXY id on a black-hole relay, not a sun id.
            let tgt: { x: number; y: number } | undefined;
            if (a.targetBlackHole) {
              const bh = derived.blackHoleById.get(a.targetSunId);
              tgt = bh ? { x: bh.positionX, y: bh.positionY } : undefined;
            } else {
              tgt = derived.sunById.get(a.targetSunId);
            }
            if (!tgt) continue;
            addAuto(src.x, src.y, tgt.x, tgt.y, mapOwnerColor(ownerHex, pal.alert));
          }
          for (const a of conn.db.base_relay_automation.iter()) {
            const ownerHex = hexOf(a.ownerId);
            if (!friendlyOwner(ownerHex)) continue;
            const src = derived.baseById.get(a.sourceBaseId);
            const tgt = derived.baseById.get(a.targetBaseId);
            if (!src || !tgt) continue;
            addAuto(src.positionX, src.positionY, tgt.positionX, tgt.positionY, mapOwnerColor(ownerHex, pal.alert));
          }
          ctx.lineWidth = 1 / cam.zoom;
          const c = 3.5 / cam.zoom;
          for (const [color, list] of autoBatches) {
            ctx.beginPath();
            for (let i = 0; i < list.length; i += 4) {
              const [x1, y1, x2, y2] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              const d = Math.hypot(x2 - x1, y2 - y1) || 1;
              const ux = (x2 - x1) / d, uy = (y2 - y1) / d;
              const mx = (x1 + x2) / 2 + ux * c, my = (y1 + y2) / 2 + uy * c;
              ctx.moveTo(mx - ux * c - uy * c * 0.8, my - uy * c + ux * c * 0.8);
              ctx.lineTo(mx, my);
              ctx.lineTo(mx - ux * c + uy * c * 0.8, my - uy * c - ux * c * 0.8);
            }
            ctx.strokeStyle = withAlpha(color, 0.45);
            ctx.stroke();
          }
        }
        // Swarms, quietest tier first. Attacks in either direction get a chevron near the
        // target, 10 screen pixels short of it.
        for (const tier of SWARM_TIERS) {
          const [width, alpha] = SWARM_TIER_STYLE[tier];
          const arrow = tier === "incoming" || tier === "outgoing";
          ctx.lineWidth = width / cam.zoom;
          for (const [color, list] of layers[tier]) {
            ctx.beginPath();
            for (let i = 0; i < list.length; i += 4) {
              const [x1, y1, x2, y2] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              if (arrow) {
                const d = Math.hypot(x2 - x1, y2 - y1) || 1;
                const ux = (x2 - x1) / d, uy = (y2 - y1) / d;
                const c = SWARM_CHEVRON_PX / cam.zoom;
                const tx = x2 - ux * 10 / cam.zoom, ty = y2 - uy * 10 / cam.zoom;
                traceChevron(ctx, tx, ty, ux, uy, c);
              }
            }
            ctx.strokeStyle = withAlpha(color, alpha);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      (window as unknown as { __mapAutomationLines?: number }).__mapAutomationLines = mapAutomationLines;
      (window as unknown as { __mapSwarmLines?: number }).__mapSwarmLines = mapSwarmLines;

      // Planets. Omitted entirely in the galaxy-cluster view: not streamed at that zoom,
      // and sub-pixel noise anyway. Only suns and black holes remain there.
      if (!isGalaxyView)
      for (const planet of planetIndexRef.current.inBounds(
        left / GRID_UNIT - 0.5, top / GRID_UNIT - 0.5,
        right / GRID_UNIT + 0.5, bottom / GRID_UNIT + 0.5,
      )) {
        const px = planet.positionX * GRID_UNIT;
        const py = planet.positionY * GRID_UNIT;
        if (px + GRID_UNIT / 2 < left || px - GRID_UNIT / 2 > right ||
            py + GRID_UNIT / 2 < top || py - GRID_UNIT / 2 > bottom) continue;
        const ownerHex = hexOfOrNull(planet.ownerId);
        if (ownerHex === null) {
          glyphBatch.add("planet", px, py, withAlpha(pal.neutralRing, 0.75), glyphK);
          continue;
        }
        const isMine = ownerHex === myIdentity;
        const idle = isMine && planetIsIdle(
          autoAttackSources.has(planet.planetId), autoUpgradePlanets.has(planet.planetId), planet.level,
        );
        glyphBatch.add(idle ? "planetIdle" : "planet", px, py, mapOwnerColor(ownerHex, pal.neutralRing), glyphK);
      }

      // Meteorites, drawn from their own table and outside the galaxy-view guard, so they
      // survive into the galaxy-cluster view where planets are not streamed: finding one is
      // the whole game there. They stop at the galaxy-disk view, which draws only disks.
      if (!isDiskView)
      for (const meteorite of conn.db.meteorite2.iter()) {
        const px = meteorite.positionX * GRID_UNIT;
        const py = meteorite.positionY * GRID_UNIT;
        if (px + GRID_UNIT < left || px - GRID_UNIT > right || py + GRID_UNIT < top || py - GRID_UNIT > bottom) continue;
        const ownerHex = hexOfOrNull(meteorite.ownerId);
        glyphBatch.add("meteorite", px, py, ownerHex === null ? pal.meteorite : mapOwnerColor(ownerHex, pal.meteorite), glyphK);
      }

      // Bases, subscribed whole like meteorites, so they survive into the galaxy-cluster view:
      // a base sits outside every galaxy and would otherwise be invisible at exactly the zoom
      // a player uses to find one. A dormant or neutral base is a hollow hexagon.
      const drawnMapBases: { id: string; color: string; dormant: boolean }[] = [];
      for (const base of conn.db.base.iter()) {
        const px = base.positionX * GRID_UNIT;
        const py = base.positionY * GRID_UNIT;
        if (px + GRID_UNIT < left || px - GRID_UNIT > right || py + GRID_UNIT < top || py - GRID_UNIT > bottom) continue;
        const ownerHex = hexOfOrNull(base.ownerId);
        // A neutral base keeps the warning colour it shares with meteorites on every map.
        const color = mapOwnerColor(ownerHex, pal.meteorite);
        const idle = ownerHex === null || baseIsDormant(base);
        drawnMapBases.push({ id: base.baseId.toString(), color, dormant: idle });
        glyphBatch.add(idle ? "baseIdle" : "base", px, py, color, glyphK);
      }
      // Test hook in the same style as `__diskLabels`: the on-screen bases and their colours.
      (window as unknown as { __mapBaseDraws?: typeof drawnMapBases }).__mapBaseDraws = drawnMapBases;

      // Suns. Suppressed in the galaxy-disk view, where nothing but the disks draws.
      if (!isDiskView)
      for (const sun of conn.db.sun2.iter()) {
        const px = sun.positionX * GRID_UNIT;
        const py = sun.positionY * GRID_UNIT;
        if (px + GRID_UNIT < left || px - GRID_UNIT > right ||
            py + GRID_UNIT < top || py - GRID_UNIT > bottom) continue;
        const ownerHex = hexOfOrNull(sun.ownerId);
        glyphBatch.add("sun", px, py, ownerHex === null ? withAlpha(NEUTRAL_SUN, 0.55) : mapOwnerColor(ownerHex, NEUTRAL_SUN), glyphK);
      }
      glyphBatch.flush(ctx, glyphK);

      // Bodies under attack: a steady countdown ring round the glyph, emptying until the
      // first hostile swarm lands.
      (window as unknown as { __threatRings?: string[] }).__threatRings =
        [...glyphThreats.values()].map((t) => `${t.x / GRID_UNIT},${t.y / GRID_UNIT}`);
      for (const t of glyphThreats.values()) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(glyphScale / cam.zoom, glyphScale / cam.zoom);
        drawGlyphThreat(ctx, 0, 0, t.remaining, t.color);
        ctx.restore();
      }
      }

      // Test hook: where the camera is, so a spec can tap a body by its grid position or tell
      // whether the map is zoomed out.
      (window as unknown as { __camera?: { x: number; y: number; zoom: number } }).__camera =
        { x: cam.x, y: cam.y, zoom: cam.zoom };

      // Draw selection rings (click-to-select sources, alternative to drag).
      // One ring per selected planet/sun; prune ids whose entity is gone.
      //
      // Resolved through the cached by-id maps rather than the SDK's `find()`, which
      // is a linear scan with a `deepEqual` per row — a marquee of a few hundred
      // sources against a few thousand subscribed rows made this the most expensive
      // pass in the frame. Rings also cull against the viewport and batch into one
      // path, since they all share the same stroke state.
      //
      // A drag-launch from a single body drops the whole selection on release, so the
      // rings fade as soon as that drag starts moving: the selection visibly goes away
      // while the swarm can still be called off, not silently at the moment it lands.
      {
        const fadingDrag = dragRef.current;
        const selAlpha =
          fadingDrag && fadingDrag.type === "launch" && fadingDrag.movedAt !== undefined
            ? 0.9 * Math.max(0, 1 - (now - fadingDrag.movedAt) / SELECTION_FADE_MS)
            : 0.9;
        ctx.strokeStyle = SELECTION_COLOR;
        ctx.lineWidth = SELECTION_WIDTH_PX / cam.zoom;
        ctx.globalAlpha = selAlpha;
        ctx.beginPath();
        // A selected body missing from the cache is not necessarily gone from the world: the
        // cache is a window, and a subscription swap leaves a gap between the old rows going
        // and the new ones applying. So absence is timed rather than acted on, and only an id
        // absent for longer than a round trip could account for is dropped. `missing` returns
        // whether this id has been gone long enough to prune, and clears the record when the
        // row is back.
        const missing = (seen: Map<bigint, number>, id: bigint, absent: boolean): boolean => {
          if (!absent) {
            seen.delete(id);
            return false;
          }
          const since = seen.get(id);
          if (since === undefined) {
            seen.set(id, now);
            return false;
          }
          return now - since > SELECTION_PRUNE_GRACE_MS;
        };
        const missingSince = selectionMissingSinceRef.current;
        // Allocated only when something actually needs pruning; the common case is
        // a frame where every selected id is still live.
        let stalePlanets: bigint[] | null = null;
        // One radius for every planet, so the ring is the same size on all of them.
        const ringR = selectionRingRadius("planet");
        for (const selPlanetId of selectedPlanetIdsRef.current) {
          const sp = derived.planetById.get(selPlanetId);
          if (missing(missingSince.planets, selPlanetId, sp === undefined)) {
            (stalePlanets ??= []).push(selPlanetId);
          }
          if (sp) {
            const cx = sp.x * GRID_UNIT;
            const cy = sp.y * GRID_UNIT;
            if (cx + ringR < left || cx - ringR > right ||
                cy + ringR < top || cy - ringR > bottom) continue;
            traceSelectionRing(ctx, cx, cy, ringR - SELECT_GAP);
          }
        }
        let staleSuns: bigint[] | null = null;
        for (const selSunId of selectedSunIdsRef.current) {
          const ss = derived.sunById.get(selSunId);
          if (missing(missingSince.suns, selSunId, ss === undefined)) {
            (staleSuns ??= []).push(selSunId);
          }
          if (ss) {
            const ringR = selectionRingRadius("sun");
            const cx = ss.x * GRID_UNIT;
            const cy = ss.y * GRID_UNIT;
            if (cx + ringR < left || cx - ringR > right ||
                cy + ringR < top || cy - ringR > bottom) continue;
            traceSelectionRing(ctx, cx, cy, ringR - SELECT_GAP);
          }
        }
        // No grace period: `black_hole` is subscribed globally and never streams
        // per viewport, so a missing one has genuinely been collapsed.
        let staleBlackHoles: bigint[] | null = null;
        for (const selBhId of selectedBlackHoleIdsRef.current) {
          const bh = derived.blackHoleById.get(selBhId);
          if (bh) {
            const ringR = selectionRingRadius("blackhole");
            const cx = bh.positionX * GRID_UNIT;
            const cy = bh.positionY * GRID_UNIT;
            if (cx + ringR < left || cx - ringR > right ||
                cy + ringR < top || cy - ringR > bottom) continue;
            traceSelectionRing(ctx, cx, cy, ringR - SELECT_GAP);
          } else {
            (staleBlackHoles ??= []).push(selBhId);
          }
        }
        // A base mirrors the black hole rule exactly: `base` is subscribed globally too,
        // so a direct lookup with no grace period is both cheap and correct.
        let staleBases: bigint[] | null = null;
        for (const selBaseId of selectedBaseIdsRef.current) {
          const b = conn.db.base.baseId.find(selBaseId);
          if (b) {
            const ringR = selectionRingRadius("base");
            const cx = b.positionX * GRID_UNIT;
            const cy = b.positionY * GRID_UNIT;
            if (cx + ringR < left || cx - ringR > right ||
                cy + ringR < top || cy - ringR > bottom) continue;
            traceSelectionRing(ctx, cx, cy, ringR - SELECT_GAP);
          } else {
            (staleBases ??= []).push(selBaseId);
          }
        }
        if (selAlpha > 0) ctx.stroke();
        if (stalePlanets) {
          for (const id of stalePlanets) {
            selectedPlanetIdsRef.current.delete(id);
            missingSince.planets.delete(id);
          }
        }
        if (staleSuns) {
          for (const id of staleSuns) {
            selectedSunIdsRef.current.delete(id);
            missingSince.suns.delete(id);
          }
        }
        if (staleBlackHoles) for (const id of staleBlackHoles) selectedBlackHoleIdsRef.current.delete(id);
        if (staleBases) for (const id of staleBases) selectedBaseIdsRef.current.delete(id);
        // Records for bodies that left the selection some other way (deselected, gifted,
        // cleared), so the maps cannot outgrow the selection over a long session. Only when
        // the sizes disagree, which is the only way there can be anything to drop.
        if (missingSince.planets.size > selectedPlanetIdsRef.current.size) {
          for (const id of missingSince.planets.keys()) {
            if (!selectedPlanetIdsRef.current.has(id)) missingSince.planets.delete(id);
          }
        }
        if (missingSince.suns.size > selectedSunIdsRef.current.size) {
          for (const id of missingSince.suns.keys()) {
            if (!selectedSunIdsRef.current.has(id)) missingSince.suns.delete(id);
          }
        }
        // Push the pruned selection to the header. Every kind, not just planets: a sun-only
        // or black-hole-only prune used to leave the header reporting the pre-prune figure
        // until some unrelated event happened to resync it.
        if (stalePlanets || staleSuns || staleBlackHoles || staleBases) syncSelCounts();
        ctx.globalAlpha = 1;
      }

      // The map cursor: the selection ring's shape and colour, further out and dashed, the
      // dashes crawling so the cursor is found at a glance. Never thinner on screen than a
      // few pixels, however far out the camera is.
      {
        const cur = mapCursorRef.current.cursor;
        const at = cursorModeRef.current && cur ? resolveTarget(cur.kind, cur.id) : null;
        if (cur && at) {
          const cx = at.x * GRID_UNIT;
          const cy = at.y * GRID_UNIT;
          const r = Math.max(selectionRingRadius(cur.kind) + 8, 14 / cam.zoom);
          ctx.save();
          ctx.setLineDash([6 / cam.zoom, 4 / cam.zoom]);
          ctx.lineDashOffset = reducedMotion ? 0 : -((now * 0.01) % 10) / cam.zoom;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = SELECTION_COLOR;
          ctx.lineWidth = 2.5 / cam.zoom;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw marquee (rectangle) selection box
      const marquee = dragRef.current;
      if (marquee && marquee.type === "selectRect") {
        const [ax, ay] = screenToWorld(marquee.startScreenX, marquee.startScreenY);
        const [bx, by] = screenToWorld(marquee.currentScreenX, marquee.currentScreenY);
        const rx = Math.min(ax, bx), ry = Math.min(ay, by);
        const rw = Math.abs(bx - ax), rh = Math.abs(by - ay);
        ctx.fillStyle = myColor;
        ctx.globalAlpha = 0.1;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.globalAlpha = 0.8;
        ctx.strokeStyle = myColor;
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // ---- pointer overlays -------------------------------------------------------
      // Three things share this section: the group-launch preview under the cursor, the
      // drag line with its drop verdict, and the notice left by an action that did
      // nothing. Rings and lines are drawn here in world space; their text goes into
      // `overlayBlocks` and is drawn once the world transform is popped, so it keeps one
      // size at every zoom level.
      const overlayBlocks: OverlayBlock[] = [];
      // Grid position, galaxy and drawn radius of a hit-tested body, from the cached maps
      // also used by names and emotes.
      const bodyInfoOf = (kind: BodyKind, id: bigint): { x: number; y: number; galaxyId: bigint; radius: number } | null => {
        if (kind === "planet") {
          const p = derived.planetById.get(id);
          return p ? { x: p.x, y: p.y, galaxyId: p.galaxyId, radius: PLANET_RADIUS } : null;
        }
        if (kind === "sun") {
          const s = derived.sunById.get(id);
          return s ? { x: s.x, y: s.y, galaxyId: s.galaxyId, radius: SUN_OUTER_PX } : null;
        }
        if (kind === "comet") {
          // Same reason as the base branch below: comet ids and galaxy ids are independent,
          // so without this a comet resolves to whichever black hole shares its number.
          const m = derived.meteoriteById.get(id);
          return m
            ? { x: m.positionX, y: m.positionY, galaxyId: m.galaxyId, radius: PLANET_RADIUS }
            : null;
        }
        if (kind === "base") {
          // Its own branch, and it has to come before the fallthrough: base ids and galaxy
          // ids are independent sequences, so a base would otherwise resolve to whichever
          // black hole happens to share its number and draw the ring on the wrong body.
          const b = derived.baseById.get(id);
          return b
            ? {
                x: b.positionX,
                y: b.positionY,
                galaxyId: baseGalaxyId(conn.db.galaxy.iter(), b.positionX, b.positionY, Number(b.raisedAt.toMillis())),
                radius: PLANET_RADIUS,
              }
            : null;
        }
        const bh = derived.blackHoleById.get(id);
        // Radius clears the outermost infalling arc, so the target ring sits outside the
        // whole body rather than cutting through it. The hit radius in findBlackHoleAt is
        // a separate, tighter figure.
        return bh ? { x: bh.positionX, y: bh.positionY, galaxyId: bh.galaxyId, radius: BH_OUTER_PX } : null;
      };

      // Group-launch preview. With a multi-selection live, clicking a body sends every
      // selected source at it — a mode change with nothing on screen to announce it. Draw
      // it as lines converging on the body under the cursor, so it can be seen before the
      // click rather than read off the result.
      //
      // A touch has no hover — `endTouchGesture` nulls it on lift — so `groupPreviewAnchor`
      // stands in the still-a-tap press point instead. Whether that happened is what
      // `groupPreviewDrawn` records below, so the drag readout further down can skip
      // itself rather than draw a contradicting single-source line on the same press.
      const previewPos = groupPreviewAnchor(hoverRef.current, dragRef.current);
      const previewFromDrag = dragRef.current !== null;
      const selectionKind: SourceKind | null =
        selectedPlanetIdsRef.current.size > 0 ? "planet"
          : selectedSunIdsRef.current.size > 0 ? "sun" : null;
      let groupPreviewDrawn = false;
      // Not while a menu or the dial is open: the pointer is busy with that, so the
      // anchor is stale and the lines would sit frozen under the dial.
      if (previewPos && selectionKind && !isZoomedOut && !menuOpenRef.current) {
        const body = bodyUnder(previewPos.x, previewPos.y, false);
        const allowed = body != null && groupTargetAllowed(selectionKind, { kind: body.kind });
        const descriptor = body && allowed ? attackDescriptorFor(selectionKind, body.kind) : null;
        const target = body && descriptor ? bodyInfoOf(body.kind, body.id) : null;
        if (body && descriptor && target) {
          groupPreviewDrawn = true;
          const sourceIds = selectionKind === "planet" ? selectedPlanetIdsRef.current : selectedSunIdsRef.current;
          const tx = target.x * GRID_UNIT;
          const ty = target.y * GRID_UNIT;

          ctx.save();
          ctx.strokeStyle = myColor;
          ctx.globalAlpha = 0.35;
          // Dash sizes and widths divided by the zoom so they stay constant on screen:
          // a selection can span a galaxy, and the lines have to read at every zoom.
          ctx.lineWidth = 1 / cam.zoom;
          ctx.setLineDash([6 / cam.zoom, 5 / cam.zoom]);
          ctx.lineDashOffset = -((now * 0.004) % 11) / cam.zoom;
          ctx.beginPath();
          for (const id of sourceIds) {
            const s = selectionKind === "planet" ? derived.planetById.get(id) : derived.sunById.get(id);
            if (!s) continue;
            ctx.moveTo(s.x * GRID_UNIT, s.y * GRID_UNIT);
            ctx.lineTo(tx, ty);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now * 0.006);
          ctx.lineWidth = 2 / cam.zoom;
          ctx.beginPath();
          ctx.arc(tx, ty, target.radius + 8 / cam.zoom, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          const key = `${body.kind}:${body.id}:${sourceIds.size}`;
          let agg = hoverAggRef.current;
          if (!agg || agg.key !== key || now - agg.at > HOVER_AGG_INTERVAL_MS) {
            const collected = collectAttackSources(sourceIds, descriptor, { id: body.id, ...target });
            const eligible = collected.filter((s) => !s.outOfRange);
            const arriving = eligible.reduce(
              (n, s) => n + Math.floor(applyCrossGalaxyLoss(s.max, s.lossPct) / s.unitCost),
              0,
            );
            const time = travelTimeRangeLabel(collected);
            const noun =
              selectionKind === "planet"
                ? t("noun.planet", collected.length)
                : t("noun.sun", collected.length);
            agg = {
              key,
              at: now,
              // "up to": the click opens the dial, it does not send. This is the ceiling.
              lines: [
                t("drag.upTo", arriving, arrivingUnit(t, descriptor.targetKind, arriving)),
                t("drag.sourcesInRange", eligible.length, collected.length, noun, time ?? ""),
              ],
              // Every source aims at the same target, so a crossing one pays the target
              // galaxy's toll and a source already inside it pays nothing. At most two
              // values, and only the non-zero one is worth reporting.
              crossLossPct: Math.max(0, ...collected.map((s) => s.lossPct)),
            };
            hoverAggRef.current = agg;
          }
          overlayBlocks.push({
            sx: previewPos.x + 16,
            // A drag-anchored preview (a touch press) sits above the fingertip instead of
            // below it — below is exactly where the finger and the body it is pointing at
            // already are.
            sy: previewFromDrag ? previewPos.y - 16 : previewPos.y + 16,
            above: previewFromDrag,
            lines: [
              { text: agg.lines[0], color: myColor },
              { text: agg.lines[1] },
              ...borderTollLine(t, agg.crossLossPct, pal.alert),
            ],
          });
        }
      }

      // Drag line, drop verdict and readout.
      const activeDrag = dragRef.current;
      // `!groupPreviewDrawn`: a still-a-tap press on your own body with a selection live
      // is both a launch drag (sourceWorldX is set at press-down, before any movement) and
      // a group-preview candidate. The group preview already covers it — the single-source
      // readout below would draw a second, contradicting number for the same press, and
      // releasing in place fires the group launch, not this one.
      if (activeDrag && activeDrag.type === "launch" && activeDrag.sourceWorldX !== undefined && !groupPreviewDrawn) {
        const [mx, my] = screenToWorld(activeDrag.currentScreenX, activeDrag.currentScreenY);
        const dxDrag = mx - activeDrag.sourceWorldX;
        const dyDrag = my - activeDrag.sourceWorldY!;
        const distGU = Math.sqrt(dxDrag * dxDrag + dyDrag * dyDrag) / GRID_UNIT;
        const dragSourceKind: SourceKind =
          activeDrag.sourceSunId != null ? "sun" : activeDrag.sourceBaseId != null ? "base" : "planet";

        // Check if source has enough probes for at least 1 to arrive.
        // `srcX`/`srcY` (grid units) drive the distance-from-center travel speed.
        let sourceProbes = 0;
        let srcX = 0;
        let srcY = 0;
        let srcGalaxyId: bigint | null = null;
        // The Conversion level for the dragged source. A sun source has none.
        let dragConversion = 0;
        // Separate from Conversion: a sun source converts nothing but still pays a border
        // toll after its owner's Navigation. See `launchToll`.
        let dragSourceOwnerId: Identity | null | undefined;
        // A base without a Shipyard its owner has open can only relay to another base.
        let dragShipyard = true;
        if (activeDrag.sourceBaseId != null) {
          const sourceBase = conn.db.base.baseId.find(activeDrag.sourceBaseId);
          if (sourceBase) {
            dragShipyard = hasShipyard(baseEffectiveModules(derived, sourceBase));
            sourceProbes = baseSuperprobesNow(sourceBase, serverTime);
            srcX = sourceBase.positionX; srcY = sourceBase.positionY;
            srcGalaxyId = baseGalaxyId(conn.db.galaxy.iter(), srcX, srcY, Number(sourceBase.raisedAt.toMillis()));
            dragSourceOwnerId = sourceBase.ownerId;
          }
        } else if (activeDrag.sourceSunId != null) {
          const sourceSun = conn.db.sun2.sun_id.find(activeDrag.sourceSunId);
          sourceProbes = sourceSun ? probesOf(sourceSun) : 0;
          if (sourceSun) {
            srcX = sourceSun.positionX; srcY = sourceSun.positionY; srcGalaxyId = sourceSun.galaxyId;
            dragSourceOwnerId = sourceSun.ownerId;
          }
        } else if (activeDrag.sourcePlanetId != null) {
          const sourcePlanet = planetIndexRef.current.byId.get(activeDrag.sourcePlanetId)?.row;
          if (sourcePlanet) {
            const [spInterval, spCap] = effectiveStats(derived, sourcePlanet);
            const spElapsed = Math.max(0, serverTime - Number(sourcePlanet.lastUpdateTick.toMillis()));
            sourceProbes = computeProbes(probesOf(sourcePlanet), sourcePlanet.level, sourcePlanet.ownerId != null, spElapsed, spInterval, spCap);
            srcX = sourcePlanet.positionX; srcY = sourcePlanet.positionY;
            srcGalaxyId = sourcePlanet.galaxyId;
            ({ conversionLevel: dragConversion } = launchInputs(derived, sourcePlanet));
            dragSourceOwnerId = sourcePlanet.ownerId;
          }
        }

        // Preview the number of probes that would actually be sent: a held number
        // key picks a percentage (matching launch-on-release), otherwise the whole
        // swarm. Travel time depends on the source's distance from center, not count.
        // SPACE swaps the launch for an automation, which the readout has to say — the
        // modifiers are invisible otherwise, and a swarm sent by accident is not free.
        const dragKeys = keysRef.current;
        const autoMode = dragKeys.has(" ");
        const exactMode = heldExactSend(dragKeys);
        // G holds a planet of yours; C takes precedence when both are down.
        const defendMode = !exactMode && heldDefendSend(dragKeys);
        const dragQuickPercent = heldQuickPercent(dragKeys);
        // `sendCount` is set below, once the drop target is known: with C held it becomes the
        // capture payload, which depends on the target.

        // What is under the cursor, and what releasing there would do.
        const dropTarget = bodyUnder(activeDrag.currentScreenX, activeDrag.currentScreenY, dragSourceKind === "planet");
        const onSourceBody = dropTarget != null && (
          (dropTarget.kind === "planet" && dropTarget.id === activeDrag.sourcePlanetId) ||
          (dropTarget.kind === "sun" && dropTarget.id === activeDrag.sourceSunId) ||
          (dropTarget.kind === "base" && dropTarget.id === activeDrag.sourceBaseId));
        // Whether the cursor is over a free grid cell, which is what separates "raises a
        // base here" from an ordinary cancel. Resolved the same way the release does, so the
        // preview and the release cannot disagree — the thing this file's own header warns
        // about, and the reason `dropVerdict` takes the flag rather than guessing.
        const [hoverWx, hoverWy] = screenToWorld(activeDrag.currentScreenX, activeDrag.currentScreenY);
        const hoverCell = dropTarget
          ? null
          : { x: Math.round(hoverWx / GRID_UNIT), y: Math.round(hoverWy / GRID_UNIT) };
        const hoverCellFree =
          hoverCell != null &&
          findBodyAt(hoverCell.x * GRID_UNIT, hoverCell.y * GRID_UNIT, true) === null;
        const verdict = dropVerdict(
          dragSourceKind,
          dropTarget ? { kind: dropTarget.kind, isSource: onSourceBody } : null,
          hoverCellFree,
          dragShipyard,
        );
        // A tick the moment a body that would take the drop comes under the finger, which is
        // covering it. Once per body, not per frame.
        const dropKey = verdict.ok && dropTarget && !onSourceBody ? `${dropTarget.kind}:${dropTarget.id}` : null;
        if (dropKey !== lastDropKey) {
          if (dropKey && touch) haptic("tick");
          lastDropKey = dropKey;
        }
        const dropDescriptor = verdict.ok && dropTarget
          ? attackDescriptorFor(dragSourceKind, dropTarget.kind)
          : null;
        const dropTargetInfo = dropTarget && !onSourceBody ? bodyInfoOf(dropTarget.kind, dropTarget.id) : null;
        const dropLossPct = dropDescriptor != null && dropTargetInfo != null && srcGalaxyId != null
          ? launchToll(
              derived,
              { ownerId: dragSourceOwnerId },
              crossLossPctFor(conn.db.galaxy.iter(), srcGalaxyId, dropTargetInfo.galaxyId),
            )
          : 0;
        // Behind the modifier on purpose: resolving a quote walks the launch spec for the
        // source, and this runs on every frame of the drag.
        const dragSourceId = activeDrag.sourceSunId ?? activeDrag.sourceBaseId ?? activeDrag.sourcePlanetId;
        const dragExact =
          (exactMode || defendMode) && !autoMode && dropDescriptor && dropTarget && dragSourceId != null
            ? dragExactQuote(dragSourceId, dropDescriptor, dropTarget.id, defendMode)
            : null;
        // Behind the modifier for the same reason as the exact-send quote above.
        const dragPercentCount =
          dragQuickPercent !== undefined && !exactMode && !(defendMode && dragExact?.kind !== "none") && !autoMode && dropDescriptor && dropTarget
            && dragSourceId != null
            ? dragPercentSend(dragSourceId, dropDescriptor, dropTarget.id, dragQuickPercent)
            : undefined;
        // What releasing here would actually send. The exact payload when C is held and
        // there is one, else the held percentage trimmed to what converts, else everything.
        // Setting it here rather than per-line keeps the travel time and the arrival preview
        // below in step with it.
        //
        // The trimmed count, not the raw percentage: the drop handlers trim before they
        // launch, so quoting `sourceProbes * pct` here would name probes the release does
        // not spend. The raw figure is the fallback for a source the quote could not
        // resolve, where the release opens the dial rather than launching.
        const sendCount =
          dragExact?.kind === "send"
            ? dragExact.probes
            : dragQuickPercent !== undefined
              ? dragPercentCount ?? computeSendCount(sourceProbes, dragQuickPercent, 1)
              : sourceProbes;
        const lineColor = verdict.reason || dropLossPct >= UNREACHABLE_LOSS_PCT ? pal.alert : autoMode ? ACCENT : myColor;

        ctx.save();
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.6;
        ctx.setLineDash([6, 4]);
        // An automation line crawls the way the automation indicators do, so the two
        // read as the same thing before and after the drop.
        if (autoMode) ctx.lineDashOffset = -(now * 0.004) % 10;
        ctx.beginPath();
        ctx.moveTo(activeDrag.sourceWorldX, activeDrag.sourceWorldY!);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.setLineDash([]);

        // Mark the body under the cursor: a ring where the drop lands, a crossed ring
        // where it would do nothing — including a target whose border toll leaves zero
        // probes arriving (grace period or otherwise unclaimed), same as any other
        // impossible drop.
        if (dropTargetInfo) {
          const dropImpossible = !verdict.ok || dropLossPct >= UNREACHABLE_LOSS_PCT;
          const dtx = dropTargetInfo.x * GRID_UNIT;
          const dty = dropTargetInfo.y * GRID_UNIT;
          const ringR = dropTargetInfo.radius + 8 / cam.zoom;
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 2 / cam.zoom;
          ctx.globalAlpha = dropImpossible ? 0.8 : 0.55 + 0.35 * Math.sin(now * 0.008);
          ctx.beginPath();
          ctx.arc(dtx, dty, ringR, 0, Math.PI * 2);
          if (dropImpossible) {
            const d = ringR * Math.SQRT1_2;
            ctx.moveTo(dtx - d, dty - d);
            ctx.lineTo(dtx + d, dty + d);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Readout at the cursor: what is going, where it lands, and what it costs.
        const sourceUnit = t(UNIT_KEY[TIER[dragSourceKind]], sendCount);
        const readout: OverlayBlock["lines"] = [];
        if (verdict.reason) {
          readout.push({ text: t(verdict.reason), color: pal.alert });
        } else if (autoMode) {
          readout.push({ text: t("drag.auto"), color: ACCENT });
          if (dropDescriptor) {
            // The same number the release sends, so the readout cannot promise a bank the
            // relay never gets. No line for a pairing SPACE does not automate.
            const quick = dropTargetInfo != null && srcGalaxyId != null
              ? quickAutomationThreshold(
                  dropDescriptor,
                  relayThresholdRange(
                    dropDescriptor.key,
                    crossLossPctFor(conn.db.galaxy.iter(), srcGalaxyId, dropTargetInfo.galaxyId),
                  ),
                )
              : null;
            if (quick !== null) {
              readout.push({ text: t("drag.firesAt", quick, dropDescriptor.threshold.unit) });
            }
          } else {
            readout.push({ text: t("drag.releaseOnTarget") });
          }
        } else if (dragExact?.kind === "refused") {
          // Held G where there is nothing to send. Releasing flashes this same line.
          readout.push({ text: defendRefusalLine(t, dragExact.why), color: pal.alert });
        } else if (dragExact?.kind === "tooExpensive") {
          // Held C at a requirement out of reach. Quote it; releasing will refuse and flash
          // this same line, so the readout is not promising a launch.
          readout.push({
            text: exactShortLine(t, dragExact.reason, dragExact.arriving, dropTarget!.kind),
            color: pal.alert,
          });
        } else {
          // Held C sends exactly what takes the target, or what buys a friendly planet its
          // next level; a held digit sends that percentage. Without either the release opens
          // the dial, so the count is a ceiling rather than a promise.
          readout.push({
            text:
              dragExact?.kind === "send"
                ? t(
                    dragExact.reason === "levelUp" ? "drag.levelsUpWith"
                      : dragExact.reason === "defend" ? "drag.holdsWith"
                      : "drag.takesWith",
                    sendCount,
                    sourceUnit,
                  )
                : dragQuickPercent !== undefined
                  ? t("drag.percentOfUnits", dragQuickPercent, sendCount, sourceUnit)
                  : t("drag.unitsAvailable", sendCount, sourceUnit),
            color: myColor,
          });
          // A defend send racing an attack: it goes, but the player hears it is close.
          if (isClose(dragExact)) readout.push({ text: t("flash.defendClose"), color: pal.alert });
          if (sendCount > 0) {
            const srcCenter = galaxyCenterFor(conn.db.galaxy.iter(), srcX, srcY);
            // As the dial and the server price it: with the target, so a hostile
            // Interdictor around it slows the swarm here too.
            const velMult = velocityMultiplier(
              derived,
              { positionX: srcX, positionY: srcY, ownerId: dragSourceOwnerId },
              {
                target: dropTargetInfo ? { x: dropTargetInfo.x, y: dropTargetInfo.y } : undefined,
                fromBase: activeDrag.sourceBaseId != null,
              },
            );
            readout.push({
              text: formatTravelTime(computeTravelTimeMs(distGU, srcX, srcY, srcCenter.cx, srcCenter.cy) / velMult),
            });
          }
          // Only worth spelling out where the payload changes unit on arrival.
          if (dropDescriptor && baseUnitCost(dropDescriptor.key) > 1) {
            const arriving = arrivingUnits(
              dropDescriptor.key, dragConversion, dropLossPct, sendCount,
            );
            readout.push({
              // Two entries, not a verb spliced in front of a count: "arrives as" and
              // "up to" govern the rest of the phrase differently in other languages.
              // "arrives as" once the count is settled — which a held C settles as firmly as
              // a held digit — and "up to" while the release would still open the dial.
              text:
                dragQuickPercent !== undefined || dragExact?.kind === "send"
                  ? t("drag.arrivesAs", arriving, arrivingUnit(t, dropDescriptor.targetKind, arriving))
                  : t("drag.upTo", arriving, arrivingUnit(t, dropDescriptor.targetKind, arriving)),
              color: arriving === 0 ? pal.alert : undefined,
            });
          }
        }
        readout.push(...borderTollLine(t, dropLossPct, pal.alert));
        // The modifiers are documented nowhere the player will look, so they ride along
        // with the readout for the first few launches of a session and then stop. A player
        // already holding a modifier has found them.
        //
        // Touch has no keyboard, so it gets its own line rather than none: the dial the
        // release opens carries the same three actions, but its capture detent and its Auto
        // control are otherwise only found by dragging across them.
        if (launchesSeenRef.current < DRAG_LEGEND_LAUNCHES && !autoMode && !exactMode && !defendMode && dragQuickPercent === undefined) {
          readout.push({ text: t(touch ? "drag.legendTouch" : "drag.legend") });
        }
        // Under a finger the readout goes above it, where the hand does not cover it; a
        // mouse keeps it below-right of the cursor.
        overlayBlocks.push(
          touch
            ? { sx: activeDrag.currentScreenX + 16, sy: activeDrag.currentScreenY - 56, lines: readout, above: true }
            : { sx: activeDrag.currentScreenX + 16, sy: activeDrag.currentScreenY + 16, lines: readout },
        );
      }

      // Why the last action did nothing, pinned to the map point where it was attempted.
      const flash = flashRef.current;
      if (flash) {
        if (now >= flash.until) {
          flashRef.current = null;
        } else {
          const [fsx, fsy] = worldToScreen(flash.worldX, flash.worldY);
          overlayBlocks.push({
            sx: fsx + 16,
            sy: fsy + 16,
            lines: [{ text: flash.text, color: pal.alert }],
            alpha: Math.min(1, (flash.until - now) / 400),
          });
        }
      }
      // Test hook in the same style as `__diskLabels`: canvas text isn't readable through
      // a DOM selector, so expose what is currently drawn for Playwright to poll.
      (window as unknown as { __flashText?: string }).__flashText = flashRef.current?.text;

      ctx.restore(); // world transform

      // ---- map text ------------------------------------------------------------------
      // Pills on swarms and automations, threat countdowns, black-hole status lines and
      // the numbers floating up from arrivals. Screen space, so they keep one size at every
      // zoom; collected by the world passes above.
      if (!isZoomedOut) {
        const onScreen = (x: number, y: number) => x > -60 && x < lw + 60 && y > -30 && y < lh + 30;
        for (const b of automationBadges) {
          if (cam.zoom < PILL_LOD_ZOOM) break;
          const [x, y] = worldToScreen(b.x, b.y);
          if (onScreen(x, y)) drawPill(ctx, x, y, fmtRef.current.compact(b.threshold), b.color, "loop");
        }
        for (const p of swarmPills) {
          const [x, y] = worldToScreen(p.x, p.y);
          if (!onScreen(x, y)) continue;
          // Beside the path, on whichever side is below it.
          const side = p.uy > 0 ? 1 : -1;
          drawPill(ctx, x - p.uy * PILL_OFFSET_PX * side, y + p.ux * PILL_OFFSET_PX * side, p.text, p.color,
            p.superProbes ? "diamond" : "none");
        }
        for (const t of threats.values()) {
          const [x, y] = worldToScreen(t.x, t.y);
          if (onScreen(x, y)) drawThreatLabel(ctx, x, y, (outerRadius(t.kind) + THREAT_GAP) * cam.zoom, t.etaMs, t.color);
        }
        for (const b of blackHoleStatus) {
          const [x, y] = worldToScreen(b.x, b.y + outerRadius("blackhole"));
          if (onScreen(x, y)) screenLabel(ctx, x, y + 12, b.text, b.amber ? pal.meteorite : CANVAS_TEXT_SOFT, BLACKHOLE_STATUS_FONT);
        }
        for (const i of impactsRef.current) {
          const [x, y] = worldToScreen(i.x, i.y);
          if (!onScreen(x, y)) continue;
          const sign = impactIsHit(i) ? "-" : "+";
          drawFloat(ctx, x + i.r * cam.zoom * 0.8, y - i.r * cam.zoom * 0.6, `${sign}${fmtRef.current.compact(i.amount)}`,
            impactColor(i), now - i.start);
        }
      }

      // ---- body names --------------------------------------------------------------
      // Under the body, in screen space, the way emotes sit above it. A body this client
      // has not streamed in resolves to nothing and is skipped: it is off screen. The disk
      // view draws galaxy names itself, on the disks.
      const drawnNames: { kind: BodyKind; id: string; name: string }[] = [];
      if (!isDiskView) {
        ctx.save();
        ctx.font = `600 ${NAME_LABEL_PX}px ${FONT_FAMILY}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.lineJoin = "round";
        ctx.lineWidth = 3;
        ctx.strokeStyle = MAP_BG;
        ctx.fillStyle = CANVAS_TEXT;
        for (const row of conn.db.body_name.iter()) {
          const { kind, id } = bodyOfNamed(row.target);
          if (kind !== "blackhole" && cam.zoom < NAME_LABEL_MIN_ZOOM) continue;
          const info = bodyInfoOf(kind, id);
          if (!info) continue;
          const [nx, bodyBottom] = worldToScreen(info.x * GRID_UNIT, info.y * GRID_UNIT + info.radius);
          const ny = bodyBottom + NAME_LABEL_GAP_PX;
          if (nx < -lw || nx > 2 * lw || ny < -NAME_LABEL_PX || ny > lh) continue;
          ctx.strokeText(row.name, nx, ny);
          ctx.fillText(row.name, nx, ny);
          drawnNames.push({ kind, id: id.toString(), name: row.name });
        }
        ctx.restore();
      }
      // Test hook in the same style as `__diskLabels`.
      (window as unknown as { __nameDraws?: typeof drawnNames }).__nameDraws = drawnNames;

      // The name of the body under the pointer, as a tooltip. Mouse only: a finger has no
      // hover. Not while a drag, a menu or the group-launch preview has the pointer.
      const hover = hoverRef.current;
      let hoverName: string | undefined;
      if (hover && !dragRef.current && !menuOpenRef.current && !groupPreviewDrawn && !isGalaxyView) {
        const body = bodyUnder(hover.x, hover.y, false);
        hoverName = body ? bodyNameOf(conn, body.kind, body.id) : undefined;
        if (hoverName) overlayBlocks.push({ sx: hover.x + 16, sy: hover.y + 16, lines: [{ text: hoverName }] });
      }
      (window as unknown as { __hoverName?: string }).__hoverName = hoverName;

      // ---- clan markers ------------------------------------------------------------
      // A coloured flag with its label above the marked body, in screen space so it keeps
      // one size at every zoom, the galaxy view included: a marker is a call to the clan,
      // and it has to be findable from anywhere. The row carries the body's position, so a
      // marked planet this client has not streamed in still gets its flag.
      const seenMarkers: { body: string; kind: number }[] = [];
      {
        ctx.save();
        ctx.font = `700 ${NAME_LABEL_PX}px ${FONT_FAMILY}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        for (const m of conn.db.clan_marker.iter()) {
          const { kind: bodyKind, id } = bodyOfNamed(m.body);
          seenMarkers.push({ body: `${bodyKind}:${id}`, kind: m.kind });
          const [mx, my] = worldToScreen(m.positionX * GRID_UNIT, m.positionY * GRID_UNIT);
          if (mx < -80 || mx > lw + 80 || my < -80 || my > lh + 80) continue;
          const markerKind = markerKindOf(m.kind);
          const colour = MARKER_COLOURS[markerKind];
          const poleX = mx + MARKER_FLAG_DX;
          const top = my - MARKER_FLAG_RISE;
          ctx.strokeStyle = colour;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(poleX, my - 4);
          ctx.lineTo(poleX, top);
          ctx.stroke();
          ctx.fillStyle = colour;
          ctx.beginPath();
          ctx.moveTo(poleX, top);
          ctx.lineTo(poleX + 12, top + 5);
          ctx.lineTo(poleX, top + 10);
          ctx.closePath();
          ctx.fill();
          // The label in a pill outlined in the marker's colour, like a swarm's count.
          const label = tRef.current(markerLabelKey(markerKind));
          ctx.font = `600 ${NAME_LABEL_PX}px ${FONT_FAMILY}`;
          const labelW = ctx.measureText(label).width + 14;
          drawPill(ctx, poleX + 17 + labelW / 2, top + 5, label, colour);
        }
        ctx.restore();
      }
      (window as unknown as { __clanMarkers?: typeof seenMarkers }).__clanMarkers = seenMarkers;

      // ---- emotes ------------------------------------------------------------------
      // In screen space, so a glyph keeps one size at every zoom, and under the pointer
      // text. Not drawn in the galaxy view, which draws no bodies to put them on. A body
      // this client has not streamed in resolves to nothing and is skipped: it is off
      // screen.
      const drawnEmotes: { kind: BodyKind; id: string; emote: number }[] = [];
      if (!isGalaxyView) {
        const emoteNow = serverNow();
        const discR = EMOTE_DISC_PX / 2;
        const glyphPx = EMOTE_DISC_PX * EMOTE_GLYPH_SHARE;
        for (const row of conn.db.emote.iter()) {
          const alpha = emoteAlpha(emoteNow, Number(row.expiresAt.toMillis()), EMOTE_POP_MS, EMOTE_FADE_MS);
          if (alpha <= 0) continue;
          const { kind, id } = targetBody(row.target);
          const info = bodyInfoOf(kind, id);
          if (!info) continue;
          const [bx, by] = worldToScreen(info.x * GRID_UNIT, info.y * GRID_UNIT - info.radius);
          const ex = bx;
          const ey = by - EMOTE_GAP_PX - discR;
          if (ex < -discR || ex > lw + discR || ey < -discR || ey > lh + discR) continue;
          const ownerHex = hexOf(row.ownerId);
          const color = ownerHex === myIdentity ? myColor : (playerColors.get(ownerHex)?.color || pal.alert);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(ex, ey, discR, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          // A dark rim keeps a light owner colour legible over a bright sun or halo.
          ctx.lineWidth = 2;
          ctx.strokeStyle = withAlpha(BLACK, 0.55);
          ctx.stroke();
          const glyph = emoteGlyph(row.emote, inkOn(color));
          if (glyph) ctx.drawImage(glyph, ex - glyphPx / 2, ey - glyphPx / 2, glyphPx, glyphPx);
          ctx.restore();
          drawnEmotes.push({ kind, id: id.toString(), emote: row.emote });
        }
      }
      // Test hook in the same style as `__diskLabels`.
      (window as unknown as { __emoteDraws?: typeof drawnEmotes }).__emoteDraws = drawnEmotes;

      for (const block of overlayBlocks) drawOverlayBlock(ctx, block, lw, lh);
      ctx.restore(); // DPR scale

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      window.removeEventListener("resize", onResize);
    };
  }, [conn, myIdentity, screenToWorld, worldToScreen, getDerived, findBodyAt, resolveTarget, collectAttackSources, zoomBy]);

  // Input handlers
  useEffect(() => {
    const canvas = canvasRef.current!;

    const MOUSE_CLICK_SLOP = 8; // pixels — if drag distance is less, treat as click
    // A fingertip rolls further than a mouse does while pressing, so 8px turned taps that
    // were meant to open a planet's menu into one-pixel drag-launches. Set per gesture,
    // not per device: a touchscreen laptop has both.
    const TOUCH_CLICK_SLOP = 14;
    let clickThreshold = MOUSE_CLICK_SLOP;
    // Whether the gesture being handled came from a finger. Touch feeds the same handlers
    // as the mouse and sets the wider click slop on the way in, so the slop says which.
    const fromTouch = () => clickThreshold === TOUCH_CLICK_SLOP;
    // A click on empty space clears the selection only as the second of a double click,
    // so one misclick does not throw away a selection built up by hand. Mutable across
    // handler calls by necessity: every mouseup takes this and resets it, and only an
    // unpaired empty click sets it again, so anything else in between breaks the pair.
    let lastEmptyClick: EmptyClick | null = null;
    // The kind the live selection holds, if any. The four sets are mutually exclusive.
    const liveSelectionKind = (): BodyKind | null =>
      selectedPlanetIdsRef.current.size > 0 ? "planet"
        : selectedSunIdsRef.current.size > 0 ? "sun"
          : selectedBlackHoleIdsRef.current.size > 0 ? "blackhole"
            : selectedBaseIdsRef.current.size > 0 ? "base"
              : null;
    // On touch, a tap on one of your own bodies of the selected kind edits the selection
    // instead of sending it there (see `tapOnOwnBodyWhileSelected`). True when it did.
    const toggledByTap = (kind: BodyKind, id: bigint): boolean => {
      const selectedKind = liveSelectionKind();
      if (!selectedKind) return false;
      // A tap-to-send in progress: tapping the source again cancels it, and any other own
      // body is the target, so the caller goes on to send the selection there.
      if (sendFromRef.current !== null) {
        const source = sendFromRef.current;
        setSendFrom(null);
        if (kind === "planet" && id === source) {
          clearSelection();
          return true;
        }
        return false;
      }
      if (tapOnOwnBodyWhileSelected({ touch: fromTouch(), kind, selectedKind }) !== "toggle") return false;
      if (kind === "planet") handlePlanetSelectToggle(id);
      else if (kind === "sun") handleSunSelectToggle(id);
      else if (kind === "base") handleBaseSelectToggle(id);
      else return false;
      haptic("tick");
      return true;
    };
    // Zoomed out, a drag from your own body pans instead of launching. Said once per visit,
    // the first time it happens, since nothing on screen explains it.
    let zoomHintShown = false;
    // Zoomed out, a tap on one of your own bodies brings the camera to the zoom where it can
    // launch, centred on it. Tapping it used to open your own player card.
    const zoomToLaunch = (worldX: number, worldY: number) => {
      const cam = cameraRef.current;
      cam.x = worldX;
      cam.y = worldY;
      cam.zoom = clampZoom(Math.max(cam.zoom, ZOOMED_OUT_GRID_THRESHOLD * 1.25));
    };

    const handleMouseDown = (e: MouseEvent) => {
      // Dismiss any open radial menu on a new click (not just the planet one).
      setPlanetPopup(null);
      setSunPopup(null);
      setBlackHolePopup(null);
      setEmotePopup(null);
      setIsDragging(true);
      // A new gesture answers the last one; drop any notice still on the map.
      flashRef.current = null;

      // Ctrl/Cmd + drag starts a rectangle (marquee) selection of own planets.
      if (e.ctrlKey || e.metaKey) {
        dragRef.current = {
          type: "selectRect",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          currentScreenX: e.clientX,
          currentScreenY: e.clientY,
        };
        return;
      }

      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const isZoomedOut = cameraRef.current.zoom < ZOOMED_OUT_GRID_THRESHOLD;

      // Black hole click → record it so mouseup can open its collapse menu (it sits
      // at a galaxy center where no sun/planet is, so it can be tested first). Hit-tested
      // at every zoom: findBlackHoleAt matches its drawn radius (see zoomedOutBodySize),
      // so a black hole visible on the minimap stays a click target there too.
      const bhGalaxyId = findBlackHoleAt(wx, wy);
      if (bhGalaxyId !== null) {
        dragRef.current = {
          type: "pan",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          sourceBlackHoleGalaxyId: bhGalaxyId,
          currentScreenX: e.clientX,
          currentScreenY: e.clientY,
        };
        return;
      }

      // Check if clicking on an owned sun first (suns take priority). Hit-tested at
      // every zoom for the same reason as the black hole above.
      const sunId = findSunAt(wx, wy);
      if (sunId !== null) {
        const sun = conn.db.sun2.sun_id.find(sunId);
        // Launch-dragging from an owned sun stays a zoomed-in gesture, matching the
        // planet launch-drag guard below: zoomed out the pointer moves much further per
        // screen pixel, so a launch drag there would double as an imprecise pan and the
        // radial menu it can open reads too small to use. It still falls through to the
        // non-owned branch just below, which records it as a click/pan target for the
        // group selection, same as any other sun at that zoom.
        if (!isZoomedOut && sun && hexOfOrNull(sun.ownerId) === myIdentity) {
          dragRef.current = {
            type: "launch",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            sourceSunId: sunId,
            sourceWorldX: sun.positionX * GRID_UNIT,
            sourceWorldY: sun.positionY * GRID_UNIT,
            currentScreenX: e.clientX,
            currentScreenY: e.clientY,
          };
          dragPinRef.current = { sunId };
          refreshPins();
          return;
        }
        // Non-owned sun (enemy, clanmate or neutral), or an owned one zoomed out: treat
        // as pan but record the sun for click detection, same as a non-owned planet below.
        if (sun) {
          dragRef.current = {
            type: "pan",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            sourceSunId: sunId,
            currentScreenX: e.clientX,
            currentScreenY: e.clientY,
          };
          return;
        }
      }

      // A comet. Never a launch source: it produces nothing and cannot be automated, so a
      // click only ever identifies its owner or makes it a group-attack target.
      const cometId = findMeteoriteAt(wx, wy);
      if (cometId !== null) {
        dragRef.current = {
          type: "pan",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          sourceCometId: cometId,
          currentScreenX: e.clientX,
          currentScreenY: e.clientY,
        };
        return;
      }

      // A base. Your own with a Shipyard (or Warp Gate) is a launch source zoomed in, like a
      // sun; every other base is a pan that records the base for click detection. Clicking
      // your own opens its ring; clicking anyone else's, or a neutral one, is a group-attack
      // target.
      const baseId = findBaseAt(wx, wy);
      if (baseId !== null) {
        const base = conn.db.base.baseId.find(baseId);
        // A supplied base can relay to another base without a Shipyard, so any supplied base
        // of yours is a drag source.
        if (
          !isZoomedOut && base && hexOfOrNull(base.ownerId) === myIdentity &&
          (baseSuperprobesNow(base, serverNow()) > 0 || hasShipyard(baseEffectiveModules(getDerived(), base)))
        ) {
          dragRef.current = {
            type: "launch",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            sourceBaseId: baseId,
            sourceWorldX: base.positionX * GRID_UNIT,
            sourceWorldY: base.positionY * GRID_UNIT,
            currentScreenX: e.clientX,
            currentScreenY: e.clientY,
          };
          return;
        }
        dragRef.current = {
          type: "pan",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          sourceBaseId: baseId,
          currentScreenX: e.clientX,
          currentScreenY: e.clientY,
        };
        return;
      }

      const planetId = isZoomedOut ? findPlanetInGridCell(wx, wy) : findPlanetAt(wx, wy);

      if (planetId !== null && !isZoomedOut) {
        // Check if we own it
        const planet = conn.db.planet.planetId.find(planetId);
        if (planet && hexOfOrNull(planet.ownerId) === myIdentity) {
          dragRef.current = {
            type: "launch",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            sourcePlanetId: planetId,
            sourceWorldX: planet.positionX * GRID_UNIT,
            sourceWorldY: planet.positionY * GRID_UNIT,
            currentScreenX: e.clientX,
            currentScreenY: e.clientY,
          };
          dragPinRef.current = { planetId };
          refreshPins();
          return;
        }
      }

      // Nothing of yours under the pointer. In box-select mode this is where a marquee
      // starts; otherwise it is a pan that also remembers the planet under the cursor for
      // click detection. Every branch above has already returned, so launching from your
      // own bodies and opening a black hole's menu still work with the mode on, and a
      // planet under the cursor stays a click target for the group attack.
      //
      // `e.button ?? 0`, never `e.button !== 0`: handleTouchStart forwards a bare
      // {clientX, clientY}, and a strict check would take box select away from touch —
      // the one place it was unreachable to begin with. Keeping the other buttons on the
      // pan path also leaves a way to pan without leaving the mode.
      const startsMarquee = boxModeRef.current !== "off" && planetId === null && (e.button ?? 0) === 0;
      dragRef.current = {
        type: startsMarquee ? "selectRect" : "pan",
        fromBoxMode: startsMarquee || undefined,
        boxAdds: (startsMarquee && boxModeRef.current === "add") || undefined,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        sourcePlanetId: startsMarquee ? undefined : planetId ?? undefined,
        currentScreenX: e.clientX,
        currentScreenY: e.clientY,
      };
    };

    const handleMouseMove = (e: MouseEvent) => {
      hoverRef.current = { x: e.clientX, y: e.clientY };
      const drag = dragRef.current;
      if (!drag) return;

      // Latch the moment the gesture stops being a click. The selection rings fade from
      // here (a launch drag drops the selection on release), and it must not un-latch
      // when the pointer wanders back over the source.
      if (drag.movedAt === undefined &&
          Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY) >= clickThreshold) {
        drag.movedAt = Date.now();
        if (drag.type === "launch" && fromTouch()) haptic("tick");
      }

      if (drag.type === "pan") {
        const dx = e.clientX - drag.currentScreenX;
        const dy = e.clientY - drag.currentScreenY;
        cameraRef.current.x -= dx / cameraRef.current.zoom;
        cameraRef.current.y -= dy / cameraRef.current.zoom;
      }

      drag.currentScreenX = e.clientX;
      drag.currentScreenY = e.clientY;
    };

    const handleMouseUp = (e: MouseEvent) => {
      const drag = dragRef.current;
      dragRef.current = null;
      setIsDragging(false);

      // Drop the drag-launch pin. The release logic below reads the source
      // synchronously (openAttackMenu materializes it into the slider) before the
      // swapped-out subscription is torn down, so this never evicts it too early.
      if (dragPinRef.current.planetId != null || dragPinRef.current.sunId != null) {
        dragPinRef.current = {};
        refreshPins();
      }

      // Before the early return: a click on a HUD button, which has no map drag, also
      // breaks a pair of empty-space clicks.
      const prevEmptyClick = lastEmptyClick;
      lastEmptyClick = null;
      // Whether this click on empty space completes a double click; if not, it may start one.
      const emptyClickClears = (): boolean => {
        const now = { t: performance.now(), x: e.clientX, y: e.clientY };
        const clears = isEmptyDoubleClick(prevEmptyClick, now, fromTouch());
        lastEmptyClick = clears ? null : now;
        return clears;
      };

      if (!drag) return;

      // How far the pointer travelled since mousedown, in screen px. The same drag and
      // event serve every branch below, so this is computed once rather than per branch.
      const movedDist = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);

      // A new player's drags that end as a pan before anything was sent: the drag that was
      // meant to launch but started off the planet. See track.ts.
      if (drag.type === "pan" && movedDist >= clickThreshold && !wasTracked("first_send")) {
        trackFirstN("drag_end", DRAG_END_REPORTS, { result: "pan" });
      }

      // The same drag, started on a planet that is not theirs: say where a send starts
      // instead of only moving the map. Before the first send only, which is when the
      // playtests saw it happen, so a veteran panning across the map is never told.
      if (
        drag.type === "pan" &&
        movedDist >= clickThreshold &&
        !wasTracked("first_send") &&
        drag.sourcePlanetId !== undefined &&
        hexOfOrNull(conn.db.planet.planetId.find(drag.sourcePlanetId)?.ownerId) !== myIdentity
      ) {
        showToast(t("toast.startOnYours"));
      }

      if (
        !zoomHintShown &&
        drag.type === "pan" &&
        movedDist >= clickThreshold &&
        cameraRef.current.zoom < ZOOMED_OUT_GRID_THRESHOLD &&
        ((drag.sourcePlanetId !== undefined &&
          hexOfOrNull(conn.db.planet.planetId.find(drag.sourcePlanetId)?.ownerId) === myIdentity) ||
          (drag.sourceSunId !== undefined &&
            hexOfOrNull(conn.db.sun2.sun_id.find(drag.sourceSunId)?.ownerId) === myIdentity))
      ) {
        zoomHintShown = true;
        showToast(t("toast.zoomInToLaunch"));
      }

      // Rectangle (marquee) selection: add every owned planet, sun or black hole
      // whose center falls inside the dragged box to the selection. A box can
      // span more than one kind; ties break planets, then suns, then black
      // holes, whichever kind the box actually contains first in that order.
      // Bases are deliberately not a candidate here: that path is ordered and
      // filtered by owner already, and inserting a fourth kind would change which
      // kind wins on a mixed box for no benefit — the Command Center's own
      // select-on-map is the intended route for a base selection. A base
      // selection is still dropped below wherever the others are, to keep the
      // four kinds mutually exclusive.
      if (drag.type === "selectRect") {
        // A box-mode marquee only ever starts on empty space, so a click here is a click
        // on nothing: a double click clears the selection, the way it does on empty space
        // with the mode off. Gated on `fromBoxMode` so the Ctrl/Cmd path below is untouched —
        // clearing there would break Ctrl+click, and reading the modifier at mouseup
        // cannot fix it, since the player may let go of the key before the button.
        // Not in `add` mode: there a box only ever adds, so a tap on nothing that wiped
        // the selection would undo the work the mode exists to make possible.
        if (movedDist < clickThreshold && drag.fromBoxMode && !drag.boxAdds) {
          if (emptyClickClears()) clearSelection();
          return;
        }
        // Ctrl/Cmd + click (no drag) on an owned entity toggles its selection. The sun
        // test is hit-tested at every zoom, matching findSunAt/findBlackHoleAt in
        // handleMouseDown, so an owned sun stays toggleable on the minimap.
        if (movedDist < clickThreshold) {
          const [cx, cy] = screenToWorld(e.clientX, e.clientY);
          const isZoomedOut = cameraRef.current.zoom < ZOOMED_OUT_GRID_THRESHOLD;
          const sunId = findSunAt(cx, cy);
          if (sunId !== null) {
            const sun = conn.db.sun2.sun_id.find(sunId);
            if (sun && hexOfOrNull(sun.ownerId) === myIdentity) {
              handleSunSelectToggle(sunId);
            }
            return;
          }
          const planetId = isZoomedOut ? findPlanetInGridCell(cx, cy) : findPlanetAt(cx, cy);
          if (planetId !== null) {
            const planet = conn.db.planet.planetId.find(planetId);
            if (planet && hexOfOrNull(planet.ownerId) === myIdentity) {
              handlePlanetSelectToggle(planetId);
            }
          }
          return;
        }
        const [ax, ay] = screenToWorld(drag.startScreenX, drag.startScreenY);
        const [bx, by] = screenToWorld(e.clientX, e.clientY);
        const minX = Math.min(ax, bx), maxX = Math.max(ax, bx);
        const minY = Math.min(ay, by), maxY = Math.max(ay, by);
        // A box drawn in box-select mode replaces the selection; Shift, the mode's own
        // `add` state and the Ctrl/Cmd marquee all add to it instead. So an empty
        // replacing box clears, which is what a box drawn around nothing should do.
        if (drag.fromBoxMode && !drag.boxAdds && !e.shiftKey) {
          selectedPlanetIdsRef.current.clear();
          selectedSunIdsRef.current.clear();
          selectedBlackHoleIdsRef.current.clear();
          selectedBaseIdsRef.current.clear();
        }
        // Every owned row of one kind whose world position falls in the dragged box.
        // Shared by the three kinds below; only the row accessors differ.
        const boxedOwnIds = <T,>(
          rows: Iterable<T>,
          getOwner: (row: T) => Identity | null | undefined,
          getPos: (row: T) => [number, number],
          getId: (row: T) => bigint,
        ): bigint[] => {
          const ids: bigint[] = [];
          for (const row of rows) {
            if (hexOfOrNull(getOwner(row)) !== myIdentity) continue;
            const [px, py] = getPos(row);
            if (px >= minX && px <= maxX && py >= minY && py <= maxY) ids.push(getId(row));
          }
          return ids;
        };

        const boxedPlanetIds = boxedOwnIds(
          conn.db.planet.iter(),
          (p) => p.ownerId,
          (p) => [p.positionX * GRID_UNIT, p.positionY * GRID_UNIT],
          (p) => p.planetId,
        );
        if (boxedPlanetIds.length > 0) {
          for (const id of boxedPlanetIds) selectedPlanetIdsRef.current.add(id);
          selectedSunIdsRef.current.clear();
          selectedBlackHoleIdsRef.current.clear();
          selectedBaseIdsRef.current.clear();
          syncSelCounts();
          return;
        }
        const boxedSunIds = boxedOwnIds(
          conn.db.sun2.iter(),
          (s) => s.ownerId,
          (s) => [s.positionX * GRID_UNIT, s.positionY * GRID_UNIT],
          (s) => s.sunId,
        );
        if (boxedSunIds.length > 0) {
          for (const id of boxedSunIds) selectedSunIdsRef.current.add(id);
          selectedPlanetIdsRef.current.clear();
          selectedBlackHoleIdsRef.current.clear();
          selectedBaseIdsRef.current.clear();
          syncSelCounts();
          return;
        }
        const boxedBlackHoleIds = boxedOwnIds(
          conn.db.black_hole.iter(),
          (bh) => bh.ownerId,
          (bh) => [bh.positionX * GRID_UNIT, bh.positionY * GRID_UNIT],
          (bh) => bh.galaxyId,
        );
        if (boxedBlackHoleIds.length > 0) {
          for (const id of boxedBlackHoleIds) selectedBlackHoleIdsRef.current.add(id);
          selectedPlanetIdsRef.current.clear();
          selectedSunIdsRef.current.clear();
          selectedBaseIdsRef.current.clear();
        }
        syncSelCounts();
        return;
      }

      // Click on a black hole → open its radial (collapse) menu.
      if (drag.type === "pan" && drag.sourceBlackHoleGalaxyId !== undefined) {
        if (movedDist < clickThreshold) {
          // With a selection live, this click is its group attack target (mirrors group
          // sun→sun / planet→sun); otherwise open the collapse menu.
          if (sendSelectionAt("blackhole", drag.sourceBlackHoleGalaxyId)) return;
          const bh = conn.db.black_hole.galaxyId.find(drag.sourceBlackHoleGalaxyId);
          if (bh) {
            const [sx, sy] = worldToScreen(bh.positionX * GRID_UNIT, bh.positionY * GRID_UNIT);
            setPlanetPopup(null);
            setSunPopup(null);
            setBlackHolePopup({ galaxyId: drag.sourceBlackHoleGalaxyId, screenX: sx, screenY: sy });
          }
        }
        return;
      }

      // Click on a comet. A comet has no level, no automation and cannot be given away, so
      // its only ring is the emote ring, opened directly on your own. It is a group-attack
      // target, and clicking someone else's opens their player panel.
      if (drag.type === "pan" && drag.sourceCometId !== undefined) {
        if (movedDist < clickThreshold) {
          if (sendSelectionAt("comet", drag.sourceCometId)) return;
          const comet = conn.db.meteorite2.meteoriteId.find(drag.sourceCometId);
          if (comet && hexOfOrNull(comet.ownerId) === myIdentity) {
            setEmotePopup({ target: emoteTarget("comet", drag.sourceCometId), screenX: e.clientX, screenY: e.clientY });
          } else if (comet?.ownerId && onPlayerSelect) {
            onPlayerSelect(hexOf(comet.ownerId));
          }
        }
        return;
      }

      // Click on a base: your own opens its ring, anyone else's is a group-attack target.
      if (drag.type === "pan" && drag.sourceBaseId !== undefined) {
        if (movedDist < clickThreshold) {
          const base = conn.db.base.baseId.find(drag.sourceBaseId);
          if (base && hexOfOrNull(base.ownerId) === myIdentity && toggledByTap("base", drag.sourceBaseId)) return;
          if (sendSelectionAt("base", drag.sourceBaseId)) return;
          if (base && hexOfOrNull(base.ownerId) === myIdentity) {
            setBasePopup({ baseId: drag.sourceBaseId, screenX: e.clientX, screenY: e.clientY });
          } else if (base && openForeignRing("base", drag.sourceBaseId, base.ownerId, e.clientX, e.clientY)) {
            return;
          } else if (base?.ownerId && onPlayerSelect) {
            onPlayerSelect(hexOf(base.ownerId));
          }
        }
        return;
      }

      // Double click on empty space (no entity under cursor) clears any selection.
      if (drag.type === "pan" && drag.sourceSunId === undefined && drag.sourcePlanetId === undefined
          && drag.sourceBaseId === undefined && drag.sourceCometId === undefined) {
        // A pan the pinch handed over to the finger left behind is not a tap on nothing.
        if (movedDist < clickThreshold && !drag.afterPinch && emptyClickClears()) {
          clearSelection();
        }
        return;
      }

      // Detect click on non-owned sun (pan with no movement)
      if (drag.type === "pan" && drag.sourceSunId !== undefined) {
        if (movedDist < clickThreshold) {
          // With a selection live, this click is its group attack target (sun→sun or
          // planet→sun, whichever is selected — never both, the sets are exclusive).
          const sun = conn.db.sun2.sun_id.find(drag.sourceSunId);
          const own = sun != null && hexOfOrNull(sun.ownerId) === myIdentity;
          if (own && toggledByTap("sun", drag.sourceSunId)) return;
          if (sendSelectionAt("sun", drag.sourceSunId)) return;
          // Only a zoomed-out tap reaches here with a sun of your own (zoomed in it is a
          // launch source): bring it to launching zoom rather than opening your own card.
          if (own && sun) {
            zoomToLaunch(sun.positionX * GRID_UNIT, sun.positionY * GRID_UNIT);
          } else if (sun && openForeignRing("sun", drag.sourceSunId, sun.ownerId, e.clientX, e.clientY)) {
            return;
          } else if (sun?.ownerId && onPlayerSelect) {
            onPlayerSelect(hexOf(sun.ownerId));
          }
        }
        return;
      }

      // Detect click on non-owned planet (pan with no movement)
      if (drag.type === "pan" && drag.sourcePlanetId !== undefined) {
        if (movedDist < clickThreshold) {
          const planet = conn.db.planet.planetId.find(drag.sourcePlanetId);
          const own = planet != null && hexOfOrNull(planet.ownerId) === myIdentity;
          if (own && toggledByTap("planet", drag.sourcePlanetId)) return;
          // With planets selected, this click is the group attack target for all of them.
          if (sendSelectionAt("planet", drag.sourcePlanetId)) {
            setPlanetPopup(null);
            return;
          }
          // Only a zoomed-out tap reaches here with a planet of your own, as for suns above.
          if (own && planet) {
            zoomToLaunch(planet.positionX * GRID_UNIT, planet.positionY * GRID_UNIT);
          } else if (planet && openForeignRing("planet", drag.sourcePlanetId, planet.ownerId, e.clientX, e.clientY)) {
            return;
          } else if (planet?.ownerId && onPlayerSelect) {
            onPlayerSelect(hexOf(planet.ownerId));
          }
        }
        return;
      }

      // Shipyard launch: from your own base at a sun, a black hole, or (from a Warp Gate) a
      // friendly gate. Always opens the send dial, which is where the jump is picked.
      if (drag.type === "launch" && drag.sourceBaseId !== undefined) {
        const sourceBaseId = drag.sourceBaseId;
        if (movedDist < clickThreshold) {
          if (toggledByTap("base", sourceBaseId)) return;
          if (sendSelectionAt("base", sourceBaseId)) return;
          setBasePopup({ baseId: sourceBaseId, screenX: e.clientX, screenY: e.clientY });
          return;
        }
        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        launchesSeenRef.current++;
        const src = conn.db.base.baseId.find(sourceBaseId);
        const shipyard = !!src && hasShipyard(baseEffectiveModules(getDerived(), src));
        const bh = findBlackHoleAt(wx, wy);
        const sunId = bh === null ? findSunAt(wx, wy) : null;
        if ((bh !== null || sunId !== null) && !shipyard) {
          showFlash(t("drop.needsShipyard"), wx, wy);
          return;
        }
        if (bh !== null) {
          openAttackMenu([sourceBaseId], ATTACK.baseBlackHole, bh);
          return;
        }
        if (sunId !== null) {
          openAttackMenu([sourceBaseId], ATTACK.baseSun, sunId);
          return;
        }
        const targetBaseId = findBaseAt(wx, wy);
        if (targetBaseId !== null && targetBaseId !== sourceBaseId) {
          openAttackMenu([sourceBaseId], baseToBaseDescriptor([sourceBaseId], targetBaseId), targetBaseId);
          return;
        }
        if (findPlanetAt(wx, wy) !== null || findMeteoriteAt(wx, wy) !== null) {
          showFlash(t("drop.planetFromBase"), wx, wy);
        }
        return;
      }

      // Sun-to-sun launch
      if (drag.type === "launch" && drag.sourceSunId !== undefined) {
        if (movedDist < clickThreshold) {
          // With a selection live, a click designates this sun as the send target
          // (reinforce, since it's your own) — same as clicking any other sun, and same
          // whether the live selection holds suns or planets. Otherwise open its
          // management radial menu (the Select button there starts/extends a selection).
          if (toggledByTap("sun", drag.sourceSunId)) return;
          if (sendSelectionAt("sun", drag.sourceSunId)) return;
          const sun = conn.db.sun2.sun_id.find(drag.sourceSunId);
          if (sun) {
            const [sx, sy] = worldToScreen(sun.positionX * GRID_UNIT, sun.positionY * GRID_UNIT);
            setPlanetPopup(null);
            setSunPopup({ sunId: drag.sourceSunId, screenX: sx, screenY: sy });
          }
          return;
        }

        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        const keys = keysRef.current;
        // Modifier precedence: SPACE (automate) wins, then C (send exactly enough to take
        // the target), then a digit (send that percentage). Each returns before the next is
        // read, so holding two never combines them.
        const exactMode = heldExactSend(keys);
        launchesSeenRef.current++;

        // Dropped on a black hole → sun attacks it (super-probes convert
        // MEGAPROBE_COST:1 into megaprobes on arrival).
        const targetBhGalaxyId = findBlackHoleAt(wx, wy);
        if (targetBhGalaxyId !== null) {
          if (keys.has(" ")) {
            // Quick SPACE-drag uses the default (one megaprobe) threshold; use the
            // radial menu's Repeat mode to pick a custom one.
            // Raised to the crossing floor when the relay leaves its galaxy: below it the
            // sun would drain into a border that converts the payload to zero, forever.
            // No range at all means the target galaxy takes nothing, so there is no relay
            // to set — say so rather than send one the server refuses.
            const srcGalaxy = conn.db.sun2.sun_id.find(drag.sourceSunId)?.galaxyId;
            const range = srcGalaxy === undefined ? null : relayThresholdRange(
              ATTACK.sunBlackHole.key,
              crossLossPctFor(conn.db.galaxy.iter(), srcGalaxy, targetBhGalaxyId),
            );
            const threshold = quickAutomationThreshold(ATTACK.sunBlackHole, range);
            if (threshold === null) {
              showFlash(t("flash.unreachableGalaxy"), wx, wy);
              return;
            }
            conn.reducers.setSunBlackHoleAttackAutomation({ sourceSunId: drag.sourceSunId, targetGalaxyId: targetBhGalaxyId, threshold });
            showToast(t("toast.autoRelayAt", threshold));
            forceUpdate((n) => n + 1);
            return;
          }
          // A black hole never changes hands, so the quote is always `none` here and this
          // falls straight through. Kept for symmetry with the other three pairings rather
          // than special-cased.
          if (exactMode && trySendExact(drag.sourceSunId, ATTACK.sunBlackHole, targetBhGalaxyId, wx, wy)) return;
          const source = conn.db.sun2.sun_id.find(drag.sourceSunId);
          const maxProbes = (source ? probesOf(source) : 0);
          const quickPercent = heldQuickPercent(keys);
          // Crossing a galaxy border costs that galaxy's toll at launch, so the floor
          // there is higher — anything under it converts to zero on arrival and the
          // super-probes are simply gone. Same number the server checks. Infinity for an
          // unreachable galaxy sends the drag to the menu, which explains it.
          const bhLoss = source == null
            ? UNREACHABLE_LOSS_PCT
            : launchToll(
                getDerived(),
                source,
                crossLossPctFor(conn.db.galaxy.iter(), source.galaxyId, targetBhGalaxyId),
              );
          const bhFloor = payloadFloor(ATTACK.sunBlackHole.key, 0, bhLoss) ?? Infinity;
          if (maxProbes >= bhFloor && quickPercent !== undefined && !pactForbids("blackhole", targetBhGalaxyId)) {
            // Trimmed to what converts, so the percentage never pays for super-probes that
            // arrive as a fraction of a megaprobe and are destroyed.
            const raw = computeSendCount(maxProbes, quickPercent, 1);
            const count = lossFreePayload(raw, unitCostFor(ATTACK.sunBlackHole.key, 0), bhLoss) ?? raw;
            if (count >= bhFloor && count <= maxProbes) {
              conn.reducers.launchSunSwarmAtBlackHole({ sourceSunId: drag.sourceSunId, targetGalaxyId: targetBhGalaxyId, probeCount: BigInt(count) });
            } else {
              // The percentage rounded below one arriving megaprobe, so nothing would land.
              showFlash(t("flash.belowMegaprobeFloor", quickPercent, bhFloor), wx, wy);
            }
          } else {
            openAttackMenu([drag.sourceSunId], ATTACK.sunBlackHole, targetBhGalaxyId);
          }
          return;
        }

        const targetSunId = findSunAt(wx, wy);
        if (targetSunId === null || targetSunId === drag.sourceSunId) {
          // Released on a planet: a sun swarm has nowhere to go there. Empty space is a
          // deliberate cancel and stays silent.
          if (findPlanetAt(wx, wy) !== null) {
            showFlash(t("flash.sunSwarmsTargets"), wx, wy);
          }
          return;
        }

        // If SPACE is held, set sun attack automation — allowed even when the
        // source has 0 super-probes (the automation fires once probes build up).
        if (keys.has(" ")) {
          // At the floor, not the probe-scale default: see `quickAutomationThreshold`. The
          // Repeat mode is where a larger bank is picked.
          const srcGalaxy = conn.db.sun2.sun_id.find(drag.sourceSunId)?.galaxyId;
          const tgtGalaxy = conn.db.sun2.sun_id.find(targetSunId)?.galaxyId;
          const range = srcGalaxy === undefined || tgtGalaxy === undefined ? null : relayThresholdRange(
            ATTACK.sunSun.key,
            crossLossPctFor(conn.db.galaxy.iter(), srcGalaxy, tgtGalaxy),
          );
          const threshold = quickAutomationThreshold(ATTACK.sunSun, range);
          if (threshold === null) {
            showFlash(t("flash.unreachableGalaxy"), wx, wy);
            return;
          }
          conn.reducers.setSunAttackAutomation({
            sourceSunId: drag.sourceSunId,
            targetSunId,
            threshold,
          });
          showToast(t("toast.autoRelayAt", threshold));
          forceUpdate((n) => n + 1);
          return;
        }

        if (exactMode && trySendExact(drag.sourceSunId, ATTACK.sunSun, targetSunId, wx, wy)) return;

        const source = conn.db.sun2.sun_id.find(drag.sourceSunId);
        if (!source) return;
        const target = conn.db.sun2.sun_id.find(targetSunId);
        if (!target) return;

        const maxProbes = probesOf(source);

        const quickPercent = heldQuickPercent(keys);

        // A relay stays in tier, so within a galaxy one super-probe is enough; across a
        // border the toll destroys anything under `minPayloadFor(1, toll)` outright, and
        // the server refuses it. The radial menu enforces the same floor via `outOfRange`.
        const relayLoss = launchToll(
          getDerived(),
          source,
          crossLossPctFor(conn.db.galaxy.iter(), source.galaxyId, target.galaxyId),
        );
        const relayFloor = payloadFloor(ATTACK.sunSun.key, 0, relayLoss) ?? Infinity;
        if (maxProbes >= relayFloor && quickPercent !== undefined && !pactForbids("sun", targetSunId)) {
          // Quick send when number key held — skip slider. Trimmed to what survives the
          // border whole; inside a galaxy the toll is 0 and nothing moves.
          const raw = computeSendCount(maxProbes, quickPercent, 1);
          const count = lossFreePayload(raw, 1, relayLoss) ?? raw;
          if (count >= relayFloor && count <= maxProbes) {
            conn.reducers.launchSunSwarm({ sourceSunId: drag.sourceSunId, targetSunId, probeCount: BigInt(count) });
          } else {
            showFlash(t("flash.belowBorderSuperProbes", quickPercent, relayFloor), wx, wy);
          }
        } else {
          openAttackMenu([drag.sourceSunId], ATTACK.sunSun, targetSunId);
        }
        return;
      }

      // If it was a launch drag, check if it was actually a click (no movement)
      if (drag.type === "launch" && drag.sourcePlanetId !== undefined) {
        if (movedDist < clickThreshold) {
          // With a selection live, a click designates this planet as the send target
          // (reinforce, since it's your own) — same as clicking any other planet. A sun
          // selection can never reach a planet (sendSelectionAt tries it and fails), so
          // this only ever fires for a planet selection; kept as sendSelectionAt anyway
          // so every click branch dispatches a selection the same way. Otherwise open
          // its management radial menu (the Select button there starts/extends one).
          if (toggledByTap("planet", drag.sourcePlanetId)) return;
          if (sendSelectionAt("planet", drag.sourcePlanetId)) return;
          const sourcePlanet = conn.db.planet.planetId.find(drag.sourcePlanetId);
          if (sourcePlanet) {
            const [sx, sy] = worldToScreen(sourcePlanet.positionX * GRID_UNIT, sourcePlanet.positionY * GRID_UNIT);
            // The tap a phone player tries first, before they have sent anything.
            if (!wasTracked("first_send")) trackOnce("own_planet_menu");
            setSunPopup(null);
            setPlanetPopup({
              planetId: drag.sourcePlanetId,
              screenX: sx,
              screenY: sy,
            });
          }
          return;
        }

        // A drag-and-drop is a single-source action: drop any active multi-selection
        // and do the usual one-planet attack/reinforce.
        if (
          selectedPlanetIdsRef.current.size > 0 ||
          selectedSunIdsRef.current.size > 0 ||
          selectedBlackHoleIdsRef.current.size > 0 ||
          selectedBaseIdsRef.current.size > 0
        ) {
          clearSelection();
        }

        const [wx, wy] = screenToWorld(e.clientX, e.clientY);
        const targetId = findPlanetAt(wx, wy);
        launchesSeenRef.current++;
        {
          const onBody = targetId !== null || findBodyAt(wx, wy, true) !== null;
          const cellX = Math.round(wx / GRID_UNIT) * GRID_UNIT;
          const cellY = Math.round(wy / GRID_UNIT) * GRID_UNIT;
          const result = onBody ? "on_body" : findBodyAt(cellX, cellY, true) !== null ? "near_miss" : "empty";
          trackFirstN("drag_end", DRAG_END_REPORTS, { result });
        }

        const keys = keysRef.current;
        // See the sun branch for the precedence: SPACE, then C, then G, then a digit.
        const exactMode = heldExactSend(keys);
        const defendMode = !exactMode && heldDefendSend(keys);
        const quickPercent = heldQuickPercent(keys);

        // Dropped on a planet target.
        if (targetId !== null && targetId !== drag.sourcePlanetId) {
          // If SPACE is held, set attack automation instead of launching
          if (keys.has(" ")) {
            // Quick SPACE-drag setup uses the default threshold; use the radial
            // menu's Repeat mode to pick a custom one.
            // Clamped into the range `set_attack_automation` enforces rather than
            // trusting the literal to sit inside it, which is only true today because
            // both constants happen to be 100/10,000.
            const ppSource = conn.db.planet.planetId.find(drag.sourcePlanetId);
            const ppTarget = conn.db.planet.planetId.find(targetId);
            const ppRange = ppSource && ppTarget ? relayThresholdRange(
              ATTACK.planetPlanet.key,
              crossLossPctFor(conn.db.galaxy.iter(), ppSource.galaxyId, ppTarget.galaxyId),
            ) : null;
            const threshold = quickAutomationThreshold(ATTACK.planetPlanet, ppRange);
            if (threshold === null) {
              showFlash(t("flash.unreachableGalaxy"), wx, wy);
              return;
            }
            conn.reducers.setAttackAutomation({ sourcePlanetId: drag.sourcePlanetId, targetPlanetId: targetId, threshold });
            showToast(t("toast.autoAttackAt", threshold));
            forceUpdate((n) => n + 1);
            return;
          }

          if (exactMode && trySendExact(drag.sourcePlanetId, ATTACK.planetPlanet, targetId, wx, wy)) return;
          if (defendMode && trySendExact(drag.sourcePlanetId, ATTACK.planetPlanet, targetId, wx, wy, true)) return;

          const source = conn.db.planet.planetId.find(drag.sourcePlanetId);
          if (!source) return;
          const target = conn.db.planet.planetId.find(targetId);
          if (!target) return;
          const [srcInterval, srcRate] = effectiveStats(getDerived(), source);
          const maxProbes = computeProbes(probesOf(source), source.level, source.ownerId != null, Math.max(0, serverNow() - Number(source.lastUpdateTick.toMillis())), srcInterval, srcRate);
          // Same tier, so one probe reaches a target in this galaxy; across a border the
          // toll destroys anything under `minPayloadFor(1, toll)` and the server refuses
          // it. Infinity for an unreachable galaxy sends the drag to the menu.
          const planetLoss = launchToll(
            getDerived(),
            source,
            crossLossPctFor(conn.db.galaxy.iter(), source.galaxyId, target.galaxyId),
          );
          const planetFloor = payloadFloor(
            ATTACK.planetPlanet.key, ...planetSpecInputs(source), planetLoss,
          ) ?? Infinity;

          if (maxProbes >= planetFloor && quickPercent !== undefined && !pactForbids("planet", targetId)) {
            // Quick send when number key held — skip slider. Trimmed to what survives the
            // border whole; inside a galaxy the toll is 0 and nothing moves.
            const raw = computeSendCount(maxProbes, quickPercent, 1);
            const count = lossFreePayload(raw, 1, planetLoss) ?? raw;
            if (count >= planetFloor && count <= maxProbes) {
              ATTACK.planetPlanet.launch(conn, { sourceId: drag.sourcePlanetId, targetId, count });
            } else {
              showFlash(t("flash.belowBorderProbes", quickPercent, planetFloor), wx, wy);
            }
          } else {
            // Show the attack/reinforce radial menu (single source from this drag)
            openAttackMenu([drag.sourcePlanetId], ATTACK.planetPlanet, targetId);
          }
          return;
        }

        // Planets cannot attack a black hole directly — only suns can (super-probes
        // convert into megaprobes there). Dropping a planet swarm on a black hole is
        // an explicit no-op so it can never fall through to an attack.
        if (findBlackHoleAt(wx, wy) !== null) {
          showFlash(t("flash.planetsCannotReachBlackHole"), wx, wy);
          return;
        }

        // Otherwise: dropped on a sun → planet attacks the sun (probes convert
        // 100:1 into super-probes on arrival). Same flow as a planet attack, no warning.
        const targetSunId = findSunAt(wx, wy);
        if (targetSunId !== null) {
          // If SPACE is held, set planet→sun attack automation instead of launching.
          if (keys.has(" ")) {
            // Quick SPACE-drag setup uses the default threshold; use the radial
            // menu's Repeat mode to pick a custom one.
            // Raised to the crossing floor when the relay leaves its galaxy: below it the
            // planet would drain into a border that converts the payload to zero, forever.
            const srcGalaxyId = conn.db.planet.planetId.find(drag.sourcePlanetId)?.galaxyId;
            const tgtGalaxyId = conn.db.sun2.sun_id.find(targetSunId)?.galaxyId;
            const psRange = srcGalaxyId === undefined || tgtGalaxyId === undefined
              ? null
              : relayThresholdRange(
                  ATTACK.planetSun.key,
                  crossLossPctFor(conn.db.galaxy.iter(), srcGalaxyId, tgtGalaxyId),
                );
            const threshold = quickAutomationThreshold(ATTACK.planetSun, psRange);
            if (threshold === null) {
              showFlash(t("flash.unreachableGalaxy"), wx, wy);
              return;
            }
            conn.reducers.setPlanetSunAttackAutomation({ sourcePlanetId: drag.sourcePlanetId, targetSunId, threshold });
            showToast(t("toast.autoAttackAt", threshold));
            forceUpdate((n) => n + 1);
            return;
          }
          if (exactMode && trySendExact(drag.sourcePlanetId, ATTACK.planetSun, targetSunId, wx, wy)) return;

          const source = conn.db.planet.planetId.find(drag.sourcePlanetId);
          if (!source) return;
          const [srcInterval, srcRate] = effectiveStats(getDerived(), source);
          const maxProbes = computeProbes(probesOf(source), source.level, source.ownerId != null, Math.max(0, serverNow() - Number(source.lastUpdateTick.toMillis())), srcInterval, srcRate);
          // Crossing a galaxy border costs that galaxy's toll at launch, so the floor
          // there is higher — anything under it converts to zero on arrival and the probes
          // are simply gone. Same number the server checks. Infinity for an unreachable
          // galaxy sends the drag to the menu, which explains it.
          const sunGalaxyId = conn.db.sun2.sun_id.find(targetSunId)?.galaxyId;
          const sunLoss = sunGalaxyId === undefined
            ? UNREACHABLE_LOSS_PCT
            : crossLossPctFor(conn.db.galaxy.iter(), source.galaxyId, sunGalaxyId);
          const sunFloor = payloadFloor(
            ATTACK.planetSun.key, ...planetSpecInputs(source), sunLoss,
          ) ?? Infinity;
          if (maxProbes >= sunFloor && quickPercent !== undefined && !pactForbids("sun", targetSunId)) {
            // Trimmed to whole super-probes, at this source's own conversion cost — the
            // probes above the last one would be debited and destroyed on arrival.
            const raw = computeSendCount(maxProbes, quickPercent, 1);
            const count = lossFreePayload(
              raw, unitCostFor(ATTACK.planetSun.key, ...planetSpecInputs(source)), sunLoss,
            ) ?? raw;
            // A sun attack needs at least one whole ARRIVING super-probe; skip otherwise.
            if (count >= sunFloor && count <= maxProbes) {
              ATTACK.planetSun.launch(conn, { sourceId: drag.sourcePlanetId, targetId: targetSunId, count });
            } else {
              // The percentage rounded below one arriving super-probe, so nothing would land.
              showFlash(t("flash.belowSuperProbeFloor", quickPercent, sunFloor), wx, wy);
            }
          } else {
            openAttackMenu([drag.sourcePlanetId], ATTACK.planetSun, targetSunId);
          }
          return;
        }

        // Dropped on a comet: an ordinary planet fight, nothing converts.
        const targetCometId = findMeteoriteAt(wx, wy);
        if (targetCometId !== null) {
          openAttackMenu([drag.sourcePlanetId], ATTACK.planetComet, targetCometId);
          return;
        }

        // Dropped on a base: capture a neutral one or reinforce one already held. Probes
        // convert at the flat SUPERPROBE_COST on arrival, so this is the sun flow without
        // the Conversion discount.
        const targetBaseId = findBaseAt(wx, wy);
        if (targetBaseId !== null) {
          openAttackMenu([drag.sourcePlanetId], ATTACK.planetBase, targetBaseId);
          return;
        }

        // Dropped on empty space: raise a dormant base of the player's own on that cell. Free and instant, so
        // there is nothing to slide — the confirmation is the whole interaction. The
        // modifier shortcuts have no meaning here and must not silently do something else.
        const cell = { x: Math.round(wx / GRID_UNIT), y: Math.round(wy / GRID_UNIT) };
        if (findBodyAt(cell.x * GRID_UNIT, cell.y * GRID_UNIT, true) !== null) {
          return; // a body the pointer missed but the cell holds; treat as a cancel
        }
        if (keys.has(" ") || keys.has("c") || keys.has("C") || heldDefendSend(keys) || quickPercent !== undefined) {
          showFlash(t("flash.raiseNoModifiers"), wx, wy);
          return;
        }
        setRaisePrompt(cell);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

      // A trackpad pinch arrives as ctrl + wheel and zooms by its (clamped) delta; a plain
      // wheel notch steps by a tenth. Either keeps the world point under the cursor fixed.
      const factor = e.ctrlKey
        ? wheelZoomFactor(e.deltaY, e.deltaMode)
        : e.deltaY > 0
          ? 0.9
          : 1.1;
      Object.assign(
        cameraRef.current,
        zoomCameraAt(cameraRef.current, { x: e.clientX, y: e.clientY }, screenCentre(), factor, clampZoom),
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Text fields never, and navigation keys only with nothing else focused: an arrow key
      // that moves between a ring's items or a panel's tabs must not also pan the camera.
      if (!mapOwnsKey(e.key, e.target as HTMLElement | null, { canvas, body: document.body })) return;
      // Before `keysRef`: an arrow key the cursor took must not also pan the camera.
      if (mapCursorKeyRef.current(e)) return;
      keysRef.current.add(e.key);
      // Escape backs out one layer at a time: whatever is open, then the selection, then
      // box-select mode. The collapse dialog cancels itself, so it counts as open here
      // and the selection survives it.
      if (e.key === "Escape") {
        if (menuOpenRef.current) {
          setPlanetPopup(null);
          setSunPopup(null);
          setBasePopup(null);
          setBlackHolePopup(null);
          setEmotePopup(null);
          setAttackSlider(null);
        } else if (
          selectedPlanetIdsRef.current.size > 0 ||
          selectedSunIdsRef.current.size > 0 ||
          selectedBlackHoleIdsRef.current.size > 0 ||
          selectedBaseIdsRef.current.size > 0
        ) {
          clearSelection();
        } else if (boxModeRef.current !== "off") {
          setBoxMode("off");
        } else if (cursorModeRef.current) {
          leaveCursorModeRef.current();
        }
        return;
      }
      // `e.repeat` guard: a held key fires keydown over and over, which would flip the
      // mode dozens of times a second.
      //
      // B is an on/off toggle, like the button. Adding to the selection is the Shift key on
      // a keyboard and the switch on the select bar on a touchscreen.
      if ((e.key === "b" || e.key === "B") && !e.repeat) {
        setBoxMode((m) => (m === "off" ? "replace" : "off"));
        return;
      }
      if (e.key === "=" || e.key === "+") {
        zoomBy(KEY_ZOOM_STEP);
      } else if (e.key === "-") {
        zoomBy(1 / KEY_ZOOM_STEP);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      // Always clear the key, even if released while a form field is focused —
      // otherwise a key pressed on the canvas and released over an input stays
      // "held" and silently forces automation/quick-% on the next drag.
      keysRef.current.delete(e.key);
      // Both cases: Shift released before a letter makes the keyup report the other case,
      // and the letter would otherwise stay "held" as C or G for every later drag.
      if (e.key.length === 1) {
        keysRef.current.delete(e.key.toLowerCase());
        keysRef.current.delete(e.key.toUpperCase());
      }
    };

    // Losing focus (Alt-Tab, clicking away) never fires keyup for held keys, so
    // clear everything to avoid a stuck modifier changing the next interaction.
    const handleWindowBlur = () => keysRef.current.clear();

    // Suppress the native context menu during Ctrl+drag marquee selection
    // (Ctrl+click otherwise opens it, especially on macOS) and throughout box-select
    // mode, where a right-click on the map is nearly always a mis-aimed box.
    const handleContextMenu = (e: MouseEvent) => {
      if (e.ctrlKey || e.metaKey || boxModeRef.current !== "off" || dragRef.current?.type === "selectRect") {
        e.preventDefault();
      }
    };

    // The pointer is gone, so nothing is hovered. Without this the group-launch preview
    // would stay pinned to the body the cursor left the canvas over.
    const handleMouseLeave = () => { hoverRef.current = null; };

    // A real mouse event. `handleMouseDown`/`handleMouseMove` are also the touch path's
    // entry points, so the per-gesture input settings are reset out here rather than
    // inside them: a touchscreen laptop switches between the two mid-session, and a mouse
    // wants neither the wider click slop nor the fingertip hit slop.
    const resetToMouseInput = () => {
      clickThreshold = MOUSE_CLICK_SLOP;
      hitSlopRef.current = 0;
    };
    const handleRealMouseDown = (e: MouseEvent) => { resetToMouseInput(); handleMouseDown(e); };
    const handleRealMouseMove = (e: MouseEvent) => { resetToMouseInput(); handleMouseMove(e); };

    canvas.addEventListener("mousedown", handleRealMouseDown);
    canvas.addEventListener("mousemove", handleRealMouseMove);
    // Mouseup on the window, not the canvas: a release over the top bar, over a side
    // panel or outside the window otherwise never ends the drag, leaving a marquee that
    // follows the cursor until the next click. Dragging to the edge and letting go is
    // routine with box select on. `mousemove` stays on the canvas so `hoverRef` keeps
    // meaning "the pointer is over the map".
    window.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("mouseleave", handleMouseLeave);
    canvas.addEventListener("contextmenu", handleContextMenu);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);

    // Touch support. One finger drives the mouse handlers through a synthesised
    // {clientX, clientY}; two fingers pinch-zoom and pan and never reach them.
    let lastTouchDist = 0;
    let lastTouchCenter = { x: 0, y: 0 };
    // A gesture is under way that started on the canvas. `touchend`/`touchcancel` are
    // bound to the window (see the registration below), so without this a tap on a button
    // in the top bar would come through here and get its default prevented.
    let touchActive = false;
    // A second finger has touched down during this gesture. Single-finger handling stays
    // off until every finger lifts: the drag origin recorded before the pinch no longer
    // means anything, and resuming from it snaps the camera by however far the pinch moved.
    let pinched = false;

    const endTouchGesture = () => {
      touchActive = false;
      pinched = false;
      lastTouchDist = 0;
      // A finger has no hover: drop the position the touch fed through handleMouseMove,
      // or the preview would stay on screen after the finger is lifted. While the touch was
      // live, the group-launch preview anchored on `dragRef` instead of this (see
      // `groupPreviewAnchor`) — `dragRef` is cleared separately by the mouse-up path this
      // calls into, so nulling only `hoverRef` here is enough.
      hoverRef.current = null;
    };

    const readPinch = (e: TouchEvent) => {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      return {
        dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY),
        center: { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 },
      };
    };

    // Long-press: a finger that rests on a body opens what a tap opens with no selection —
    // your own body's ring, anyone else's player card — whatever is selected. It is the
    // touch route to an enemy's card while a selection makes every tap a target, and to
    // your own body's ring (and its Reinforce) when a tap there edits the selection.
    let longPressTimer: number | null = null;
    let longPressStart = { x: 0, y: 0 };
    let longPressFired = false;
    const clearLongPress = () => {
      if (longPressTimer !== null) clearTimeout(longPressTimer);
      longPressTimer = null;
    };
    const fireLongPress = () => {
      longPressTimer = null;
      const drag = dragRef.current;
      if (!drag || drag.type === "selectRect" || drag.movedAt !== undefined) return;
      dragRef.current = null;
      setIsDragging(false);
      if (dragPinRef.current.planetId != null || dragPinRef.current.sunId != null) {
        dragPinRef.current = {};
        refreshPins();
      }
      longPressFired = true;
      if (openBodyInfo(drag, longPressStart.x, longPressStart.y)) haptic("confirm");
    };
    // The no-selection tap of each body kind, reached by long-press. False when there was
    // nothing under the finger to open.
    const openBodyInfo = (drag: DragState, sx: number, sy: number): boolean => {
      const ownerCard = (owner: Identity | null | undefined) => {
        if (!owner || !onPlayerSelect) return false;
        onPlayerSelect(hexOf(owner));
        return true;
      };
      setPlanetPopup(null);
      setSunPopup(null);
      setBasePopup(null);
      setBlackHolePopup(null);
      if (drag.sourcePlanetId !== undefined) {
        const planet = conn.db.planet.planetId.find(drag.sourcePlanetId);
        if (!planet) return false;
        if (hexOfOrNull(planet.ownerId) !== myIdentity) return ownerCard(planet.ownerId);
        const [px, py] = worldToScreen(planet.positionX * GRID_UNIT, planet.positionY * GRID_UNIT);
        setPlanetPopup({ planetId: drag.sourcePlanetId, screenX: px, screenY: py });
        return true;
      }
      if (drag.sourceSunId !== undefined) {
        const sun = conn.db.sun2.sun_id.find(drag.sourceSunId);
        if (!sun) return false;
        if (hexOfOrNull(sun.ownerId) !== myIdentity) return ownerCard(sun.ownerId);
        const [px, py] = worldToScreen(sun.positionX * GRID_UNIT, sun.positionY * GRID_UNIT);
        setSunPopup({ sunId: drag.sourceSunId, screenX: px, screenY: py });
        return true;
      }
      if (drag.sourceBaseId !== undefined) {
        const base = conn.db.base.baseId.find(drag.sourceBaseId);
        if (!base) return false;
        if (hexOfOrNull(base.ownerId) !== myIdentity) return ownerCard(base.ownerId);
        setBasePopup({ baseId: drag.sourceBaseId, screenX: sx, screenY: sy });
        return true;
      }
      if (drag.sourceCometId !== undefined) {
        const comet = conn.db.meteorite2.meteoriteId.find(drag.sourceCometId);
        if (!comet) return false;
        if (hexOfOrNull(comet.ownerId) !== myIdentity) return ownerCard(comet.ownerId);
        setEmotePopup({ target: emoteTarget("comet", drag.sourceCometId), screenX: sx, screenY: sy });
        return true;
      }
      if (drag.sourceBlackHoleGalaxyId !== undefined) {
        const bh = conn.db.black_hole.galaxyId.find(drag.sourceBlackHoleGalaxyId);
        if (!bh) return false;
        if (hexOfOrNull(bh.ownerId) !== myIdentity) return ownerCard(bh.ownerId);
        const [px, py] = worldToScreen(bh.positionX * GRID_UNIT, bh.positionY * GRID_UNIT);
        setBlackHolePopup({ galaxyId: drag.sourceBlackHoleGalaxyId, screenX: px, screenY: py });
        return true;
      }
      return false;
    };

    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      touchActive = true;
      clearLongPress();
      if (e.touches.length === 1 && !pinched) {
        clickThreshold = TOUCH_CLICK_SLOP;
        hitSlopRef.current = touchSlopPx(PLANET_RADIUS, cameraRef.current.zoom) / cameraRef.current.zoom;
        const t = e.touches[0];
        longPressFired = false;
        handleMouseDown({ clientX: t.clientX, clientY: t.clientY } as MouseEvent);
        longPressStart = { x: t.clientX, y: t.clientY };
        longPressTimer = window.setTimeout(fireLongPress, LONG_PRESS_MS);
      } else if (e.touches.length === 2) {
        // Whatever the first finger started is abandoned: two fingers mean a pinch, and a
        // half-drawn launch or marquee must not commit when they lift. The drag source was
        // part of what the pin held, so the pin is told, as the touchcancel path does.
        dragRef.current = null;
        if (dragPinRef.current.planetId != null || dragPinRef.current.sunId != null) {
          dragPinRef.current = {};
          refreshPins();
        }
        setIsDragging(false);
        pinched = true;
        const { dist, center } = readPinch(e);
        lastTouchDist = dist;
        lastTouchCenter = center;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 1 && !pinched) {
        hitSlopRef.current = touchSlopPx(PLANET_RADIUS, cameraRef.current.zoom) / cameraRef.current.zoom;
        const t = e.touches[0];
        if (Math.hypot(t.clientX - longPressStart.x, t.clientY - longPressStart.y) >= TOUCH_CLICK_SLOP) clearLongPress();
        handleMouseMove({ clientX: t.clientX, clientY: t.clientY } as MouseEvent);
      } else if (e.touches.length === 2) {
        const { dist, center } = readPinch(e);
        // Anchored on the point between the fingers, the way handleWheel anchors on the
        // cursor, with the centroid's own movement applied first (`pinchCamera`).
        Object.assign(
          cameraRef.current,
          pinchCamera(
            cameraRef.current,
            { mid: lastTouchCenter, dist: lastTouchDist },
            { mid: center, dist },
            screenCentre(),
            clampZoom,
          ),
        );
        lastTouchDist = dist;
        lastTouchCenter = center;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchActive) return;
      e.preventDefault();
      clearLongPress();
      if (e.changedTouches.length === 1 && e.touches.length === 0 && !pinched) {
        const t = e.changedTouches[0];
        // A finger lifting off a target hides it, so a launch gets the wider drop grace;
        // every other release keeps the press grace set in touchmove.
        if (dragRef.current?.type === "launch") {
          hitSlopRef.current = touchDropSlopPx(PLANET_RADIUS, cameraRef.current.zoom) / cameraRef.current.zoom;
        }
        // A long-press already did what this press was for.
        if (!longPressFired) handleMouseUp({ clientX: t.clientX, clientY: t.clientY } as MouseEvent);
        longPressFired = false;
      }
      if (e.touches.length === 0) {
        endTouchGesture();
      } else if (e.touches.length === 1) {
        // Down to one finger after a pinch: that finger pans from where it is, instead of
        // the map holding still until it lifts. Marked, so lifting it is not taken for a
        // tap on empty space, which could complete a double tap that clears the selection.
        pinched = false;
        lastTouchDist = 0;
        const t = e.touches[0];
        dragRef.current = {
          type: "pan",
          afterPinch: true,
          startScreenX: t.clientX,
          startScreenY: t.clientY,
          currentScreenX: t.clientX,
          currentScreenY: t.clientY,
        };
        longPressStart = { x: t.clientX, y: t.clientY };
      }
    };

    // A system gesture took the touch away (notification shade, an incoming call, an edge
    // swipe). Without this the half-finished drag stays in `dragRef` and the next press
    // commits it from wherever the finger landed.
    const handleTouchCancel = () => {
      if (!touchActive) return;
      clearLongPress();
      longPressFired = false;
      dragRef.current = null;
      dragPinRef.current = {};
      // The drag source was part of what the pin held, so releasing it has to be told to the
      // pin. The mouseup path does this and this one did not, leaving a cancelled touch
      // holding a subscription until the next selection change.
      refreshPins();
      setIsDragging(false);
      endTouchGesture();
    };

    canvas.addEventListener("touchstart", handleTouchStart, { passive: false });
    canvas.addEventListener("touchmove", handleTouchMove, { passive: false });
    // On the window for the same reason as `mouseup`: a finger lifted over the top bar or
    // a side panel otherwise never ends the gesture. `touchActive` keeps this off every
    // touch that did not start on the map.
    window.addEventListener("touchend", handleTouchEnd, { passive: false });
    window.addEventListener("touchcancel", handleTouchCancel);

    return () => {
      canvas.removeEventListener("mousedown", handleRealMouseDown);
      canvas.removeEventListener("mousemove", handleRealMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
      canvas.removeEventListener("contextmenu", handleContextMenu);
      canvas.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", handleTouchCancel);
    };
  }, [conn, myIdentity, screenToWorld, worldToScreen, findPlanetAt, findPlanetInGridCell, findSunAt, findBlackHoleAt, openAttackMenu, sendSelectionAt, trySendGroup, clearSelection, onPlayerSelect, syncSelCounts, refreshPins, handlePlanetSelectToggle, handleSunSelectToggle, getDerived, showFlash, zoomBy]);

  // Apply the chosen percentage to each source individually and launch via the
  // descriptor. Sources below the conversion floor (`outOfRange`) are skipped, as is any
  // per-source count that would round below the floor — those would arrive as zero.
  //
  // `snapId` names the dial detent the player released on. The exact-send detent carries an
  // exact payload rather than a percentage: 1% of a mid-game stockpile is hundreds of
  // probes, so rounding the requirement up to a whole percent would overpay every time.
  // Every small send uses one point of the small-swarm allowance. The server holds back the
  // small ones past what is left without an error (see `send_reducer!`), so say so here, or
  // those bodies would just stay put.
  const warnHeldSmallSwarms = (key: Parameters<typeof smallSendThreshold>[0], counts: number[]) => {
    const threshold = smallSendThreshold(key);
    const small = counts.filter((count) => threshold > count).length;
    if (small === 0) return;
    const row = [...conn.db.player_rate_meter.iter()].find(
      (m) => hexOf(m.identity) === myIdentity && m.bucket === RATE_BUCKET_SMALL_SWARM,
    );
    const held = small - smallSwarmsLeft(row, serverNow());
    if (held > 0) showToast(t("toast.smallSwarmsHeld", held, 1000 / SMALL_SWARM_REGEN_MS), "error");
  };

  const handleAttackSend = (percent: number, snapId?: string) => {
    if (attackSlider) {
      const { descriptor, targetId, exact } = attackSlider;
      // The dial's G key. Priced again now rather than read off the mark, which is up to a
      // second old: an attack launched since then has to be in the count that leaves.
      if (snapId === EXACT_SNAP.defend) {
        const [s] = attackSlider.sources;
        const q = defendSendQuote(descriptor, targetId, attackSlider.sources);
        if (q.kind === "send") {
          warnHeldSmallSwarms(descriptor.key, [q.probes]);
          descriptor.launch(conn, { sourceId: s.id, targetId, count: q.probes });
          if (isClose(q)) showToast(t("flash.defendClose"), "error");
        } else {
          // `none` here means the attack landed between the dial opening and the key.
          showToast(defendNoteFor(t, q) ?? t("flash.defendNothing"), "error");
        }
        setAttackSlider(null);
        return;
      }
      const mark = exact && snapId === EXACT_SNAP[exact.reason] ? exact : undefined;
      if (mark) {
        // Single source by construction (see `exactSendQuote`), so there is one launch.
        const [s] = attackSlider.sources;
        warnHeldSmallSwarms(descriptor.key, [mark.probes]);
        descriptor.launch(conn, { sourceId: s.id, targetId, count: mark.probes, viaGateId: attackSlider.jump?.via ?? undefined });
        setAttackSlider(null);
        return;
      }
      // One bulk call for the whole selection rather than one launch per source: a
      // box-select is uncapped, and firing N reducers for one gesture is exactly the
      // traffic shape the server's burst-rate gate is looking for.
      const sources: BulkLaunchSource[] = [];
      for (const s of attackSlider.sources) {
        if (s.outOfRange) continue;
        // Trimmed to what converts: the probes above the last whole unit would be debited
        // and destroyed on arrival, so they stay at the source. The server trims the same
        // way, so this only decides what the player is told they sent.
        const count = trimmedSend(s, percent);
        // `s.floor` already includes the cross-galaxy toll, so this is the same number
        // the server checks — a count under it would be rejected there anyway, and
        // sending it would only cost the probes.
        if (count < s.floor || count > s.max) continue;
        sources.push({ sourceId: s.id, count });
      }
      warnHeldSmallSwarms(descriptor.key, sources.map((src) => src.count));
      const via = attackSlider.jump?.via;
      if (via != null) {
        // A jump is a single Warp Gate source by construction.
        for (const src of sources) {
          descriptor.launch(conn, { sourceId: src.sourceId, targetId, count: src.count, viaGateId: via });
        }
      } else if (sources.length > 0) {
        for (const call of descriptor.launchBulk(conn, { targetId, sources })) {
          void reportOutcome(call, { fail: t("fail.send") });
        }
      }
    }
    setAttackSlider(null);
  };

  // Exact arriving-unit preview for a send percentage: mirrors `handleAttackSend`'s
  // per-source loop, then applies the server's cross-galaxy loss and each source's own
  // conversion cost. Per-source because a selection can straddle a galaxy boundary, and
  // because Conversion is priced against the source's proximity to a friendly sun.
  const attackArrivingAt = (percent: number): number => {
    if (!attackSlider) return 0;
    const { sources } = attackSlider;
    let total = 0;
    for (const s of sources) {
      if (s.outOfRange) continue;
      const count = trimmedSend(s, percent);
      if (count < s.floor || count > s.max) continue;
      total += arrivingFrom(s, count);
    }
    return total;
  };

  // What the dial's readout says the send costs: the same trimmed counts `handleAttackSend`
  // launches, summed. Below the raw percentage exactly when the conversion or the border
  // would have destroyed part of it, which is the only time the dial draws it.
  const attackSentAt = (percent: number): number => {
    if (!attackSlider) return 0;
    let total = 0;
    for (const s of attackSlider.sources) {
      if (s.outOfRange) continue;
      const count = trimmedSend(s, percent);
      if (count < s.floor || count > s.max) continue;
      total += count;
    }
    return total;
  };

  // Upgrade each given planet (the menu passes only the affordable, non-max ones).
  // Meteorites are dropped rather than sent: the reducer refuses them, and a box-select
  // over a patch of the map can easily include one.
  const handleUpgrade = (planetIds: bigint[]) => {
    if (!requireConnection()) return;
    const ids = planetIds;
    for (const chunk of chunkBodies(ids)) {
      void reportOutcome(conn.reducers.upgradePlanetsBulk({ planetIds: chunk }), { fail: t("fail.upgrade") });
    }
    setPlanetPopup(null);
  };

  // All-or-nothing toggle: if every source already has an attack automation pointed at
  // THIS target, clear it for all; otherwise (re)target it for all. Target-aware for
  // every kind, so pressing Set on a source already relaying elsewhere retargets it
  // rather than clearing. Automation is allowed even on sources below the conversion
  // floor — it fires only once the source accumulates its threshold, and the dial cannot
  // offer one under that floor, so it never wastes.
  const handleAttackAuto = (threshold: number) => {
    if (!attackSlider) return;
    const { descriptor, targetId, sources } = attackSlider;
    const auto = { planetAuto: attackAutoRef.current, sunAuto: sunAutoRef.current, baseAuto: baseAutoRef.current };
    const allAuto = sources.every((s) => descriptor.matchAutomation(auto, s.id, targetId) !== undefined);
    const sourceIds = sources.map((s) => s.id);
    if (allAuto) {
      descriptor.clearAutomationBulk(conn, sourceIds);
    } else {
      descriptor.setAutomationBulk(conn, { targetId, sourceIds, threshold });
    }
    const noun =
      descriptor.sourceKind === "planet"
        ? t("noun.planet", sources.length)
        : descriptor.sourceKind === "base"
          ? t("noun.base", sources.length)
          : t("noun.sun", sources.length);
    showToast(
      allAuto
        ? t("toast.autoAttackCleared", sources.length, noun)
        : t("toast.autoAttackSetAt", sources.length, noun, threshold, descriptor.threshold.unit),
    );
    setAttackSlider(null);
    forceUpdate((n) => n + 1);
  };

  // Collapse a galaxy's black hole. Confirmed first, never fired straight from the
  // menu: this destroys every planet and sun the collapser holds in that galaxy, and
  // it is irreversible. The reducer only runs from the dialog's onConfirm.
  const handleCollapseBlackHole = (galaxyId: bigint) => {
    setBlackHolePopup(null);
    setConfirmCollapse(galaxyId);
  };

  // Step one of a handover: close whatever ring opened it and ask who it goes to. Both
  // routes in — the ring's Give and the selection toolbar's — land here, so the two-step
  // flow and the confirmation exist once.
  // Swap a body's ring for the emote ring at the same spot.
  const openEmoteRing = (kind: BodyKind, id: bigint, screenX: number, screenY: number) => {
    setPlanetPopup(null);
    setSunPopup(null);
    setBlackHolePopup(null);
    setBasePopup(null);
    setEmotePopup({ target: emoteTarget(kind, id), screenX, screenY });
  };

  // Swap a body's ring for the clan marker picker at the same spot. Comets cannot be marked:
  // they expire within the hour anyway.
  const openMarkerRing = (kind: BodyKind, id: bigint, screenX: number, screenY: number) => {
    const body = namedBody(kind, id);
    if (!body) return;
    setPlanetPopup(null);
    setSunPopup(null);
    setBlackHolePopup(null);
    setBasePopup(null);
    setForeignPopup(null);
    setMarkerPopup({ body, screenX, screenY });
  };
  // Whether the caller can mark bodies at all.
  const inClan = getMyClan(conn, myIdentity) !== null;

  // A click on a body that is not yours: a clan member gets a small ring (Mark, Owner);
  // anyone else falls through to the owner's card as before. False when nothing opened.
  function openForeignRing(kind: BodyKind, id: bigint, ownerId: Identity | undefined | null, sx: number, sy: number): boolean {
    if (getMyClan(conn, myIdentity) === null || namedBody(kind, id) === null) return false;
    setForeignPopup({ kind, id, ownerHex: hexOfOrNull(ownerId), screenX: sx, screenY: sy });
    return true;
  }

  const openRename = (kind: BodyKind, id: bigint) => {
    setPlanetPopup(null);
    setSunPopup(null);
    setBlackHolePopup(null);
    setBasePopup(null);
    setRenaming({ kind, id });
  };

  const handleGive = (kind: BodyKind, rawIds: bigint[]) => {
    const ids = rawIds;
    if (ids.length === 0) return;
    setPlanetPopup(null);
    setSunPopup(null);
    setBlackHolePopup(null);
    setBasePopup(null);
    setGivePicker({ kind, ids });
  };

  const giveNoun = (kind: BodyKind, count: number) =>
    kind === "planet" ? t("noun.planet", count)
      : kind === "sun" ? t("noun.sun", count)
        : kind === "base" ? t("noun.base", count)
          : t("noun.blackhole", count);

  // Step two, called only from the confirmation. Chunked like every other bulk action,
  // because the server caps one call at BULK_MAX_BODIES.
  const runGive = ({ kind, ids, toHex, toName }: {
    kind: BodyKind; ids: bigint[]; toHex: string; toName: string;
  }) => {
    if (!requireConnection()) return;
    // The confirmation line waits for the server: announcing the handover before it
    // lands told the player it had happened even when it was refused.
    void reportOutcome(
      Promise.all(chunkBodies(ids).map((chunk) =>
        conn.reducers.giveBodies({ kind: giftKind(kind), toHex, bodyIds: chunk }),
      )),
      { ok: t("toast.gave", ids.length, giveNoun(kind, ids.length), toName), fail: t("fail.give") },
    );
    // Drop them from the selection now rather than waiting for the rows to land. The
    // staleness sweep heals this on the next frame that sees the new owner, but until
    // then the toolbar's buttons would act on bodies that are no longer ours.
    const ref = kind === "sun" ? selectedSunIdsRef
      : kind === "blackhole" ? selectedBlackHoleIdsRef
        : kind === "base" ? selectedBaseIdsRef
          : selectedPlanetIdsRef;
    for (const id of ids) ref.current.delete(id);
    syncSelCounts();
    setConfirmGive(null);
    forceUpdate((n) => n + 1);
  };

  // Delegates the on/off read and the id filtering to `autoUpgradeToggle`: a planet at
  // MAX_LEVEL can never hold an `upgrade_automation` row (the server drops it as stale,
  // same as it does for a meteorite), so it has to be excluded from the all-or-nothing
  // test and from the ids sent, or one maxed planet in the selection would pin the button
  // to "set" forever and the clear branch would be unreachable.
  // A selected id missing from `planetById` (should not happen for an owned planet, but
  // the map is rebuilt on its own cadence) is treated as eligible rather than dropped, so
  // a stale cache can only ever include a planet in the action, never silently drop one.
  const handleAutoUpgrade = (ids: bigint[]) => {
    if (!requireConnection()) return;
    if (ids.length === 0) return;
    const derived = getDerived();
    const plan = autoUpgradeToggle(
      ids.map((id) => ({
        id,
        level: derived.planetById.get(id)?.level ?? 0,
        hasAuto: upgradeAutoRef.current.has(id),
      })),
    );
    if (plan === null) return;
    for (const chunk of chunkBodies(plan.ids)) {
      conn.reducers.setUpgradeAutomationBulk({ planetIds: chunk, enable: plan.enable });
    }
    // One entry per outcome rather than a verb spliced into a sentence: "set" and
    // "cleared" do not sit in the same place in every language.
    const noun = t("noun.planet", plan.ids.length);
    showToast(
      plan.enable
        ? t("toast.autoUpgradeSet", plan.ids.length, noun)
        : t("toast.autoUpgradeCleared", plan.ids.length, noun),
    );
    setPlanetPopup(null);
    forceUpdate((n) => n + 1);
  };

  // Whether this body carries an attack automation of its own, whatever it points at. Read
  // from the table rather than from a cached set: the toolbar's NoAuto has to be right the
  // moment the dial's Auto sets or clears one, and that path re-renders without touching
  // the selection. One lookup per selected body, the same shape as the meteorite test above.
  const hasAttackAuto = (kind: SourceKind, id: bigint) =>
    kind === "planet"
      ? !!conn.db.attack_automation.sourcePlanetId.find(id)
      : !!conn.db.sun_attack_automation.sourceSunId.find(id);

  // Clear any attack automation on the given bodies (no-op for those without one). Planets
  // and suns take the same path: each kind has one automation table, and a clear does not
  // read the target half of the pairing, so either descriptor of that source kind will do.
  // NoAuto clears every standing order in the selection at once, so it asks first, the
  // same as the dial's Auto does for one.
  const [confirmNoAuto, setConfirmNoAuto] = useState<{ kind: SourceKind; ids: bigint[] } | null>(null);

  // On touch a greyed-out toolbar button still takes the tap, and says why it is off: the
  // reason is otherwise only in a tooltip, which a finger never shows. A mouse keeps the
  // disabled button and its tooltip.
  const touchUi = isTouchDevice();
  const explainOr = (off: boolean, reason: string, action: () => void) => {
    if (off) showToast(reason);
    else action();
  };

  const handleRemoveAutoAttacks = (kind: SourceKind, ids: bigint[]) => {
    if (ids.length === 0) return;
    if (!requireConnection()) return;
    const descriptor = kind === "planet" ? ATTACK.planetPlanet : ATTACK.sunSun;
    // Only the bodies that actually carry an automation, so the toast counts what changed
    // rather than what was selected.
    const withAuto = ids.filter((id) => hasAttackAuto(kind, id));
    if (withAuto.length > 0) {
      descriptor.clearAutomationBulk(conn, withAuto);
    }
    const cleared = withAuto.length;
    const noun = kind === "planet" ? t("noun.planet", cleared) : t("noun.sun", cleared);
    showToast(t("toast.autoAttackCleared", cleared, noun));
    forceUpdate((n) => n + 1);
  };

  // The top-center header and its buttons read the mirrored `selection` state rather than
  // the refs, so nothing here reads a ref during render. Only one kind is ever non-empty
  // (planets, suns, black holes and bases are mutually exclusive).
  const {
    planets: selectedPlanetIds,
    suns: selectedSunIds,
    blackHoles: selectedBlackHoleIds,
    bases: selectedBaseIds,
  } = selection;
  const selectedPlanetCount = selectedPlanetIds.length;
  const selectedSunCount = selectedSunIds.length;
  const selectedBlackHoleCount = selectedBlackHoleIds.length;
  const selectedBaseCount = selectedBaseIds.length;
  // A base selection can include bodies the caller does not own (the Command Center's
  // base subject lists every base in the world), so Give is offered only for the ones
  // that are the caller's own — unlike the other three kinds, which are only ever the
  // caller's own bodies to begin with.
  const ownedSelectedBaseIds = selectedBaseIds.filter(
    (id) => hexOfOrNull(getDerived().baseById.get(id)?.ownerId) === myIdentity,
  );
  // `getAllianceHexes` always contains self, so a clanless player reads as 1.
  const hasClanmates = getAllianceHexes(conn, myIdentity).size > 1;
  // Same plan `handleAutoUpgrade` would act on, computed here so the button can show it
  // rather than guess: `null` (every selected planet is maxed, none carrying a stale row)
  // means there is nothing to toggle, and disables the button instead of offering a Set
  // that would do nothing.
  const autoUpgradePlan = autoUpgradeToggle(
    selectedPlanetIds.map((id) => ({
      id,
      level: getDerived().planetById.get(id)?.level ?? 0,
      hasAuto: upgradeAutoRef.current.has(id),
    })),
  );
  const allSelectedAutoUpgrade = autoUpgradePlan !== null && !autoUpgradePlan.enable;
  const anySelectedAutoAttack = selectedPlanetIds.some((id) => attackAutoRef.current.has(id));
  const anySelectedSunAutoRelay = selectedSunIds.some((id) => hasAttackAuto("sun", id));
  // Read once per render rather than per source: the attack dial's `isAutomated` and
  // `currentThreshold` below call `matchAutomation` once per selected source, and a fresh
  // object per call would cost nothing extra here (both refs are already cheap `.current`
  // reads) but this keeps the two call sites from drifting apart.
  const automationLookup = { planetAuto: attackAutoRef.current, sunAuto: sunAutoRef.current, baseAuto: baseAutoRef.current };

  return (
    <>
      {/* A picture to a screen reader, which cannot see planets drawn on a canvas. The
          label says where the game can be played without it. */}
      <canvas
        ref={canvasRef}
        // An application, so a screen reader hands the arrow keys to the map cursor
        // instead of using them to read the page.
        role="application"
        tabIndex={0}
        aria-roledescription={t("a11y.mapRole")}
        aria-label={t("a11y.mapCursorLabel")}
        onFocus={handleMapFocus}
        // Only the keyboard puts focus here. A press still takes focus off a chat field,
        // as it did before the canvas was focusable, but leaves it on nothing: a mouse
        // player's arrow keys must keep panning, and focus would otherwise come back to
        // the canvas when a ring they opened closes.
        onMouseDown={(e) => {
          e.preventDefault();
          if (document.activeElement instanceof HTMLElement && document.activeElement !== e.currentTarget) {
            document.activeElement.blur();
          }
          placeCursorAt(e.clientX, e.clientY);
        }}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          // Box-select mode wins over the drag cursor: while it is on, a drag draws a
          // rectangle, and "grabbing" would say the map is being panned.
          cursor: boxMode !== "off" ? "crosshair" : isDragging ? "grabbing" : "default",
        }}
      />
      {/* What the map cursor last said, for a sighted player. Hidden from assistive
          technology: the live region has already read it. */}
      {cursorMode && cursorCaption && (
        <OverlayChip ariaHidden testId="cursor-caption" style={{
          position: "absolute",
          bottom: aboveSelectionTray(phone ? 106 : 110),
          ...bottomNoticeSlot(phone),
          maxWidth: "min(640px, calc(100vw - 32px))",
          padding: "6px 12px",
          pointerEvents: "none",
          zIndex: Z_NOTICE,
        }}>
          {cursorCaption}
        </OverlayChip>
      )}
      {lockoutSeconds > 0 && (
        <OverlayChip ariaHidden style={{
          position: "absolute",
          // Above the toast slot, so a lockout and a confirmation line never overlap.
          bottom: aboveSelectionTray(phone ? 56 : 64),
          ...bottomNoticeSlot(phone),
          padding: "6px 12px",
          pointerEvents: "none",
          zIndex: Z_NOTICE,
          color: cssVar.alert,
        }}>
          {t("toast.rateLimited", lockoutSeconds)}
        </OverlayChip>
      )}
      {/* The select mode's bar: what the mode does, the switch that makes each box add to
          the selection, and the way out. Replaces the "Box+" state the button used to cycle
          into, which nothing on screen explained. */}
      {boxMode !== "off" && (
        <div
          data-testid="select-bar"
          className="hud"
          style={{
            position: "absolute",
            top: belowTopBar(12),
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(92vw, 420px)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 6px 6px 14px",
            background: SURFACE_BG,
            border: `1px solid ${ACCENT}`,
            borderRadius: RADIUS.md,
            fontFamily: FONT_FAMILY,
            fontSize: FS.sm,
            color: TEXT_COLOR,
            zIndex: Z_MAP_UI,
          }}
        >
          {/* Once something is selected the chip below says what is selected and what a
              click does next, so the bar drops its how-to and keeps only its two switches. */}
          <span style={{ flex: 1, minWidth: 0 }}>
            {selectedPlanetCount + selectedSunCount + selectedBlackHoleCount + selectedBaseCount === 0 && t("select.barHint")}
          </span>
          <button
            data-testid="select-bar-add"
            aria-pressed={boxMode === "add"}
            title={t("canvas.boxSelectAddHelp")}
            onClick={() => setBoxMode((m) => (m === "add" ? "replace" : "add"))}
            style={{ ...panelButtonStyle({ tone: boxMode === "add" ? "cyan" : "neutral", size: "sm" }), ...(boxMode === "add" ? { background: ACCENT_SOFT } : {}) }}
          >
            {t("select.barAdd")}
          </button>
          <button
            data-testid="select-bar-done"
            onClick={() => setBoxMode("off")}
            style={panelButtonStyle({ filled: true, size: "sm" })}
          >
            {t("select.barDone")}
          </button>
        </div>
      )}
      {/* Hidden while the dial is open: the dial owns the screen until it sends or closes. */}
      {!attackSlider && (selectedPlanetCount > 0 || selectedSunCount > 0 || selectedBlackHoleCount > 0 || selectedBaseCount > 0) && (
        <SelectionTray
          phone={phone}
          summary={<>
            {/* The count keeps its own element: the Command Center test matches this
                string exactly, and the hint below states the mode the selection puts
                the map into — every click is now a target. A black hole launches
                nothing, so it gets a count and no hint. */}
            <div style={{ fontWeight: 600 }}>
              {selectedPlanetCount > 0
                ? t("select.count", selectedPlanetCount, t("noun.planet", selectedPlanetCount))
                : selectedSunCount > 0
                  ? t("select.count", selectedSunCount, t("noun.sun", selectedSunCount))
                  : selectedBlackHoleCount > 0
                    ? t("select.count", selectedBlackHoleCount, t("noun.blackhole", selectedBlackHoleCount))
                    : t("select.count", selectedBaseCount, t("noun.base", selectedBaseCount))}
            </div>
            {/* A black hole and a base both launch nothing, so neither puts the map into
                "every click is now a target" mode. */}
            {selectedBlackHoleCount === 0 && selectedBaseCount === 0 && (
              <div data-testid="selection-hint" style={{ color: TEXT_COLOR }}>
                {tapSending ? t("toast.tapTargetToSend") : t(isTouchDevice() ? "canvas.tapToEditSelection" : "canvas.tapTargetToSend")}
              </div>
            )}
          </>}
        >
            {selectedPlanetCount > 0 && (
              <>
                <IconButton
                  icon={<ChevronsUp size={18} />}
                  label={t("radial.upgrade")}
                  title={t("select.upgrade")}
                  onClick={() => handleUpgrade(selectedPlanetIds)}
                />
                <IconButton
                  icon={<Repeat size={18} />}
                  label={t("radial.autoUpgrade")}
                  active={allSelectedAutoUpgrade}
                  disabled={!touchUi && autoUpgradePlan === null}
                  style={touchUi && autoUpgradePlan === null ? { opacity: 0.5 } : undefined}
                  title={allSelectedAutoUpgrade ? t("select.disableAutoUpgrade") : t("select.enableAutoUpgrade")}
                  onClick={() => explainOr(autoUpgradePlan === null, t("select.allMaxed"), () => handleAutoUpgrade(selectedPlanetIds))}
                />
                <IconButton
                  icon={<Ban size={18} />}
                  label={t("rim.noAuto")}
                  disabled={!touchUi && !anySelectedAutoAttack}
                  style={touchUi && !anySelectedAutoAttack ? { opacity: 0.5 } : undefined}
                  title={t("select.removeAutoAttacks")}
                  onClick={() => explainOr(!anySelectedAutoAttack, t("select.noAutoToClear"), () => setConfirmNoAuto({ kind: "planet", ids: selectedPlanetIds }))}
                />
                {canGive({ isMine: true, hasClanmates }) && (
                  <IconButton
                    icon={<Gift size={18} />}
                    label={t("rim.give")}
                    title={t("select.give")}
                    onClick={() => handleGive("planet", selectedPlanetIds)}
                  />
                )}
              </>
            )}
            {selectedSunCount > 0 && (
              <>
                <IconButton
                  icon={<Ban size={18} />}
                  label={t("rim.noAuto")}
                  disabled={!touchUi && !anySelectedSunAutoRelay}
                  style={touchUi && !anySelectedSunAutoRelay ? { opacity: 0.5 } : undefined}
                  title={t("select.removeAutoAttacks")}
                  onClick={() => explainOr(!anySelectedSunAutoRelay, t("select.noAutoToClear"), () => setConfirmNoAuto({ kind: "sun", ids: selectedSunIds }))}
                />
                {canGive({ isMine: true, hasClanmates }) && (
                  <IconButton
                    icon={<Gift size={18} />}
                    label={t("rim.give")}
                    title={t("select.give")}
                    onClick={() => handleGive("sun", selectedSunIds)}
                  />
                )}
              </>
            )}
            {/* A black hole neither launches nor upgrades, so Give is the only group action
                it has. It relays nothing of its own to clear either. */}
            {selectedBlackHoleCount > 0 && canGive({ isMine: true, hasClanmates }) && (
              <IconButton
                icon={<Gift size={18} />}
                label={t("rim.give")}
                title={t("select.give")}
                onClick={() => handleGive("blackhole", selectedBlackHoleIds)}
              />
            )}
            {/* A base neither launches nor carries automation, so Give is the only group
                action here too, and only for the bodies the caller actually owns: the
                Command Center's base subject can select bases belonging to anyone. */}
            {selectedBaseCount > 0 && canGive({ isMine: true, hasClanmates }) && ownedSelectedBaseIds.length > 0 && (
              <IconButton
                icon={<Gift size={18} />}
                label={t("rim.give")}
                title={t("select.give")}
                onClick={() => handleGive("base", ownedSelectedBaseIds)}
              />
            )}
            <IconButton
              icon={<X size={18} />}
              label={t("rim.clear")}
              title={t("select.clearSelection")}
              onClick={clearSelection}
            />
        </SelectionTray>
      )}
      {/* Map controls: the two counters while they have something to show, the line
          toggle, box select and zoom. */}
      <div className="map-tools" style={{
        position: "absolute",
        // On a phone the selection tray spans the bottom, so the tools stand on it. On a
        // wide screen the tray is centred and the tools keep their corner.
        bottom: phone ? aboveSelectionTray(16) : aboveHudBottom(16),
        right: leftOfHudRail(16),
        display: "flex",
        flexDirection: "column",
        // One width for the whole column, the widest label's, rather than each tile
        // hugging its own word.
        alignItems: "stretch",
        // Six buttons stand taller than a phone on its side. Capped below the top bar and
        // wrapped into a second column to the left, rather than sliding under the bar.
        flexWrap: "wrap-reverse",
        alignContent: "flex-end",
        maxHeight: `calc(100dvh - var(--hud-top, 64px) - var(--hud-bottom, 0px)${phone ? " - var(--select-tray, 0px)" : ""} - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom))`,
        gap: 8,
        zIndex: 20,
      }}>
        {/* What needs you: bodies under attack and planets with nothing to do. Each steps
            the camera to the next one, and hides at zero. */}
        {attention.incoming.length > 0 && (
          <IconButton
            icon={<Swords size={18} />}
            label={t("rim.incoming")}
            count={fmt.compact(attention.incoming.length)}
            data-testid="btn-incoming"
            title={t("map.incomingHelp", fmt.duration(attention.incoming[0].etaMs))}
            onClick={() => jumpToAttention("incoming")}
          />
        )}
        {attention.idle.length > 0 && (
          <IconButton
            icon={<Pause size={18} />}
            label={t("rim.idle")}
            count={fmt.compact(attention.idle.length)}
            data-testid="btn-idle"
            title={t("map.idleHelp")}
            onClick={() => jumpToAttention("idle")}
          />
        )}
        {/* Cycles all lines -> swarms only -> no lines. */}
        <IconButton
          icon={lineMode === "all" ? <Waypoints size={18} /> : lineMode === "swarms" ? <Spline size={18} /> : <Ban size={18} />}
          label={t(lineMode === "all" ? "rim.linesAll" : lineMode === "swarms" ? "rim.linesSwarms" : "rim.linesNone")}
          data-testid="btn-lines"
          data-mode={lineMode}
          title={t(lineMode === "all" ? "canvas.linesAllHelp" : lineMode === "swarms" ? "canvas.linesSwarmsHelp" : "canvas.linesNoneHelp")}
          onClick={() => setLineMode(nextLineMode)}
        />
        {/* Cycles off → replace → add. The third state is Shift's job on a keyboard, and
            the only route to an additive box on a touchscreen. */}
        <IconButton
          icon={<SquareDashedMousePointer size={18} />}
          label={t("rim.box")}
          data-testid="btn-box"
          active={boxMode !== "off"}
          title={t("canvas.boxSelectHelp")}
          // On and off only; adding to the selection is a switch on the bar the mode opens,
          // where it can say what it does, rather than a third state hidden in this label.
          onClick={() => setBoxMode((m) => (m === "off" ? "replace" : "off"))}
        />
        {onOpenRecord && (
          <IconButton
            icon={<Video size={18} />}
            label={t("rim.record")}
            data-testid="btn-record"
            title={t("canvas.recordHelp")}
            onClick={onOpenRecord}
          />
        )}
        {/* Always shown, not just on touch: `+`/`-` and the wheel have no on-screen twin
            otherwise, and a 25,000x zoom range is slow to cross by repeated pinching. Tap
            for one BUTTON_ZOOM_STEP; hold to ramp (see the render loop). Pointer capture
            is what still delivers pointerup/pointercancel to a finger that slides off the
            button mid-hold. */}
        <IconButton
          icon={<ZoomIn size={18} />}
          label={t("rim.zoomIn")}
          data-testid="btn-zoom-in"
          title={t("canvas.zoomInHelp")}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            zoomRampedRef.current = false;
            zoomHoldRef.current = { dir: 1, since: performance.now() };
          }}
          onPointerUp={() => { zoomHoldRef.current = null; }}
          onPointerCancel={() => { zoomHoldRef.current = null; }}
          onLostPointerCapture={() => { zoomHoldRef.current = null; }}
          onClick={() => {
            if (!zoomRampedRef.current) zoomBy(BUTTON_ZOOM_STEP);
          }}
        />
        <IconButton
          icon={<ZoomOut size={18} />}
          label={t("rim.zoomOut")}
          data-testid="btn-zoom-out"
          title={t("canvas.zoomOutHelp")}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            zoomRampedRef.current = false;
            zoomHoldRef.current = { dir: -1, since: performance.now() };
          }}
          onPointerUp={() => { zoomHoldRef.current = null; }}
          onPointerCancel={() => { zoomHoldRef.current = null; }}
          onLostPointerCapture={() => { zoomHoldRef.current = null; }}
          onClick={() => {
            if (!zoomRampedRef.current) zoomBy(1 / BUTTON_ZOOM_STEP);
          }}
        />
        {/* Every binding in the list needs a keyboard or a mouse, so a touchscreen gets
            no button for it. */}
        {/* The map cursor needs a keyboard, like the shortcut list below. */}
        {!isTouchDevice() && (
          <IconButton
            icon={<Crosshair size={18} />}
            label={t("rim.cursor")}
            data-testid="btn-cursor"
            active={cursorMode}
            title={t("canvas.cursorHelp")}
            onClick={() => setCursorMode(!cursorModeRef.current)}
          />
        )}
        {!isTouchDevice() && (
          <IconButton
            icon={<Keyboard size={18} />}
            label={t("shortcuts.open")}
            data-testid="btn-shortcuts"
            title={`${t("shortcuts.title")} (?)`}
            onClick={openShortcuts}
          />
        )}
      </div>
      {/* The first send, explained beside the planet it starts from. Out of the way while
          anything else is open, so it never covers the dial, a menu, or the map while a
          selection waits for its target (the selection tray says what to do then). */}
      {firstSendAnchor && !firstSendHidden && !attackSlider && !planetPopup && !isDragging && boxMode === "off" && selectedPlanetCount === 0 && (
        <CoachMark
          testId="first-send-coach"
          target={{ x: firstSendAnchor.x - firstSendAnchor.r, y: firstSendAnchor.y - firstSendAnchor.r, w: firstSendAnchor.r * 2, h: firstSendAnchor.r * 2 }}
          avoid={{ x: firstSendAnchor.tx - firstSendAnchor.r, y: firstSendAnchor.ty - firstSendAnchor.r, w: firstSendAnchor.r * 2, h: firstSendAnchor.r * 2 }}
          actions={
            <button onClick={() => setFirstSendHidden(true)} style={panelButtonStyle({ tone: "neutral", size: "sm" })}>
              {t("coach.hide")}
            </button>
          }
        >
          {t(isTouchDevice() ? "coach.firstSendTouch" : "coach.firstSend")}
        </CoachMark>
      )}
      {attackSlider && (
        <AttackRadialMenu
          max={attackSlider.aggMax}
          timeLabel={attackSlider.timeLabel}
          x={attackSlider.screenX}
          y={attackSlider.screenY}
          onSend={handleAttackSend}
          onCancel={() => setAttackSlider(null)}
          onAutomate={handleAttackAuto}
          // Automated when every source already relays to THIS target (target-aware).
          isAutomated={attackSlider.sources.every((s) => attackSlider.descriptor.matchAutomation(automationLookup, s.id, attackSlider.targetId) !== undefined)}
          // A relay pays the border toll on EVERY firing, so a threshold below the
          // crossing floor would drain the source forever and deliver nothing. Take the
          // largest floor in the selection: one threshold has to satisfy every source, and
          // the server validates each pair separately. A source that cannot reach the
          // target at all contributes no floor — `automationDisabled` below is what turns
          // the control off in that case, so the dial keeps a usable scale either way.
          thresholdMin={Math.max(
            ...attackSlider.sources.map(
              (s) => relayThresholdRange(attackSlider.descriptor.key, s.lossPct)?.[0] ?? 0,
            ),
          )}
          thresholdMax={relayThresholdRange(attackSlider.descriptor.key, 0)![1]}
          thresholdUnit={attackSlider.descriptor.threshold.unit}
          // No eligible source (none can field one ARRIVING unit) → disable the % send,
          // but keep Auto reachable (automation waits for the source to grow). The hint
          // quotes the cheapest floor in the selection, which is what the nearest source
          // actually has to reach.
          minPayload={Math.min(...attackSlider.sources.map((s) => s.floor))}
          sendDisabled={attackSlider.aggMax === 0 || attackSlider.descriptor.launchable === false}
          repeatOnly={attackSlider.descriptor.launchable === false}
          // An unreachable target galaxy takes no relay, so the Auto control goes with it.
          // Sending by hand is still refused separately, through `sendDisabled` above.
          automationDisabled={
            attackSlider.descriptor.automatable === false ||
            attackSlider.sources.some((s) => s.lossPct >= UNREACHABLE_LOSS_PCT)
          }
          // Warn before committing: crossing a galaxy boundary guts the swarm at launch.
          // Every source aims at one target, so a crossing source pays that galaxy's toll
          // and a source already inside it pays nothing — one number covers the warning.
          crossLossPct={Math.max(0, ...attackSlider.sources.map((s) => s.lossPct))}
          crossGalaxy={
            attackSlider.sources.every((s) => s.lossPct > 0)
              ? "all"
              : attackSlider.sources.some((s) => s.lossPct > 0)
                ? "some"
                : "none"
          }
          arrivingAt={attackArrivingAt}
          sentAt={attackSentAt}
          exact={attackSlider.exact}
          defend={attackSlider.defend}
          defendNote={attackSlider.defendNote}
          currentThreshold={(() => {
            for (const s of attackSlider.sources) {
              const m = attackSlider.descriptor.matchAutomation(automationLookup, s.id, attackSlider.targetId);
              if (m) return m.threshold;
            }
            return undefined;
          })()}
        />
      )}
      {attackSlider?.jump && (
        <JumpSelector
          jump={attackSlider.jump}
          tollPct={attackSlider.sources[0]?.jumpTollPct ?? null}
          x={attackSlider.screenX}
          y={attackSlider.screenY}
          gateName={(g) => bodyNameOf(conn, "base", g.id) ?? t("build.baseFallback")}
          // The colour map is a ref the canvas loop keeps current; names only label options.
          ownerName={(g) => playerColorsRef.current.get(g.ownerHex)?.username ?? "?"}
          onChange={(via) => {
            const { descriptor, targetId, jump } = attackSlider;
            openAttackMenu([jump!.sourceId], descriptor, targetId, via);
          }}
        />
      )}
      {markerPopup && (
        <MarkerRadialMenu
          conn={conn}
          body={markerPopup.body}
          screenX={markerPopup.screenX}
          screenY={markerPopup.screenY}
          myIdentity={myIdentity}
          onPick={(kind) => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.setClanMarker({ body: markerPopup.body, kind }), { fail: t("fail.marker") });
            setMarkerPopup(null);
          }}
          onClear={() => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.clearClanMarker({ body: markerPopup.body }), { fail: t("fail.marker") });
            setMarkerPopup(null);
          }}
          onClose={() => setMarkerPopup(null)}
        />
      )}
      {foreignPopup && (
        <ForeignBodyRadialMenu
          screenX={foreignPopup.screenX}
          screenY={foreignPopup.screenY}
          centerLabel={bodyNameOf(conn, foreignPopup.kind, foreignPopup.id)}
          onMark={() => openMarkerRing(foreignPopup.kind, foreignPopup.id, foreignPopup.screenX, foreignPopup.screenY)}
          onOwner={
            foreignPopup.ownerHex && onPlayerSelect
              ? () => { onPlayerSelect(foreignPopup.ownerHex!); setForeignPopup(null); }
              : undefined
          }
          onClose={() => setForeignPopup(null)}
        />
      )}
      {planetPopup && (
        <PlanetRadialMenu
          conn={conn}
          planetId={planetPopup.planetId}
          screenX={planetPopup.screenX}
          screenY={planetPopup.screenY}
          myIdentity={myIdentity}
          onUpgrade={handleUpgrade}
          onGive={(ids) => handleGive("planet", ids)}
          onClose={() => setPlanetPopup(null)}
          onAutoUpgrade={handleAutoUpgrade}
          onSelect={handlePlanetSelectToggle}
          onSend={
            isTouchDevice()
              ? () => {
                  const id = planetPopup.planetId;
                  clearSelection();
                  handlePlanetSelectToggle(id);
                  setSendFrom(id);
                  trackOnce("tap_send_started");
                  // Said by the selection tray on screen; announced here for a screen
                  // reader, which does not read the tray's text as it changes.
                  announce(t("toast.tapTargetToSend"));
                }
              : undefined
          }
          onEmote={() => openEmoteRing("planet", planetPopup.planetId, planetPopup.screenX, planetPopup.screenY)}
          onMark={inClan ? () => openMarkerRing("planet", planetPopup.planetId, planetPopup.screenX, planetPopup.screenY) : undefined}
          onRename={() => openRename("planet", planetPopup.planetId)}
          onReinforce={
             
            selectionBesides(planetPopup.planetId)
              ? () => { setPlanetPopup(null); sendSelectionAt("planet", planetPopup.planetId); }
              : undefined
          }
          // Selection is held in a ref (not state) because the canvas loop reads
          // it imperatively; the menu acts on the whole selection set. Reading the
          // ref at open time is correct (forceUpdate re-renders on changes).
           
          selectedPlanetIds={[...selectedPlanetIdsRef.current]}
        />
      )}
      {sunPopup && (
        <SunRadialMenu
          conn={conn}
          sunId={sunPopup.sunId}
          screenX={sunPopup.screenX}
          screenY={sunPopup.screenY}
          myIdentity={myIdentity}
          onClose={() => setSunPopup(null)}
          onGive={(ids) => handleGive("sun", ids)}
          onSelect={handleSunSelectToggle}
          onEmote={() => openEmoteRing("sun", sunPopup.sunId, sunPopup.screenX, sunPopup.screenY)}
          onMark={inClan ? () => openMarkerRing("sun", sunPopup.sunId, sunPopup.screenX, sunPopup.screenY) : undefined}
          onRename={() => openRename("sun", sunPopup.sunId)}
          onReinforce={
             
            selectionBesides(sunPopup.sunId)
              ? () => { setSunPopup(null); sendSelectionAt("sun", sunPopup.sunId); }
              : undefined
          }
          // See note above: selection lives in a ref read by the canvas loop.
           
          selectedSunIds={[...selectedSunIdsRef.current]}
        />
      )}
      {basePopup && (
        <BaseRadialMenu
          conn={conn}
          baseId={basePopup.baseId}
          screenX={basePopup.screenX}
          screenY={basePopup.screenY}
          myIdentity={myIdentity}
          onClose={() => setBasePopup(null)}
          onUpgrade={(baseId) => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.upgradeBase({ baseId }), { fail: t("fail.upgrade") });
            setBasePopup(null);
          }}
          onBuild={(baseId) => {
            setBuildPanelBaseId(baseId);
            setBasePopup(null);
          }}
          onGive={(ids) => handleGive("base", ids)}
          onAbandon={(baseId, empty) => {
            setAbandonPrompt({ baseId, empty });
            setBasePopup(null);
          }}
          onSelect={handleBaseSelectToggle}
          onEmote={() => openEmoteRing("base", basePopup.baseId, basePopup.screenX, basePopup.screenY)}
          onMark={inClan ? () => openMarkerRing("base", basePopup.baseId, basePopup.screenX, basePopup.screenY) : undefined}
          onRename={() => openRename("base", basePopup.baseId)}
          // See note above PlanetRadialMenu: selection lives in a ref read by the canvas
          // loop.
           
          selectedBaseIds={[...selectedBaseIdsRef.current]}
        />
      )}
      {blackHolePopup && (
        <BlackHoleRadialMenu
          conn={conn}
          galaxyId={blackHolePopup.galaxyId}
          screenX={blackHolePopup.screenX}
          screenY={blackHolePopup.screenY}
          myIdentity={myIdentity}
          onClose={() => setBlackHolePopup(null)}
          onCollapse={handleCollapseBlackHole}
          onGive={(ids) => handleGive("blackhole", ids)}
          onSelect={handleBlackHoleSelectToggle}
          onEmote={() => openEmoteRing("blackhole", blackHolePopup.galaxyId, blackHolePopup.screenX, blackHolePopup.screenY)}
          onMark={inClan ? () => openMarkerRing("blackhole", blackHolePopup.galaxyId, blackHolePopup.screenX, blackHolePopup.screenY) : undefined}
          onRename={() => openRename("blackhole", blackHolePopup.galaxyId)}
          selectedBlackHoleIds={selectedBlackHoleIds}
        />
      )}
      {emotePopup && (
        <EmoteRadialMenu
          conn={conn}
          target={emotePopup.target}
          screenX={emotePopup.screenX}
          screenY={emotePopup.screenY}
          myIdentity={myIdentity}
          onPick={(emote) => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.setEmote({ target: emotePopup.target, emote }), { fail: t("fail.emote") });
            setEmotePopup(null);
          }}
          onClear={() => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.clearEmote({ target: emotePopup.target }), { fail: t("fail.emote") });
            setEmotePopup(null);
          }}
          onClose={() => setEmotePopup(null)}
        />
      )}
      {(() => {
        if (confirmCollapse === null) return null;
        // Spell out both halves of the trade. The collapse is an immediate net loss, since
        // it destroys the empire that qualified you for it, and the prestige only pays back
        // over the rebuild, so the player needs the numbers before committing. The
        // clanmates' share is stated as a rule rather than a count: the server derives the
        // recipients from the galaxy's suns, and this client's sun subscription is not
        // guaranteed to hold all of them (see `countGalaxySunControl` in gameLogic.ts).
        // Look up by the resolved `myIdentity`, not `conn.identity`: on a linked
        // secondary device those differ, and the account row lives under the primary.
        const me = [...conn.db.player.iter()].find(
          (p) => hexOf(p.identity) === myIdentity,
        );
        const prestige = me?.collapseCount ?? 0;
        const before = sunEnergyPerTick(prestige);
        const after = sunEnergyPerTick(prestige + 1);
        return (
          <ConfirmDialog
            open
            title={t("canvas.collapseBlackHole")}
            detail={t("canvas.collapseWarning", before, after)}
            confirmLabel={t("radial.collapse")}
            checkboxLabel={t("common.cannotUndo")}
            onConfirm={() => {
              // Irreversible, so a lost connection refuses rather than silently closing
              // the dialog as though the galaxy had already collapsed.
              if (!requireConnection()) return;
              void reportOutcome(conn.reducers.collapseBlackHole({ galaxyId: confirmCollapse }), {
                fail: t("fail.collapse"),
              });
              setConfirmCollapse(null);
            }}
            onCancel={() => setConfirmCollapse(null)}
          />
        );
      })()}
      <ConfirmDialog
        open={confirmNoAuto !== null}
        title={t("select.removeAutoAttacks")}
        detail={t("radial.clearAutoDetail")}
        confirmLabel={t("rim.noAuto")}
        onConfirm={() => {
          if (confirmNoAuto) handleRemoveAutoAttacks(confirmNoAuto.kind, confirmNoAuto.ids);
          setConfirmNoAuto(null);
        }}
        onCancel={() => setConfirmNoAuto(null)}
      />
      {renaming !== null && (
        <RenameBodyDialog conn={conn} kind={renaming.kind} id={renaming.id} onClose={() => setRenaming(null)} />
      )}
      <GiveBodyDialog
        conn={conn}
        myIdentity={myIdentity}
        open={givePicker !== null}
        onPick={(toHex, toName) => {
          if (!givePicker) return;
          setConfirmGive({ ...givePicker, toHex, toName });
          setGivePicker(null);
        }}
        onCancel={() => setGivePicker(null)}
      />
      {raisePrompt !== null && (
        <ConfirmDialog
          open
          title={t("canvas.raiseBaseTitle")}
          detail={t("canvas.raiseBaseDetail")}
          confirmLabel={t("canvas.raiseBaseConfirm")}
          onConfirm={() => {
            if (!requireConnection()) return;
            const wx = raisePrompt.x * GRID_UNIT;
            const wy = raisePrompt.y * GRID_UNIT;
            conn.reducers
              .raiseBase({ targetX: raisePrompt.x, targetY: raisePrompt.y })
              .catch((err: unknown) => {
                showFlash(err instanceof Error ? err.message : String(err), wx, wy);
              });
            setRaisePrompt(null);
          }}
          onCancel={() => setRaisePrompt(null)}
        />
      )}
      {buildPanelBaseId !== null && (
        <BuildPanel
          conn={conn}
          baseId={buildPanelBaseId}
          baseName={bodyNameOf(conn, "base", buildPanelBaseId) ?? t("build.baseFallback")}
          onBuild={(baseId, line) => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.buildBaseModule({ baseId, line }), { fail: t("fail.build") });
          }}
          onBuildFieldEffect={(baseId, upgradeType) => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.buildBaseFieldEffect({ baseId, upgradeType }), { fail: t("fail.build") });
          }}
          onClose={() => setBuildPanelBaseId(null)}
        />
      )}
      {abandonPrompt !== null && (
        <ConfirmDialog
          open
          title={t("canvas.abandonBaseTitle")}
          detail={t(abandonPrompt.empty ? "canvas.abandonBaseDetailEmpty" : "canvas.abandonBaseDetailSupplied")}
          confirmLabel={t("canvas.abandonBaseConfirm")}
          onConfirm={() => {
            if (!requireConnection()) return;
            void reportOutcome(conn.reducers.abandonBase({ baseId: abandonPrompt.baseId }), { fail: t("fail.abandon") });
            setAbandonPrompt(null);
          }}
          onCancel={() => setAbandonPrompt(null)}
        />
      )}
      {confirmGive !== null && (
        // No checkbox, unlike the collapse and a clan disband: this is reversible in
        // practice, since the recipient can hand the body straight back.
        <ConfirmDialog
          open
          title={t("give.confirmTitle")}
          detail={t(
            "give.confirmDetail",
            confirmGive.ids.length,
            giveNoun(confirmGive.kind, confirmGive.ids.length),
            confirmGive.toName,
          )}
          confirmLabel={t("give.confirm")}
          onConfirm={() => runGive(confirmGive)}
          onCancel={() => setConfirmGive(null)}
        />
      )}
    </>
  );
});

// Memoized so opening or closing a popup in App — which re-renders App and every
// child — does not re-render the canvas component and its overlay JSX. Its own state
// (selection counts, drag, map mode) still re-renders it normally. This only pays off
// while every prop stays referentially stable; `onPlayerSelect` is wrapped in
// `useCallback` in App for exactly that reason.
export default memo(GameCanvas);

