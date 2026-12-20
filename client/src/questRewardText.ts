// A quest reward as text, e.g. "+5 credits, +10 probes": the quest list and the completion
// toast both show it, and the skip dialog without the signs. Parts worth nothing are left out.
import type { Fmt, TFunc } from "./i18n";
import type { QuestReward } from "./quests";

export function questRewardText(t: TFunc, fmt: Fmt, reward: QuestReward, signed = true): string {
  const plus = signed ? "+" : "";
  const parts: string[] = [];
  if (reward.credits > 0) parts.push(`${plus}${fmt.n(reward.credits)} ${t("noun.credit", reward.credits)}`);
  if (reward.probes > 0) parts.push(`${plus}${fmt.n(reward.probes)} ${t("noun.probe", reward.probes)}`);
  if (reward.energy > 0) parts.push(`${plus}${t("tech.costEnergy", reward.energy)}`);
  return parts.join(", ");
}
