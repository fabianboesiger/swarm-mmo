import { useEffect } from "react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import ChatChannel from "./ChatChannel";
import { setChatSubscription } from "./db";

/** Global chat. Clan chat sits in the Clan panel, beside the clan it belongs to. */
export default function ChatPanel({
  conn,
  myIdentity,
  open,
  onClose,
  onViewPlayer,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onViewPlayer: (identity: string) => void;
}) {
  const t = useT();
  // Hold the global backlog only while this panel is up. `conn` is a dependency because a
  // reconnect resets the subscription slot under the open panel.
  useEffect(() => {
    setChatSubscription(open);
    return () => setChatSubscription(false);
  }, [open, conn]);
  return (
    <SidePanel title={t("panel.chat")} open={open} onClose={onClose}>
      <ChatChannel conn={conn} myIdentity={myIdentity} channel="global" open={open} fill onViewPlayer={onViewPlayer} />
    </SidePanel>
  );
}
