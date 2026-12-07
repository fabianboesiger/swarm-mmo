import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "./i18n";
import { Download, X } from "lucide-react";
import { useEscapeToClose } from "./escapeLayer";
import IconButton from "./IconButton";
import type { HudLayout } from "./hudLayout";
import { useInstallPrompt } from "./installPrompt";
import { FONT_FAMILY, FS, PANEL_BG, PANEL_BORDER, SHADOW, TEXT_FAINT, TEXT_MUTED, TEXT_STRONG, Z_POPOVER } from "./theme";

// Clear of the popover's own width (220) plus a margin, so it never runs off the right
// edge on a narrow screen.
const POPOVER_WIDTH = 220;
const POPOVER_MARGIN = 8;

export default function InstallButton({ layout }: { layout: HudLayout }) {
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
        // Same form as the account button beside it: labelled in the wide top row, an
        // icon on a phone, where the row is shared with the resources.
        label={layout === "wide" ? t("install.label") : undefined}
        shape={layout === "wide" ? "inline" : "tile"}
        bare={layout === "landscape"}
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
            background: PANEL_BG,
            border: `1px solid ${PANEL_BORDER}`,
            borderRadius: 12,
            padding: "12px 14px",
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            fontFamily: FONT_FAMILY,
            boxShadow: SHADOW,
          }}
        >
          <div style={{ flex: 1 }}>
            <div style={{ color: TEXT_STRONG, fontSize: FS.md, fontWeight: 600 }}>{t("install.cta")}</div>
            <div style={{ color: TEXT_MUTED, fontSize: FS.xs, marginTop: 2, lineHeight: 1.4 }}>
              {t("install.iosHelp")}
            </div>
          </div>
          <button
            onClick={() => setShowIosHelp(false)}
            style={{
              background: "none",
              border: "none",
              color: TEXT_FAINT,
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
