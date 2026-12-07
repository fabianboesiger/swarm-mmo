import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "./i18n";
import type { DbConnection } from "./generated";
import { findPlayerByHex } from "./dbHelpers";
import { useDbChange } from "./useDbChange";
import { useCreditPacks, useSaleName } from "./useCreditPacks";
import CreditPackRow from "./CreditPackRow";
import { modalActionButtonStyle, modalActionsRowStyle, ModalOverlay, ModalTitle } from "./PanelUI";
import { FS, TEXT_MUTED } from "./theme";

/**
 * Whether this page load is the return from Stripe Checkout. Read when the module loads,
 * because App strips the query string from the URL as soon as the game is entered.
 */
const RETURNED_FROM_CHECKOUT =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).has("purchase");

/**
 * The buy-credits offer, shown at the start of every session while a bonus sale runs.
 *
 * Only for a verified player, who is the only one who can buy, and not on the load that
 * returns from Checkout. Nothing is stored: a reload during the sale shows it again. Whether
 * a sale runs is the server's answer from /api/credit-packs (or, if that fails, the same
 * schedule computed here), so the popup and Checkout agree.
 *
 * Calls `onDone` exactly once, whether or not it showed, so App can hold the install prompt
 * and the tips back until it has had its turn.
 */
export default function SalePopup({ conn, myIdentity, onDone }: { conn: DbConnection; myIdentity: string; onDone: () => void }) {
  const t = useT();
  const saleName = useSaleName();
  useDbChange([conn.db.player]);
  const player = findPlayerByHex(conn, myIdentity);
  const packs = useCreditPacks(true);
  const [state, setState] = useState<"pending" | "open" | "done">("pending");

  // Decided once, during render, as soon as both the player row (a missing one is a row
  // still arriving, not a guest) and the server's answer on the sale are in.
  if (state === "pending" && player && packs.settled) {
    setState(player.verified && !RETURNED_FROM_CHECKOUT && packs.offer.sale ? "open" : "done");
  }

  useEffect(() => {
    if (state === "done") onDone();
    // onDone is a state setter from the caller and stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (state !== "open") return null;

  const dismiss = () => setState("done");

  const sale = packs.offer.sale;
  return createPortal(
    <ModalOverlay onDismiss={dismiss} zIndex={1955} width={380} testId="sale-popup">
      <ModalTitle>{sale ? saleName(sale) : t("sale.name.irregular")}</ModalTitle>
      <div style={{ color: TEXT_MUTED, fontSize: FS.sm, lineHeight: 1.5 }}>{t("sale.body")}</div>
      <CreditPackRow verified packs={packs} />
      <div style={modalActionsRowStyle}>
        <button onClick={dismiss} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
          <X size={15} />{t("common.close")}
        </button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
