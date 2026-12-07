import { defineConfig, devices } from "@playwright/test";

// Transport tests use an isolated upstream stand-in, without publishing a game database.
export default defineConfig({
  testDir: "./tests/server",
  testMatch: "wire-deflate.browser.spec.ts",
  workers: 1,
  reporter: "list",
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
