import { useT } from "./i18n";
import { ACCENT, FS } from "./theme";

/** Marks a moderator next to their name, on the player card and in chat. */
export default function ModBadge() {
  const t = useT();
  return (
    <span
      data-testid="mod-badge"
      style={{
        color: ACCENT,
        border: `1px solid ${ACCENT}`,
        borderRadius: 3,
        fontSize: FS.xs,
        fontWeight: 700,
        padding: "0 4px",
        lineHeight: 1.4,
        flexShrink: 0,
      }}
    >{t("mod.badge")}</span>
  );
}
