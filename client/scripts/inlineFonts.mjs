// The game's two typefaces as @font-face rules with the files inlined, for the generated
// pages that cannot load anything else: the itch.io page and the video harness.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODULES = resolve(dirname(fileURLToPath(import.meta.url)), "../node_modules");
const data = (file) => readFileSync(resolve(MODULES, file)).toString("base64");

export function inlineFontFaces() {
  const inter = data("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2");
  const grotesk = data("@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2");
  return `@font-face { font-family: "Inter Variable"; font-weight: 100 900; src: url(data:font/woff2;base64,${inter}) format("woff2"); }
@font-face { font-family: "Space Grotesk Variable"; font-weight: 300 700; src: url(data:font/woff2;base64,${grotesk}) format("woff2"); }`;
}
