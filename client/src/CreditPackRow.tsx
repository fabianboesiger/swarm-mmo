import { useState } from "react";
import { useFmt, useLocale, useT } from "./i18n";
import { bcp47 } from "./i18n/locale";
import { panelButtonStyle } from "./PanelUI";
import { startCheckout, useCreditPacks, useSaleName, type CreditPacks } from "./useCreditPacks";
import { FS, GOLD, TEXT_DIM, TEXT_MUTED, TEXT_STRONG } from "./theme";

/** A Stripe minor-unit amount as a price in `locale`, for example 499 usd as "$4.99". */
function formatPrice(locale: string, currency: string, unitAmount: number): string {
  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency: currency.toUpperCase() });
  const digits = fmt.resolvedOptions().maximumFractionDigits ?? 2;
  return fmt.format(unitAmount / 10 ** digits);
}

/**
 * The buy-credits buttons, shared by the Customize panel and the sale popup so both offer
 * exactly the same thing: each pack's credits, its bonus while a sale runs, its price in the
 * player's currency, the best-value tag, and the time left on the sale.
 */
export default function CreditPackRow({
  verified,
  active = true,
  packs,
}: {
  verified: boolean;
  active?: boolean;
  /** The offer from a caller that already holds one, so it is not fetched twice. */
  packs?: CreditPacks;
}) {
  const t = useT();
  const fmt = useFmt();
  const locale = bcp47(useLocale());
  const saleName = useSaleName();
  const own = useCreditPacks(active && !packs);
  const { offer, msLeft } = packs ?? own;
  const [sending, setSending] = useState(false);

  const buy = async (credits: number) => {
    setSending(true);
    // On success the page navigates away to Checkout, so only a failure needs the reset.
    if (!(await startCheckout(credits, t("fail.checkout")))) setSending(false);
  };

  const enabled = !sending && verified;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }} data-testid="credit-packs">
      <div style={{ display: "flex", gap: 8 }}>
        {offer.packs.map((p) => {
          const best = offer.bestValue === p.credits;
          return (
            <button
              key={p.credits}
              data-testid={`credit-pack-${p.credits}`}
              onClick={() => buy(p.credits)}
              disabled={!enabled}
              style={{
                // A dark card rather than the solid accent fill: the credits, bonus and
                // price are coloured text, which the light fill made unreadable.
                ...panelButtonStyle({ enabled, card: true }),
                ...(p.bonusCredits > 0 && enabled ? { borderColor: GOLD } : {}),
                flex: 1,
                padding: "10px 4px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
              }}
            >
              {best ? (
                <span data-testid="credit-pack-best" style={{ color: GOLD, fontSize: FS.xs, fontWeight: 700 }}>
                  {t("skins.bestValue")}
                </span>
              ) : offer.bestValue !== null && (
                // The same line, empty, on the other packs, so every amount sits at one height.
                <span aria-hidden="true" style={{ visibility: "hidden", fontSize: FS.xs, fontWeight: 700 }}>
                  {t("skins.bestValue")}
                </span>
              )}
              {/* White even while the button is disabled (a guest, or a checkout starting): the
                  amount is what the row is for, and the disabled grey made it unreadable. */}
              <span style={{ color: TEXT_STRONG, fontWeight: 700, fontSize: FS.md }}>+{p.credits}</span>
              {p.bonusCredits > 0 && (
                <span data-testid="credit-pack-bonus" style={{ color: GOLD, fontWeight: 700, fontSize: FS.xs }}>
                  {t("skins.packBonus", p.bonusCredits)}
                </span>
              )}
              {offer.currency && p.unitAmount !== null && (
                <span data-testid="credit-pack-price" style={{ color: TEXT_MUTED, fontSize: FS.xs }}>
                  {formatPrice(locale, offer.currency, p.unitAmount)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {offer.sale && (
        <div data-testid="credit-pack-sale" style={{ color: TEXT_DIM, fontSize: FS.xs, textAlign: "center" }}>
          {t("skins.bonusEndsIn", saleName(offer.sale), fmt.span(msLeft))}
        </div>
      )}
    </div>
  );
}
