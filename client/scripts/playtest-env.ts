/**
 * Keep a local copy of the game running for manual or agent-driven playtests.
 *
 *   npx tsx scripts/playtest-env.ts
 *
 * Starts exactly what the e2e suite starts (SpacetimeDB on 3001 with the module published,
 * Express on 8081, Vite on 5174) by calling the suite's own globalSetup, then stays up until
 * Ctrl-C, when globalTeardown stops everything. Reusing the setup rather than copying it means
 * the playtest world is the one the tests see, and it takes the same machine-wide run lock: an
 * e2e run started from any checkout while this is up refuses to start instead of killing it.
 *
 * Open http://localhost:5174/play. `ageGalaxy` and `callAsOwner` in tests/helpers/test-utils.ts
 * work against this instance for skipping ahead.
 */
import globalSetup from "../tests/global-setup";
import globalTeardown from "../tests/global-teardown";

let stopping = false;
async function stop(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[playtest] ${signal}, stopping`);
  await globalTeardown();
  process.exit(0);
}

process.on("SIGINT", () => void stop("SIGINT"));
process.on("SIGTERM", () => void stop("SIGTERM"));

await globalSetup();
console.log("[playtest] ready at http://localhost:5174/play");
// Keep the event loop alive; the child processes' pipes alone are not guaranteed to.
setInterval(() => {}, 1 << 30);
