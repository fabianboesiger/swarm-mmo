// Every published catalogue, imported statically and registered in one call.
//
// The browser fetches catalogues one at a time (`loadCatalog` in t.ts): a player reads one
// language, and the other four were dead weight in front of every first load. The Express
// server cannot work that way. It renders push notifications and event-log lines in
// whichever language each recipient picked, for any recipient, at any moment — and it
// ships as a single file: `vite.config.server.ts` names the entry `server.js` and the
// Dockerfile copies only that, so a dynamic import here would resolve to a chunk that
// never reaches the runtime image.
//
// Imported by client/server.ts and nothing else. Keeping it out of the browser's import
// graph is the whole point; importing it from anything under src/ that the SPA reaches
// would pull all five catalogues back into the main bundle.
import { de } from "./de.js";
import { es } from "./es.js";
import { fr } from "./fr.js";
import { tr } from "./tr.js";
import { zh } from "./zh.js";
import { ru } from "./ru.js";
import { registerCatalog } from "./t.js";

/** Make every published locale resolvable through `makeT`, synchronously. */
export function registerAllCatalogs(): void {
  registerCatalog("de", de);
  registerCatalog("es", es);
  registerCatalog("fr", fr);
  registerCatalog("tr", tr);
  registerCatalog("zh", zh);
  registerCatalog("ru", ru);
}
