// The words a recording's caption shows for a shot.
import type { Fmt } from "../i18n/format";
import type { TFunc } from "../i18n";
import type { Caption } from "./controller";

export function captionText(c: Caption, t: TFunc, fmt: Fmt): string {
  switch (c.kind) {
    case "fight": return `${fmt.compact(c.probes)} ${t("noun.probe", c.probes)}`;
    case "blackHole": return t("cine.blackHole");
    case "meteorite": return t("cine.meteorite");
    case "base": return t("cine.base");
  }
}
