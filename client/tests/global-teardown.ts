import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { OWN_PROCESS } from "./helpers/port-owner";
import { killIfStillOurs } from "./helpers/test-utils";
import { releaseRunLock } from "./helpers/run-lock";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function globalTeardown() {
  const pidsFile = resolve(__dirname, ".e2e-pids.json");

  if (fs.existsSync(pidsFile)) {
    const pids = JSON.parse(fs.readFileSync(pidsFile, "utf-8"));

    if (pids.vite) {
      console.log("[e2e] Stopping Vite (pid:", pids.vite, ")");
      killIfStillOurs(pids.vite, OWN_PROCESS.vite, "SIGTERM");
    }

    if (pids.mailCatcher) {
      console.log("[e2e] Stopping the mail catcher (pid:", pids.mailCatcher, ")");
      killIfStillOurs(pids.mailCatcher, OWN_PROCESS.mailCatcher, "SIGTERM");
    }
    if (pids.express) {
      console.log("[e2e] Stopping Express (pid:", pids.express, ")");
      killIfStillOurs(pids.express, OWN_PROCESS.express, "SIGTERM");
    }

    // Only stop SpacetimeDB if this run started it. `spacetimedbOwned: false` means
    // globalSetup reused an instance that was already running (see its reuse path) — it
    // belongs to whoever started it before this run and outlives this run, the same as any
    // other process the suite did not start.
    if (pids.spacetimedb && pids.spacetimedbOwned !== false) {
      console.log("[e2e] Stopping SpacetimeDB (pid:", pids.spacetimedb, ")");
      killIfStillOurs(pids.spacetimedb, OWN_PROCESS.spacetimedb, "SIGTERM");
    }

    fs.unlinkSync(pidsFile);
  }

  // Remove the captured service token file.
  const tokenFile = resolve(__dirname, ".e2e-service-token");
  if (fs.existsSync(tokenFile)) {
    try {
      fs.unlinkSync(tokenFile);
    } catch {
      // ignore
    }
  }

  // Last, once this run's servers are gone. A no-op for a run that was refused the lock.
  releaseRunLock();
}

export default globalTeardown;
