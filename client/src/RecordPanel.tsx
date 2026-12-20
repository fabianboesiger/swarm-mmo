import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "./i18n";
import SidePanel from "./SidePanel";
import { panelButtonStyle, SectionLabel, TabList, TEXT_DIM } from "./PanelUI";
import { FS, MAP_BG, PANEL_BORDER, TEXT_COLOR } from "./theme";
import { GRID_UNIT, referralLink } from "./constants";
import { serverNow } from "./serverClock";
import type { DbConnection } from "./generated";
import type { GameCanvasHandle, PickedBody } from "./GameCanvas";
import type { CinematicCamera } from "./cinematic/controller";
import { MOMENT_KINDS, upcomingFights, type DirectorFilter, type Moment, type MomentKind, type Scope } from "./cinematic/director";
import type { Framing } from "./cinematic/cameraPath";
import { ASPECTS, CLIP_SECONDS, type Aspect } from "./recording/clipFormat";
import type { ClipStudio } from "./recording/clipStudio";
import { clipFile, downloadClip, shareClip, shareMethod } from "./recording/shareClip";
import { useStudio } from "./recording/useStudio";
import { fetchInviteCode } from "./inviteCode";
import { track } from "./track";

const MOVE_SECONDS = [5, 10, 20] as const;
const UPCOMING_LIMIT = 6;

const KIND_LABEL = {
  fight: "record.kind.fight",
  blackHole: "record.kind.blackHole",
  meteorite: "record.kind.meteorite",
  base: "record.kind.base",
} as const satisfies Record<MomentKind, string>;

/** Re-render while the camera mode or the studio changes. */
function useCameraMode(cinematic: CinematicCamera) {
  return useSyncExternalStore((fn) => cinematic.subscribe(fn), () => cinematic.getMode());
}


/**
 * Recording: what to film (the frame and length), how the camera moves (by hand, the
 * director, the selection, the player's next launch, or a move between two views), and the
 * finished clip with Share and Download.
 */
