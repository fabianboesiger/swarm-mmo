// public/scene.js is generated from src/scene/main.ts and the render module it imports. A
// change to the game's drawing that is not rebuilt into it would leave the landing page
// showing the old map, so this fails until `npm run generate:scene` has been run.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
// @ts-expect-error: a plain .mjs build script with no type declarations.
import { SCENE_OUT, bundleScene } from "../../scripts/build-scene.mjs";

describe("public/scene.js", () => {
  it("matches a fresh build of src/scene/main.ts", async () => {
    const fresh: string = await bundleScene();
    expect(readFileSync(SCENE_OUT, "utf8") === fresh, "public/scene.js is stale: run `npm run generate:scene`").toBe(true);
  }, 30_000);
});
