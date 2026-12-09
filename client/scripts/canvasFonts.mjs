// Registers the game's two typefaces with the node canvas, under the family names theme.ts
// asks for, so the generated images set their text exactly as the game and the site do.
import { GlobalFonts } from "@napi-rs/canvas";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODULES = resolve(dirname(fileURLToPath(import.meta.url)), "../node_modules");

export function registerGameFonts() {
  const fonts = [
    ["@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", "Inter Variable"],
    ["@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2", "Space Grotesk Variable"],
  ];
  for (const [file, family] of fonts) {
    if (!GlobalFonts.registerFromPath(resolve(MODULES, file), family)) {
      throw new Error(`could not register ${family} from ${file}`);
    }
  }
}
