// The double-invite campaign calendar from balance.json, parsed and validated. Its own module
// because both sides of the yielding read it: random pack sales (packSale.ts) yield to the
// fixed events here, and random invite events (referralCampaign.ts) yield to the sales.
import { REFERRAL_FIXED_CAMPAIGNS, REFERRAL_IRREGULAR_CAMPAIGN } from "./balance.generated.js";
import { parseFixed, parseIrregular, type Calendar } from "./promoSchedule.js";

function fail(msg: string): never {
  throw new Error(`referral campaign config: ${msg}`);
}

/** Importing this module throws if the config is invalid. */
export const CAMPAIGNS: Calendar = {
  fixed: parseFixed(REFERRAL_FIXED_CAMPAIGNS, "REFERRAL_FIXED_CAMPAIGNS", fail, () => ({})),
  irregular: parseIrregular(REFERRAL_IRREGULAR_CAMPAIGN, "REFERRAL_IRREGULAR_CAMPAIGN", fail),
};
