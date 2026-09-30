import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "./i18n";
import { Download, X } from "lucide-react";
import { useEscapeToClose } from "./escapeLayer";
import IconButton from "./IconButton";
import { useInstallPrompt } from "./installPrompt";
import { CYAN, FONT_FAMILY, Z_POPOVER } from "./constants";

// Clear of the popover's own width (220) plus a margin, so it never runs off the right
// edge on a narrow screen.
const POPOVER_WIDTH = 220;
const POPOVER_MARGIN = 8;

export default function InstallButton() {
  const t = useT();
  const { canInstall, needsIosInstructions, install } = useInstallPrompt();
  const [showIosHelp, setShowIosHelp] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Closes like every other popover: Escape, or a press anywhere outside it. The button
  // that opened it is excluded, since it already toggles the popover on its own click.
  useEscapeToClose(showIosHelp, () => setShowIosHelp(false), Z_POPOVER);
  useEffect(() => {
    if (!showIosHelp) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      setShowIosHelp(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [showIosHelp]);

  // Portalled to document.body, and measured rather than `position: absolute` inside the
  // button's own wrapper — that wrapper sits in TopBar's `.nav-scroll` row, which is
  // `overflowY: hidden` and exactly one button tall, so an in-place popover was clipped to
  // nothing on real hardware (Playwright's `toBeVisible()` does not check ancestor
  // clipping, which is why install-button.spec.ts never caught it).
  useLayoutEffect(() => {
    // No cleanup of `popoverPos` needed on close: it is only ever read from the JSX guard
    // below, which already requires `showIosHelp`.
    if (!showIosHelp) return;
    const place = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const left = Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - POPOVER_MARGIN);
      setPopoverPos({ top: rect.bottom + 8, left: Math.max(POPOVER_MARGIN, left) });
    };
    place();
    // A device rotation invalidates the measured position; close rather than let a
    // fixed-position popover drift from its anchor. (Not re-measured on scroll: the row
    // it anchors to is the only thing that scrolls under it, and Playwright's own
    // click-then-scrollIntoView on the button already fires one scroll event per open,
    // which a scroll-based close would race.)
    const close = () => setShowIosHelp(false);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [showIosHelp]);

  if (!canInstall && !needsIosInstructions) return null;

  return (
    <div ref={anchorRef} style={{ position: "relative", flexShrink: 0 }}>
      <IconButton
        icon={<Download size={18} />}
        label={t("install.label")}
        active={showIosHelp}
        onClick={() => {
          if (needsIosInstructions) setShowIosHelp((v) => !v);
          else void install();
        }}
        title={t("install.title")}
      />
      {showIosHelp && popoverPos && createPortal(
        <div
          ref={popoverRef}
          data-testid="install-ios-popover"
          style={{
            position: "fixed",
            top: popoverPos.top,
            left: popoverPos.left,
            width: POPOVER_WIDTH,
            zIndex: Z_POPOVER,
            background: "rgba(10, 10, 20, 0.97)",
            border: `1px solid ${CYAN}33`,
            borderRadius: 12,
            padding: "12px 14px",
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            fontFamily: FONT_FAMILY,
            boxShadow: "0 4px 24px rgba(0, 229, 255, 0.1)",
          }}
        >
          <div style={{ flex: 1 }}>
            <div style={{ color: "#fff", fontSize: "0.85rem", fontWeight: 600 }}>{t("install.cta")}</div>
            <div style={{ color: "#99a", fontSize: "0.75rem", marginTop: 2, lineHeight: 1.4 }}>
              {t("install.iosHelp")}
            </div>
          </div>
          <button
            onClick={() => setShowIosHelp(false)}
            style={{
              background: "none",
              border: "none",
              color: "#667",
              cursor: "pointer",
              padding: "0 2px",
              lineHeight: 0,
            }}
            title={t("common.close")}
            aria-label={t("common.close")}
            className="touch-hit"
          >
            <X size={16} />
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}
