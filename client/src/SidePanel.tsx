import React from "react";
import { useT } from "./i18n";
import { X } from "lucide-react";
import { FONT_FAMILY, CYAN, belowTopBar, Z_PANEL } from "./constants";
import { PANEL_BORDER, TEXT_FAINT } from "./PanelUI";
import { useEscapeToClose } from "./escapeLayer";

export default function SidePanel({
  title,
  open,
  onClose,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const t = useT();
  useEscapeToClose(open, onClose, Z_PANEL);
  return (
    <div
      className="side-panel"
      style={{
        position: "absolute",
        // Below the top bar rather than over it: the bar is how a player switches from one
        // panel to another, and its unread dots are the only sign of new chat or logs.
        top: belowTopBar(8),
        right: 0,
        bottom: 0,
        width: 400,
        background: "rgba(10, 10, 20, 0.97)",
        borderLeft: `1px solid ${PANEL_BORDER}`,
        transform: open ? "translateX(0)" : "translateX(100%)",
        transition: "transform 0.25s ease",
        zIndex: Z_PANEL,
        display: "flex",
        flexDirection: "column",
        pointerEvents: open ? "auto" : "none",
        fontFamily: FONT_FAMILY,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 16px 12px",
          borderBottom: `1px solid ${PANEL_BORDER}`,
          flexShrink: 0,
        }}
      >
        <span style={{ color: CYAN, fontWeight: 700, fontSize: "0.95rem" }}>{title}</span>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: TEXT_FAINT,
            cursor: "pointer",
            lineHeight: 0,
            padding: "4px 8px",
          }}
          title={t("common.close")}
          aria-label={t("common.close")}
        >
          <X size={18} />
        </button>
      </div>

      {/* Content */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        {children}
      </div>
    </div>
  );
}
