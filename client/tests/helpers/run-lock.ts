import fs from "fs";
import os from "os";
import { resolve } from "path";

/**
 * One e2e run per machine.
 *
 * Every checkout of this repo (the main one and each git worktree) runs its suite on the same
 * fixed ports: SpacetimeDB 3001, Express 8081, Vite 5174, plus the shared data dir in
 * `os.tmpdir()`. Two runs at once cannot both work. Before this lock, the second run's
 * `globalSetup` reclaimed the ports and SIGKILLed the first run's Express and Vite mid-run,
 * which showed up in the first run as `[express:exit] code=null signal=SIGKILL` followed by
 * hundreds of ERR_CONNECTION_REFUSED, and then republished over its SpacetimeDB.
 *
 * So `globalSetup` takes this lock before touching any port, and the second run fails at
 * once, naming the checkout that holds it. `globalTeardown` releases it. A run that died
 * without tearing down (SIGKILL, a crash) leaves the file behind; its pid is then dead and the
 * next run takes the lock over.
 *
 * The lock lives in `os.tmpdir()` rather than in the checkout because the thing being shared
 * is the machine's ports, not anything inside one checkout.
 */
export const RUN_LOCK_FILE = resolve(os.tmpdir(), "swarm-mmo-e2e.lock");

export interface RunLock {
  /** The Playwright runner process that holds the lock (globalSetup and globalTeardown both run in it). */
  pid: number;
  /** The `client` directory of the checkout whose run holds the lock. */
  checkout: string;
  /** ISO timestamp, for the refusal message only. */
  startedAt: string;
}

export type LockDecision =
  | { action: "take" }
  | { action: "takeOverStale"; stale: RunLock }
  | { action: "refuse"; holder: RunLock };

/**
 * Whether a run may start, given what the lock file holds.
 *
 * Pure so the decision can be tested without processes or files. `existing` is null when
 * there is no lock file. A lock whose pid is our own is ours already (a re-entrant call), and
 * one whose pid is dead belongs to a run that never tore down. Anything else is a live run,
 * and that includes a live run in this same checkout: it shares the same ports, so it would
 * be broken in exactly the same way.
 */
export function decideRunLock(
  existing: RunLock | null,
  selfPid: number,
  isAlive: (pid: number) => boolean,
): LockDecision {
  if (existing === null || existing.pid === selfPid) return { action: "take" };
  if (!isAlive(existing.pid)) return { action: "takeOverStale", stale: existing };
  return { action: "refuse", holder: existing };
}

/** Parse a lock file's contents, or null when it does not hold a well-formed lock. */
export function parseRunLock(text: string): RunLock | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { pid, checkout, startedAt } = value as Record<string, unknown>;
  if (!Number.isInteger(pid) || (pid as number) <= 0) return null;
  if (typeof checkout !== "string" || typeof startedAt !== "string") return null;
  return { pid: pid as number, checkout, startedAt };
}

/** The error a refused run fails with. */
export function runLockRefusal(holder: RunLock, lockFile: string): string {
  return (
    `Another e2e run is already using the test ports (SpacetimeDB, Express, Vite).\n` +
    `  checkout: ${holder.checkout}\n` +
    `  pid:      ${holder.pid}\n` +
    `  started:  ${holder.startedAt}\n` +
    "Two runs share the same fixed ports and break each other, so this one will not start. " +
    "Wait for that run to finish and run again. If that process is not a Playwright run, " +
    `delete ${lockFile}.`
  );
}

/** `kill(pid, 0)` probes for existence without signalling. EPERM means it exists but is not ours. */
function pidIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * The lock file's contents, or null if there is no file.
 *
 * A file that exists but does not parse is a hard failure rather than a stale lock: the lock
 * is only ever written whole (see `acquireRunLock`), so a malformed one was not written by this
 * harness and deleting it would be a guess.
 */
function readRunLock(lockFile: string): RunLock | null {
  let text: string;
  try {
    text = fs.readFileSync(lockFile, "utf-8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  const lock = parseRunLock(text);
  if (lock === null) {
    throw new Error(`The e2e run lock ${lockFile} is malformed. Delete it if no e2e run is active.`);
  }
  return lock;
}

/**
 * Take the machine-wide e2e lock for `checkout`, or throw naming the run that holds it.
 *
 * The lock is written to a private temp file and then hard-linked into place: `link` fails with
 * EEXIST if the lock already exists, so creating it is atomic and a reader never sees a
 * half-written file. Taking over a stale lock unlinks it and links again. Two runs that both
 * see the same stale lock can still both get through if one unlinks the other's freshly
 * linked lock in between; that needs both to start within the same few microseconds after a
 * crashed run, and `reclaimPort`'s checkout guard still stops either from killing the other's
 * servers.
 */
export function acquireRunLock(checkout: string, lockFile: string = RUN_LOCK_FILE): void {
  const mine: RunLock = { pid: process.pid, checkout, startedAt: new Date().toISOString() };
  const tmp = `${lockFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(mine));
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        fs.linkSync(tmp, lockFile);
        return;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      }
      const decision = decideRunLock(readRunLock(lockFile), process.pid, pidIsAlive);
      if (decision.action === "refuse") throw new Error(runLockRefusal(decision.holder, lockFile));
      if (decision.action === "takeOverStale") {
        console.warn(
          `[e2e] Taking over the run lock left by pid ${decision.stale.pid} ` +
          `(${decision.stale.checkout}), which is no longer running.`,
        );
      }
      fs.rmSync(lockFile, { force: true });
    }
    throw new Error(`Could not take the e2e run lock ${lockFile}; it kept changing under this run.`);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

/**
 * Release the lock if this process holds it.
 *
 * Checked rather than unconditional: a run that was refused still reaches globalTeardown, and
 * it must not delete the lock of the run it was refused by.
 */
export function releaseRunLock(lockFile: string = RUN_LOCK_FILE): void {
  let lock: RunLock | null;
  try {
    lock = readRunLock(lockFile);
  } catch {
    return; // Malformed: not ours to remove.
  }
  if (lock?.pid === process.pid) fs.rmSync(lockFile, { force: true });
}
