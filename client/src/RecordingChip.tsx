import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n";
import { panelButtonStyle } from "./PanelUI";
import { belowTopBar } from "./constants";
import { cssVar } from "./palette";
import { FS, PANEL_BG, PANEL_BORDER, RADIUS, SCRIM, TEXT_STRONG, Z_NOTICE } from "./theme";
import { aspectRatio, centredCrop } from "./recording/clipFormat";
import type { ClipStudio } from "./recording/clipStudio";
import { useStudio } from "./recording/useStudio";
import { track } from "./track";

/** The window size, kept current. */
function useWindowSize() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return size;
}

/**
 * What is on screen while the map is being filmed: a mask darkening everything outside the
 * clip's frame, and a chip with the elapsed time, Stop, and Clip while the buffer runs.
 * Both are page elements, so neither ends up in the clip.
 */
export default function RecordingChip({ studio, onFinished }: { studio: ClipStudio; onFinished: () => void }) {
  const t = useT();
  const snap = useStudio(studio);
  const { w, h } = useWindowSize();
  const recording = snap.recordingSince !== null;
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(id);
  }, [recording]);

  // Open the panel on the finished clip when a recording ends, by Stop or by its limit.
  const wasRecording = useRef(recording);
  useEffect(() => {
    if (wasRecording.current && !recording) onFinished();
    wasRecording.current = recording;
  }, [recording, onFinished]);

  if (!recording && !snap.buffering) return null;
  const crop = centredCrop(w, h, aspectRatio(snap.aspect));
  const shade = SCRIM;
  const elapsed = recording ? Math.min(snap.seconds, Math.floor((now - snap.recordingSince!) / 1000)) : 0;

  return (
    <>
      {/* Four bands around the frame rather than one element with a hole, so the map
          inside stays exactly as drawn. */}
      <div aria-hidden="true" data-testid="record-viewfinder" style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: Z_NOTICE - 1 }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: crop.x, height: h, background: shade }} />
        <div style={{ position: "absolute", left: crop.x + crop.w, top: 0, right: 0, height: h, background: shade }} />
        <div style={{ position: "absolute", left: crop.x, top: 0, width: crop.w, height: crop.y, background: shade }} />
        <div style={{ position: "absolute", left: crop.x, top: crop.y + crop.h, width: crop.w, bottom: 0, background: shade }} />
      </div>
      <div
        role="status"
        data-testid="record-chip"
        style={{
          position: "fixed", top: belowTopBar(8), left: "50%", transform: "translateX(-50%)", zIndex: Z_NOTICE,
          display: "flex", alignItems: "center", gap: 10, padding: "6px 8px 6px 12px",
          background: PANEL_BG, border: `1px solid ${PANEL_BORDER}`, borderRadius: RADIUS.md, color: TEXT_STRONG, fontSize: FS.sm,
        }}
      >
        {recording && (
          <>
            <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", background: cssVar.danger }} />
            <span data-testid="record-elapsed" style={{ fontVariantNumeric: "tabular-nums" }}>{t("record.elapsed", elapsed, snap.seconds)}</span>
            <button type="button" data-testid="record-stop" style={panelButtonStyle({ size: "sm", tone: "danger" })} onClick={() => { void studio.stop(); }}>
              {t("record.stop")}
            </button>
          </>
        )}
        {snap.buffering && (
          <button
            type="button"
            data-testid="record-clip-buffer"
            style={panelButtonStyle({ size: "sm" })}
            onClick={() => {
              void studio.clipBuffer().then((ok) => {
                if (!ok) return;
                track("clip_buffer");
                onFinished();
              });
            }}
          >
            {t("record.clip")}
          </button>
        )}
      </div>
    </>
  );
}
