import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "./i18n";
import CoachMark from "./CoachMark";
import { panelButtonStyle } from "./PanelUI";
import { useEscapeToClose } from "./escapeLayer";
import { safeLocal } from "./storage";
import { ACCENT, RADIUS, SCRIM, Z_COACH } from "./theme";
import type { Rect } from "./coachPlacement";
import { HUD_TOUR_DONE_KEY, HUD_TOUR_STEPS } from "./hudTourSteps";

function rectOf(testId: string): Rect | null {
  const el = document.querySelector(`[data-testid="${testId}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/**
 * Four coach marks over the HUD, one after the other: resources, the next goal, Empire and
 * Help. Starts once, after the first quest (`run` goes up from QuestEvents), unless it was
 * seen before; `force` (Help's "Replay tour") shows it regardless. A stop whose control is
 * not on screen is skipped. Escape or Skip ends it.
 */
export default function HudTour({ run, force }: { run: number; force: boolean }) {
  const t = useT();
  const [step, setStep] = useState<number | null>(null);
  const [, setFrame] = useState(0);

  useEffect(() => {
    if (run === 0) return;
    if (!force && safeLocal.getItem(HUD_TOUR_DONE_KEY) === "1") return;
    // After the quest toast has had a moment, so the two do not land at once.
    const id = window.setTimeout(() => setStep(0), force ? 0 : 1500);
    return () => window.clearTimeout(id);
  }, [run, force]);

  // Follow the target through a resize or rotation.
  useEffect(() => {
    if (step === null) return;
    const onResize = () => setFrame((n) => n + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [step]);

  const finish = () => {
    safeLocal.setItem(HUD_TOUR_DONE_KEY, "1");
    setStep(null);
  };
  useEscapeToClose(step !== null, finish, Z_COACH);

  if (step === null) return null;
  // Skip stops whose control is not showing (the goal chip after the tutorial).
  let i = step;
  while (i < HUD_TOUR_STEPS.length && !rectOf(HUD_TOUR_STEPS[i].target)) i++;
  if (i >= HUD_TOUR_STEPS.length) {
    // Rendering stays pure: the bookkeeping waits for the next tick.
    window.setTimeout(finish, 0);
    return null;
  }
  const stop = HUD_TOUR_STEPS[i];
  const target = rectOf(stop.target)!;
  const last = i === HUD_TOUR_STEPS.length - 1;
  const pad = 4;

  return createPortal(
    <div data-testid="hud-tour" style={{ position: "fixed", inset: 0, zIndex: Z_COACH }}>
      <div onClick={finish} style={{ position: "absolute", inset: 0, background: SCRIM }} />
      {/* The control being explained, outlined through the scrim. */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          left: target.x - pad,
          top: target.y - pad,
          width: target.w + pad * 2,
          height: target.h + pad * 2,
          borderRadius: RADIUS.md + pad,
          outline: `2px solid ${ACCENT}`,
          pointerEvents: "none",
        }}
      />
      <CoachMark
        target={target}
        testId="hud-tour-card"
        count={t("tour.count", i + 1, HUD_TOUR_STEPS.length)}
        actions={
          <>
            {!last && <button onClick={finish} style={panelButtonStyle({ tone: "neutral", size: "sm" })}>{t("tour.skip")}</button>}
            <button
              data-testid="hud-tour-next"
              onClick={() => (last ? finish() : setStep(i + 1))}
              style={panelButtonStyle({ filled: true, size: "sm" })}
            >
              {last ? t("tour.done") : t("tour.next")}
            </button>
          </>
        }
      >
        {t(stop.copy)}
      </CoachMark>
    </div>,
    document.body,
  );
}
