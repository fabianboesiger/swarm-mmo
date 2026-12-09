// Double-invite campaigns: while one runs, an invitee who joins through a link pays the
// referrer REFERRAL_CAMPAIGN_MULTIPLIER times the referral reward once they qualify. Fixed
// campaigns run on yearly dates; a random one runs once per cycle and keeps its distance from
// every credit pack sale that runs (random sales themselves yield to the fixed events). The module decides it when the referral is recorded
// (`active_invite_campaign` in server/spacetimedb/src/promo.rs); this tells the invite panel
// whether one is running, from the same schedule.
//
// No React or window access, so it is testable on its own.
import { CAMPAIGNS } from "./inviteCampaigns.js";
import { SALE_CONFIG, saleWindowsBetween, type SaleConfig } from "./packSale.js";
import { activePromo, type ActivePromo, type Calendar, type FixedPromo } from "./promoSchedule.js";

export { CAMPAIGNS };

/** The campaign running at `nowMs`, or null. Random campaigns yield to every pack sale. */
export function activeReferralCampaign(
  nowMs: number,
  campaigns: Calendar = CAMPAIGNS,
  sales: SaleConfig = SALE_CONFIG,
): ActivePromo<FixedPromo> | null {
  return activePromo(campaigns, nowMs, (from, to) => saleWindowsBetween(from, to, sales).length > 0);
}
