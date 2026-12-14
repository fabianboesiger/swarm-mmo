import { useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";

import { bodyNameOf } from "./bodyNames";
import {
  MAX_BOOKMARK_NAME_LENGTH,
  type Bookmark,
  bookmarkLabel,
  getBookmarks,
  removeBookmark,
  renameBookmark,
  setBookmarks,
  useBookmarks,
} from "./bookmarks";
import { useEscapeToClose } from "./escapeLayer";
import type { GameCanvasHandle } from "./GameCanvas";
import type { DbConnection } from "./generated";
import { useT } from "./i18n";
import { hexOf } from "./identityHex";
import { PanelBox, PanelEmpty, panelButtonStyle, panelInputStyle, textButtonStyle } from "./PanelUI";
import SidePanel from "./SidePanel";
import { FS, TEXT_COLOR, TEXT_DISABLED, TEXT_FAINT, TOUCH_TARGET, Z_PANEL } from "./theme";
import { useDbChange } from "./useDbChange";
import { useViewport } from "./useViewport";

/**
 * The player's bookmarked planets. A click on a name selects the planet and leaves the
 * camera where it is; "Go to" moves the camera there. Bookmarks are added from the
 * selection tray.
 */
export default function BookmarksPanel({
  conn,
  myIdentity,
  open,
  onClose,
  canvasRef,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  canvasRef: RefObject<GameCanvasHandle | null>;
}) {
  const t = useT();
  const { phone } = useViewport();
  const bookmarks = useBookmarks(myIdentity);
  // Names and owners change under the list: a planet is renamed, or captured.
  useDbChange([conn.db.planet, conn.db.body_name]);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  // What the rename box holds right now, for the blur that fires when it unmounts: after
  // Escape it is null, so cancelling does not save on the way out.
  const editingRef = useRef(editing);
  const edit = (next: { id: string; name: string } | null) => {
    editingRef.current = next;
    setEditing(next);
  };

  const update = (fn: (list: Bookmark[]) => Bookmark[]) =>
    setBookmarks(myIdentity, fn(getBookmarks(myIdentity)));
  const saveRename = () => {
    const current = editingRef.current;
    if (current) update((list) => renameBookmark(list, current.id, current.name));
    edit(null);
  };
  // Above the panel's own Escape layer, so Escape cancels the rename and leaves the panel open.
  useEscapeToClose(editing !== null, () => edit(null), Z_PANEL + 1);
  // On a phone the panel covers the map, so it gets out of the way once the player has
  // picked something to look at.
  const done = () => { if (phone) onClose(); };
  // Small in the side panel, finger-sized on a phone.
  const button = (tone: "cyan" | "neutral") => ({
    ...panelButtonStyle({ size: "sm", tone }),
    ...(phone ? { minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET } : {}),
  });

  return (
    <SidePanel title={t("panel.bookmarks")} open={open} onClose={onClose}>
      <PanelBox>
        {bookmarks.length === 0 && <PanelEmpty>{t("bookmarks.empty")}</PanelEmpty>}
        {bookmarks.map((b) => {
          const id = BigInt(b.id);
          // Only known once the planet is loaded; an unloaded one loads when selected.
          const planet = conn.db.planet.planetId.find(id);
          const lost = planet != null && !(planet.ownerId && hexOf(planet.ownerId) === myIdentity);
          const label = bookmarkLabel(b, bodyNameOf(conn, "planet", id));
          return (
            <div
              key={b.id}
              data-testid="bookmark-row"
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 0", fontSize: FS.sm }}
            >
              {editing?.id === b.id ? (
                <input
                  type="text"
                  data-testid="bookmark-rename-input"
                  aria-label={t("bookmarks.rename")}
                  placeholder={label}
                  maxLength={MAX_BOOKMARK_NAME_LENGTH}
                  value={editing.name}
                  onChange={(e) => edit({ id: b.id, name: e.target.value })}
                  onKeyDown={(e) => { if (e.key === "Enter") saveRename(); }}
                  onBlur={saveRename}
                  autoFocus
                  style={{ ...panelInputStyle, flex: 1, minWidth: 0 }}
                />
              ) : (
                <button
                  data-testid="bookmark-name"
                  title={lost ? t("bookmarks.lost") : t("bookmarks.select")}
                  disabled={lost}
                  onClick={() => { canvasRef.current?.selectBodies("planet", [id]); done(); }}
                  style={{
                    ...textButtonStyle,
                    color: lost ? TEXT_DISABLED : TEXT_COLOR,
                    cursor: lost ? "default" : "pointer",
                    minHeight: phone ? TOUCH_TARGET : undefined,
                    flex: 1, minWidth: 0, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  }}
                >
                  <span data-user-content>{label}</span>
                  {label !== `#${b.id}` && <span style={{ color: TEXT_FAINT }}> #{b.id}</span>}
                  {lost && <span data-testid="bookmark-lost" style={{ color: TEXT_FAINT }}> ({t("bookmarks.lost")})</span>}
                </button>
              )}
              <button
                data-testid="bookmark-goto"
                onClick={() => { canvasRef.current?.focusPlanet(b.x, b.y); done(); }}
                style={button("cyan")}
              >
                {t("bookmarks.goTo")}
              </button>
              <button
                data-testid="bookmark-rename"
                onClick={() => edit({ id: b.id, name: b.name })}
                style={button("neutral")}
              >
                {t("bookmarks.rename")}
              </button>
              <button
                data-testid="bookmark-remove"
                aria-label={t("bookmarks.remove")}
                title={t("bookmarks.remove")}
                onClick={() => update((list) => removeBookmark(list, b.id))}
                style={{ ...button("neutral"), display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </PanelBox>
    </SidePanel>
  );
}