export default function RecordPanel({ conn, onClose, canvasRef, cinematic, studio }: {
  conn: DbConnection;
  onClose: () => void;
  canvasRef: React.RefObject<GameCanvasHandle | null>;
  cinematic: CinematicCamera;
  studio: ClipStudio;
}) {
  const t = useT();
  const mode = useCameraMode(cinematic);
  const snap = useStudio(studio);
  const [scope, setScope] = useState<Scope>("all");
  const [kinds, setKinds] = useState<ReadonlySet<MomentKind>>(() => new Set(MOMENT_KINDS));
  const [moveFrom, setMoveFrom] = useState<Framing | null>(null);
  const [moveTo, setMoveTo] = useState<Framing | null>(null);
  const [moveSeconds, setMoveSeconds] = useState<number>(MOVE_SECONDS[1]);
  const [sharing, setSharing] = useState(false);
  const filter: DirectorFilter = { scope, kinds };
  // What the map holds, read once a second: arrival times count down, and the selection
  // may change under the open panel.
  const [view, setView] = useState<{ now: number; moments: Moment[]; picked: PickedBody | null }>(
    () => ({ now: serverNow(), moments: [], picked: null }),
  );
  useEffect(() => {
    const read = () => setView({
      now: serverNow(),
      moments: canvasRef.current?.listMoments() ?? [],
      picked: canvasRef.current?.getPickedBody() ?? null,
    });
    const first = setTimeout(read, 0);
    const id = setInterval(read, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [canvasRef]);
  const { now, picked } = view;
  // Keep a running director in step with the filter the player sets.
  useEffect(() => { cinematic.setFilter({ scope, kinds }); }, [cinematic, scope, kinds]);

  const upcoming = upcomingFights(view.moments, filter, now, UPCOMING_LIMIT);
  const recording = snap.recordingSince !== null;

  const toggleKind = (k: MomentKind) => {
    const next = new Set(kinds);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setKinds(next);
  };

  const startRecording = () => {
    if (!studio.start()) return;
    track("clip_record_start", { aspect: snap.aspect, seconds: snap.seconds, camera: mode.kind });
    // The panel would cover what is being filmed.
    onClose();
  };

  const share = async () => {
    const clip = snap.clip;
    if (!clip || sharing) return;
    setSharing(true);
    try {
      const invite = await fetchInviteCode(conn).catch(() => null);
      const url = invite?.code ? referralLink(window.location.origin, invite.code) : window.location.origin;
      const file = clipFile(clip.blob, clip.name);
      if (shareMethod(navigator, file) === "share") {
        const shared = await shareClip(file, t("record.shareText"), url);
        if (shared) track("clip_share", { method: "share" });
      } else {
        // No share sheet with files here: save the clip and put the link on the clipboard,
        // ready to paste next to it.
        downloadClip(clip.blob, clip.name);
        await navigator.clipboard?.writeText(`${t("record.shareText")} ${url}`).catch(() => undefined);
        track("clip_share", { method: "download" });
      }
    } finally {
      setSharing(false);
    }
  };

  const row = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } as const;
  const section = { padding: "12px 0", borderBottom: `1px solid ${PANEL_BORDER}`, display: "flex", flexDirection: "column", gap: 8 } as const;
  const camBtn = (active: boolean) => panelButtonStyle({ size: "sm", filled: active, tone: active ? "cyan" : "neutral" });

  return (
    <SidePanel
      title={t("panel.record")}
      open
      onClose={onClose}
      testId="record-panel"
      footer={
        snap.unsupported ? undefined : (
          <div style={row}>
            <button
              type="button"
              data-testid="record-start"
              style={panelButtonStyle({ filled: true, size: "lg", enabled: !recording })}
              disabled={recording}
              onClick={startRecording}
            >
              {t("record.start")}
            </button>
            <label style={{ ...row, color: TEXT_COLOR, fontSize: FS.sm }}>
              <input
                type="checkbox"
                data-testid="record-buffer"
                checked={snap.buffering}
                onChange={(e) => studio.setBuffering(e.target.checked)}
              />
              {t("record.buffer")}
            </label>
          </div>
        )
      }
    >
      {snap.unsupported && <p style={{ color: TEXT_DIM, fontSize: FS.sm }}>{t("record.unsupported")}</p>}

      {snap.clip && (
        <div style={section} data-testid="record-clip">
          <video src={snap.clip.url} controls playsInline style={{ width: "100%", maxHeight: 360, background: MAP_BG }} />
          <div style={row}>
            <button type="button" data-testid="record-share" style={panelButtonStyle({ filled: true, enabled: !sharing })} disabled={sharing} onClick={() => { void share(); }}>
              {t("record.share")}
            </button>
            <button type="button" data-testid="record-download" style={panelButtonStyle({ tone: "neutral" })} onClick={() => { downloadClip(snap.clip!.blob, snap.clip!.name); track("clip_share", { method: "download" }); }}>
              {t("record.download")}
            </button>
            <button type="button" data-testid="record-discard" style={panelButtonStyle({ tone: "danger" })} onClick={() => studio.discard()}>
              {t("record.discard")}
            </button>
          </div>
        </div>
      )}

      <div style={section}>
        <SectionLabel style={{ marginBottom: 0 }}>{t("record.frame")}</SectionLabel>
        <TabList<Aspect>
          label={t("record.frame")}
          tabs={ASPECTS.map((a) => ({ id: a, label: t(`record.aspect.${a}`), testId: `record-aspect-${a}` }))}
          value={snap.aspect}
          onSelect={(a) => studio.setAspect(a)}
          wrap
        />
        <TabList<string>
          label={t("record.length")}
          tabs={CLIP_SECONDS.map((s) => ({ id: String(s), label: t("record.seconds", s), testId: `record-seconds-${s}` }))}
          value={String(snap.seconds)}
          onSelect={(s) => studio.setSeconds(Number(s))}
        />
        <label style={{ ...row, color: TEXT_COLOR, fontSize: FS.sm }}>
          <input type="checkbox" checked={snap.captions} onChange={(e) => studio.setCaptions(e.target.checked)} />
          {t("record.captions")}
        </label>
      </div>

      <div style={section}>
        <SectionLabel style={{ marginBottom: 0 }}>{t("record.camera")}</SectionLabel>
        <div style={row}>
          <button type="button" data-testid="record-cam-manual" aria-pressed={mode.kind === "manual"} style={camBtn(mode.kind === "manual")} onClick={() => cinematic.stop()}>
            {t("record.cam.manual")}
          </button>
          <button type="button" data-testid="record-cam-director" aria-pressed={mode.kind === "director"} style={camBtn(mode.kind === "director")} onClick={() => cinematic.startDirector(filter)}>
            {t("record.cam.director")}
          </button>
          <button
            type="button"
            data-testid="record-cam-follow"
            style={{ ...camBtn(false), ...(picked ? {} : panelButtonStyle({ size: "sm", enabled: false })) }}
            disabled={!picked}
            onClick={() => {
              if (!picked) return;
              cinematic.play({ kind: "body", x: picked.x * GRID_UNIT, y: picked.y * GRID_UNIT, zoom: 0.8, durationMs: null });
            }}
          >
            {t("record.cam.follow")}
          </button>
          <button type="button" data-testid="record-cam-next" aria-pressed={mode.kind === "armed"} style={camBtn(mode.kind === "armed")} onClick={() => cinematic.armNextLaunch(serverNow())}>
            {t("record.cam.nextLaunch")}
          </button>
        </div>
        {mode.kind === "armed" && <div style={{ color: TEXT_DIM, fontSize: FS.xs }} data-testid="record-armed">{t("record.cam.waiting")}</div>}
        <TabList<Scope>
          label={t("record.cam.director")}
          tabs={[
            { id: "all", label: t("record.scope.all"), testId: "record-scope-all" },
            { id: "mine", label: t("record.scope.mine"), testId: "record-scope-mine" },
          ]}
          value={scope}
          onSelect={setScope}
        />
        <div style={row}>
          {MOMENT_KINDS.map((k) => (
            <label key={k} style={{ ...row, gap: 4, color: TEXT_COLOR, fontSize: FS.sm }}>
              <input type="checkbox" checked={kinds.has(k)} onChange={() => toggleKind(k)} data-testid={`record-kind-${k}`} />
              {t(KIND_LABEL[k])}
            </label>
          ))}
        </div>
      </div>

      <div style={section}>
        <SectionLabel style={{ marginBottom: 0 }}>{t("record.upcoming")}</SectionLabel>
        {upcoming.length === 0 ? (
          <div style={{ color: TEXT_DIM, fontSize: FS.sm }}>{t("record.upcoming.empty")}</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }} data-testid="record-upcoming">
            {upcoming.map((m) => (
              <button
                key={m.key}
                type="button"
                style={{ ...panelButtonStyle({ size: "sm", tone: "neutral", block: true }), textAlign: "left" }}
                onClick={() => cinematic.play({ kind: "swarm", path: m.path!, holdMs: 3_500 }, { kind: "fight", probes: m.probes })}
              >
                {t("record.upcoming.row", m.probes, m.path!.arrivalMs - now)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={section}>
        <SectionLabel style={{ marginBottom: 0 }}>{t("record.move")}</SectionLabel>
        <div style={row}>
          <button type="button" data-testid="record-move-start" style={camBtn(moveFrom !== null)} onClick={() => setMoveFrom(canvasRef.current?.getCamera() ?? null)}>
            {t("record.move.start")}
          </button>
          <button type="button" data-testid="record-move-end" style={camBtn(moveTo !== null)} onClick={() => setMoveTo(canvasRef.current?.getCamera() ?? null)}>
            {t("record.move.end")}
          </button>
        </div>
        <TabList<string>
          label={t("record.move")}
          tabs={MOVE_SECONDS.map((s) => ({ id: String(s), label: t("record.seconds", s) }))}
          value={String(moveSeconds)}
          onSelect={(s) => setMoveSeconds(Number(s))}
        />
        <button
          type="button"
          data-testid="record-move-play"
          style={panelButtonStyle({ enabled: !!(moveFrom && moveTo) })}
          disabled={!(moveFrom && moveTo)}
          onClick={() => {
            if (!moveFrom || !moveTo) return;
            cinematic.play({ kind: "move", from: moveFrom, to: moveTo, durationMs: moveSeconds * 1000 });
            // The move is usually what the clip is for: close the panel so it can be seen.
            onClose();
          }}
        >
          {t("record.move.play")}
        </button>
      </div>
    </SidePanel>
  );
}
