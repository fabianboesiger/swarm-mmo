import { defineConfig, devices } from "@playwright/test";

const TEST_VITE_PORT = 5174;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 1,
  workers: 1,
  reporter: "html",
  timeout: 60000,
  use: {
    baseURL: `http://localhost:${TEST_VITE_PORT}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    actionTimeout: 15000,
  },
  // The three projects do not overlap: `mobile-*.spec.ts` and `ios-*.spec.ts` each need a
  // touchscreen and a narrow viewport, and everything else assumes a mouse and room for
  // the whole top bar. Running a set under the wrong project's device would only assert
  // the wrong layout.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      // `repro/` holds standalone reproductions of specific bugs, run by path while one is
      // being chased. They are not part of the suite: a reproduction is written to fail
      // until its bug is fixed, and one of them failing to even import took the whole run
      // down at collection time. Neither touch project needs an equivalent, since their
      // `testMatch` already admits only their own prefix.
      // `helpers/` holds the suite's own support code, including vitest unit tests for it
      // (`vite.config.ts` runs `tests/helpers/**/*.test.ts`). Playwright's default
      // `testMatch` admits `*.test.ts` as well as `*.spec.ts`, so without this it collects
      // those files, fails on vitest's `describe` and takes the whole run down before a
      // single spec executes — the same collection-time failure `repro/**` is excluded for.
      // `server/**` holds node-level vitest tests that drive the Express process directly
      // (`vite.config.ts` runs `tests/server/**/*.test.ts`), and is excluded for exactly the
      // reason `helpers/**` is: Playwright would collect them and fail on `describe`.
      testIgnore: [/(?:mobile|ios|landscape)-.*\.spec\.ts/, "repro/**", "helpers/**", "server/**", "perf/**"],
    },
    {
      // A phone with `hasTouch`, so `page.touchscreen` fires real touch events. Without a
      // project like this the touch path had no coverage at all: Desktop Chrome never
      // dispatches a `touchstart`, so every gesture in GameCanvas went untested.
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testMatch: /mobile-.*\.spec\.ts/,
    },
    {
      // WebKit, the only place `navigator.standalone`, the `100dvh`/URL-bar gap, and the
      // iOS manual-install popover are exercised for real rather than through the
      // `IPHONE_UA` override some Chromium specs use. Also runs `mobile-*.spec.ts`
      // (see the `Touch`/`TouchEvent`-constructor skip inside that file) since most of it
      // is the same phone-layout coverage WebKit needs too, not a second copy of it.
      name: "ios",
      use: { ...devices["iPhone 14"] },
      testMatch: /(?:ios|mobile)-.*\.spec\.ts/,
    },
    {
      // A phone on its side: wider than the phone breakpoint and only about 340px tall,
      // which is where the desktop chrome stacked down the right edge ran under the top bar.
      name: "landscape",
      use: { ...devices["Pixel 7 landscape"] },
      testMatch: /landscape-.*\.spec\.ts/,
    },
    // Frame-time measurement, run by name only (`--project=perf-chromium`). Each project
    // admits only `perf/`, and no other project admits it, so the suite never pays for it.
    {
      name: "perf-chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /perf\/.*\.spec\.ts/,
      retries: 0,
    },
    {
      name: "perf-firefox",
      use: { ...devices["Desktop Firefox"] },
      testMatch: /perf\/.*\.spec\.ts/,
      retries: 0,
    },
  ],
  globalSetup: "./tests/global-setup.ts",
  globalTeardown: "./tests/global-teardown.ts",
});
