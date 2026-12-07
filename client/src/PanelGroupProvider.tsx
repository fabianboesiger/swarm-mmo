import { useEffect, useMemo, type ReactNode } from "react";
import type { DbConnection } from "./generated";
import { useT } from "./i18n";
import { useQuestProgress } from "./useQuestProgress";
import { PanelGroupContext } from "./SidePanel";
import { groupOf, rememberMember, visibleMembers, type ActivePopup } from "./TopBar";

/**
 * Gives the open panel its group's tabs (Empire: Focus, Command Center, Tech; Social: Chat,
 * Clan; Account: Account, Customize), so a panel's siblings are one tap away inside it
 * rather than buttons of their own in the HUD. Remembers the tab last shown in each group.
 */
export default function PanelGroupProvider({ conn, myIdentity, activePopup, setActivePopup, children }: {
  conn: DbConnection;
  myIdentity: string;
  activePopup: ActivePopup;
  setActivePopup: (p: ActivePopup) => void;
  children: ReactNode;
}) {
  const t = useT();
  const { tutorialDone } = useQuestProgress(conn, myIdentity);
  useEffect(() => rememberMember(activePopup), [activePopup]);
  const group = groupOf(activePopup);
  const value = useMemo(() => {
    if (!group || !activePopup) return null;
    return {
      tabs: visibleMembers(group, tutorialDone).map((m) => ({ id: m.id, label: t(m.label), testId: m.testId })),
      active: activePopup,
      onSelect: (id: string) => setActivePopup(id as ActivePopup),
    };
  }, [group, activePopup, tutorialDone, t, setActivePopup]);
  return <PanelGroupContext.Provider value={value}>{children}</PanelGroupContext.Provider>;
}
