import { execSync } from "child_process";
import fs from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

/**
 * The directory Express and Vite run in for THIS checkout (both are spawned with
 * `cwd: client`). Resolved through symlinks so it compares equal to what `lsof` reports.
 */
export const OWN_CHECKOUT = fs.realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), "../.."));

/**
 * Who is allowed to be killed for holding a test port.
 *
 * The e2e harness clears its three ports before it binds them, because a previous run that
 * was interrupted leaves its servers behind. What it must never do is clear a port by killing
 * something it did not start: `lsof` answers with EVERY listener on a port, and on a machine
 * running Docker Desktop one of them is `com.docker.backend` — the Docker Desktop backend
 * itself, listening on 127.0.0.1:<port> on behalf of any container that publishes that port.
 * SIGKILLing it takes Docker down, stopping every container on the machine and leaving the
 * desktop app in an error state. Port 8081 is the one that collides in practice, but the
 * hazard is the same on all three.
 *
 * So a port holder is only killable when its command line says it is one of ours.
 */
export const OWN_PROCESS = {
  // `spacetime start` execs the standalone binary, so a running instance shows up under its
  // real name; the CLI wrapper form is matched too for the window before the exec.
  spacetimedb: /spacetimedb-standalone|spacetime\b.*\bstart\b/,
  // The bundle global-setup builds and runs, not `server.ts` through tsx — see `restartExpress`.
  express: /dist-server\/server\.js/,
  vite: /node_modules\/\.bin\/vite/,
  // The Resend stand-in every mail goes to; see helpers/mail-catcher.mjs.
  mailCatcher: /tests\/helpers\/mail-catcher\.mjs/,
} as const;

export interface PortHolder {
  pid: number;
  command: string;
  /** The process's working directory, or null if it could not be read. */
  cwd: string | null;
}

export interface PortHolderVerdict {
  /** Ours: safe to SIGKILL. */
  kill: number[];
  /** Somebody else's: never touch, and the caller must refuse to continue. */
  foreign: PortHolder[];
}

/**
 * Split the processes listening on a port into the ones the harness started and the ones it
 * did not.
 *
 * Pure, and separate from the shell calls around it, because this split is the decision the
 * old `lsof -ti ... | xargs kill -9` got wrong and it is the part worth testing.
 *
 * `self` and `parent` are the harness's own pids. They are excluded rather than classified:
 * `.e2e-pids.json` outlives the processes it names and the OS recycles pids, and the sweep
 * runs inside a Playwright worker whose keep-alive sockets can appear on these same ports, so
 * without this guard the harness can kill itself. That surfaces as
 * `worker process exited unexpectedly (code=null, signal=SIGKILL)` with no failed assertion.
 *
 * `checkout`, when given, also requires a holder to run in this checkout's `client` directory.
 * The command line alone cannot tell checkouts apart: every git worktree of this repo runs
 * the same `node dist-server/server.js` and `node_modules/.bin/vite`, so without this a run in
 * one worktree classified another worktree's live servers as its own leftovers and killed
 * them mid-run. A holder whose cwd could not be read is not provably ours, so it is foreign.
 */
export function classifyPortHolders(
  holders: PortHolder[],
  expected: RegExp,
  self: { pid: number; ppid: number },
  checkout?: string,
): PortHolderVerdict {
  const verdict: PortHolderVerdict = { kill: [], foreign: [] };
  for (const holder of holders) {
    if (holder.pid === self.pid || holder.pid === self.ppid) continue;
    const sameCheckout = checkout === undefined || holder.cwd === checkout;
    if (expected.test(holder.command) && sameCheckout) verdict.kill.push(holder.pid);
    else verdict.foreign.push(holder);
  }
  return verdict;
}

/**
 * The pids listening on `port`.
 *
 * `-sTCP:LISTEN` is load-bearing: a bare `lsof -ti` also lists every process holding an
 * ESTABLISHED socket on the port, which includes the Playwright worker itself, since
 * `apiCall`/`querySql` use `fetch` and Node keeps those connections alive between specs.
 * Restricting the query to servers is what keeps clients out of the answer.
 *
 * `lsof` exits non-zero when nothing matches, which is the ordinary "port is free" case.
 */
export function listeningPids(port: number): number[] {
  let out: string;
  try {
    out = execSync(`lsof -ti :${port} -sTCP:LISTEN`, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "ignore"],
    });
  } catch {
    return [];
  }
  return out
    .split("\n")
    .map((line) => Number(line.trim()))
    .filter((pid) => Number.isInteger(pid) && pid > 0);
}

/** The full command line of `pid`, or null if no such process exists any more. */
export function commandOf(pid: number): string | null {
  try {
    return execSync(`ps -p ${pid} -o command=`, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

/** The working directory of `pid`, or null if it cannot be read (no such process, or not ours). */
export function cwdOf(pid: number): string | null {
  let out: string;
  try {
    out = execSync(`lsof -a -p ${pid} -d cwd -Fn`, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
  // `-Fn` prints one field per line, each prefixed by its tag; `n` is the path.
  const line = out.split("\n").find((l) => l.startsWith("n"));
  return line ? line.slice(1) : null;
}

/** The holders of `port` that still exist, with their command lines and working directories. */
export function portHolders(port: number): PortHolder[] {
  return listeningPids(port).flatMap((pid) => {
    const command = commandOf(pid);
    return command === null ? [] : [{ pid, command, cwd: cwdOf(pid) }];
  });
}

/**
 * Look at who holds `port` without touching any of them, and refuse to continue if any
 * holder is not recognizably ours.
 *
 * Throwing on a foreign holder is the only safe answer and also the most useful one. The
 * harness cannot kill it (see `OWN_PROCESS`), and it cannot ignore it either: two listeners on
 * one port is exactly the state where a request to 127.0.0.1:<port> reaches the wrong server,
 * so the run would fail later with assertions that make no sense instead of here with the pid
 * and command line of the thing in the way.
 *
 * Split from `reclaimPort` below so a caller that wants to reuse rather than kill a matching
 * holder (`globalSetup`'s SpacetimeDB port) can still get the same foreign-holder guard.
 */
export function checkPortHolders(
  port: number,
  expected: RegExp,
  label: string,
  checkout?: string,
): PortHolderVerdict {
  const verdict = classifyPortHolders(
    portHolders(port),
    expected,
    { pid: process.pid, ppid: process.ppid },
    checkout,
  );

  if (verdict.foreign.length > 0) {
    const held = verdict.foreign
      .map((h) => `  pid ${h.pid} (cwd ${h.cwd ?? "unknown"}): ${h.command}`)
      .join("\n");
    throw new Error(
      `Port ${port} (${label}) is held by a process this checkout's e2e suite did not start:\n${held}\n` +
      "The suite will not kill it. If it belongs to another checkout's e2e run, wait for that " +
      "run to finish; otherwise stop that process, or free the port, and run again.",
    );
  }

  return verdict;
}

/**
 * Free `port` of leftovers from a previous run in this checkout, and refuse to run at all if
 * something else holds it (see `checkPortHolders`), including the same server started by
 * another checkout.
 */
export function reclaimPort(port: number, expected: RegExp, label: string): void {
  const verdict = checkPortHolders(port, expected, label, OWN_CHECKOUT);

  for (const pid of verdict.kill) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // Raced with its own exit.
    }
  }
}
