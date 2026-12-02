import { useT } from "./i18n";
import { CYAN } from "./constants";

/** Marks a moderator next to their name, on the player card and in chat. */
export default function ModBadge() {
  const t = useT();
  return (
    <span
      data-testid="mod-badge"
      style={{
        color: CYAN,
        border: `1px solid ${CYAN}`,
        borderRadius: 3,
        fontSize: "0.6rem",
        fontWeight: 700,
        padding: "0 4px",
        lineHeight: 1.4,
        flexShrink: 0,
      }}
    >{t("mod.badge")}</span>
  );
}
