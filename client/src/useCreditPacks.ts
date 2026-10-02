import { useEffect, useState } from "react";
import { hasKey, useT, type Key } from "./i18n";
import { creditPackOffer, type CreditPackOffer } from "./packOffer";
import { serverNow } from "./serverClock";
import { safeLocal } from "./storage";
import { showToast } from "./toast";

/** How often the sale countdown re-renders. It shows minutes at the finest. */
const COUNTDOWN_INTERVAL_MS = 1_000;

/** The browser's preferred locales, which decide the currency the packs are priced in. */
function browserLocales(): string[] {
  return [...(navigator.languages ?? [navigator.language])].filter(Boolean);
}

async function fetchOffer(): Promise<CreditPackOffer> {
  const res = await fetch(`/api/credit-packs?locales=${encodeURIComponent(browserLocales().join(","))}`);
  if (!res.ok) throw new Error(`credit-packs ${res.status}`);
  return (await res.json()) as CreditPackOffer;
}

/** The same offer once its sale has run out, until the refetch answers. */
function withoutSale(offer: CreditPackOffer): CreditPackOffer {
  return { ...offer, sale: null, packs: offer.packs.map((p) => ({ ...p, bonusCredits: 0 })) };
}

export type CreditPacks = { offer: CreditPackOffer; msLeft: number; settled: boolean };

/**
 * The credit packs as the server prices them, the active bonus sale, and the time left on
 * it. Until the server answers, or if it cannot, the packs and the sale come from the same
 * schedule computed locally, without prices, so the row is never empty.
 */
export function useCreditPacks(enabled: boolean): CreditPacks {
  const [now, setNow] = useState(() => serverNow());
  const [fetched, setFetched] = useState<CreditPackOffer | null>(null);
  // True once the first fetch has answered or failed, so a caller deciding on the sale
  // (the session-start popup) decides on the server's answer rather than the fallback.
  const [settled, setSettled] = useState(false);
  const offer = fetched ?? creditPackOffer(browserLocales(), null, now);
  const msLeft = offer.sale ? Math.max(0, offer.sale.endsAtMs - now) : 0;
  // A dependency of the fetch below, so the offer is fetched again once the sale has run
  // out and the bonus disappears.
  const ended = offer.sale !== null && msLeft === 0;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchOffer()
      .then((o) => { if (!cancelled) setFetched(o); })
      .catch(() => { if (!cancelled) setFetched(null); })
      .finally(() => { if (!cancelled) setSettled(true); });
    return () => { cancelled = true; };
  }, [enabled, ended]);

  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => setNow(serverNow()), COUNTDOWN_INTERVAL_MS);
    return () => clearInterval(t);
  }, [enabled]);

  return { offer: ended ? withoutSale(offer) : offer, msLeft, settled };
}

/** Opens Stripe Checkout for one pack. Resolves false, after a toast, if it could not. */
export async function startCheckout(packCredits: number, failText: string): Promise<boolean> {
  const token = safeLocal.getItem("spacetimedb_token");
  try {
    const res = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, pack: packCredits, locales: browserLocales().join(",") }),
    });
    const { url } = await res.json();
    if (!url) throw new Error("no checkout url");
    window.location.assign(url);
    return true;
  } catch {
    showToast(failText, "error");
    return false;
  }
}

/** Every catalogue entry naming a sale. All are plain strings, so none takes arguments. */
type SaleNameKey = Extract<Key, `sale.name.${string}`>;

function isSaleNameKey(key: string): key is SaleNameKey {
  return key.startsWith("sale.name.") && hasKey(key);
}

/**
 * The player-facing name of a sale: its own for a fixed sale, a generic one otherwise.
 * packSale.test.ts asserts every configured fixed sale has its own entry.
 */
export function useSaleName(): (sale: NonNullable<CreditPackOffer["sale"]>) => string {
  const t = useT();
  return (sale) => {
    const key = `sale.name.${sale.id}`;
    return t(sale.kind === "fixed" && isSaleNameKey(key) ? key : "sale.name.irregular");
  };
}
