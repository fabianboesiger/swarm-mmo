import fs from "fs";
import os from "os";
import { resolve } from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  acquireRunLock,
  decideRunLock,
  parseRunLock,
  releaseRunLock,
  runLockRefusal,
  type RunLock,
} from "./run-lock";

const SELF_PID = 1000;
const OTHER: RunLock = {
  pid: 2000,
  checkout: "/repo/.claude/worktrees/other/client",
  startedAt: "2026-12-02T10:00:00.000Z",
};
const alive = () => true;
const dead = () => false;

describe("decideRunLock", () => {
  it("takes a free lock", () => {
    expect(decideRunLock(null, SELF_PID, alive)).toEqual({ action: "take" });
  });

  it("refuses while another live run holds it", () => {
    expect(decideRunLock(OTHER, SELF_PID, alive)).toEqual({ action: "refuse", holder: OTHER });
  });

  it("refuses a live run from the same checkout too, since it shares the same ports", () => {
    const sameCheckout = { ...OTHER, checkout: "/repo/client" };
    expect(decideRunLock(sameCheckout, SELF_PID, alive).action).toBe("refuse");
  });

  it("takes over a lock whose holder is no longer running", () => {
    expect(decideRunLock(OTHER, SELF_PID, dead)).toEqual({ action: "takeOverStale", stale: OTHER });
  });

  it("treats a lock holding its own pid as already held", () => {
    expect(decideRunLock({ ...OTHER, pid: SELF_PID }, SELF_PID, alive)).toEqual({ action: "take" });
  });
});

describe("parseRunLock", () => {
  it("round-trips a lock", () => {
    expect(parseRunLock(JSON.stringify(OTHER))).toEqual(OTHER);
  });

  it.each(["", "{", "null", "[]", '{"pid":0,"checkout":"/x","startedAt":"t"}', '{"pid":1,"checkout":2,"startedAt":"t"}'])(
    "rejects %j",
    (text) => {
      expect(parseRunLock(text)).toBeNull();
    },
  );
});

describe("runLockRefusal", () => {
  it("names the checkout and pid holding the lock", () => {
    const message = runLockRefusal(OTHER, "/tmp/x.lock");
    expect(message).toContain(OTHER.checkout);
    expect(message).toContain(String(OTHER.pid));
    expect(message).toContain("/tmp/x.lock");
  });
});

// The file handling around the decision, against a real temp file and real pids.
describe("acquireRunLock / releaseRunLock", () => {
  let dir: string;
  let lockFile: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(resolve(os.tmpdir(), "run-lock-test-"));
    lockFile = resolve(dir, "e2e.lock");
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const read = () => JSON.parse(fs.readFileSync(lockFile, "utf-8")) as RunLock;

  it("writes this process's lock and removes it on release", () => {
    acquireRunLock("/repo/client", lockFile);
    expect(read()).toMatchObject({ pid: process.pid, checkout: "/repo/client" });
    releaseRunLock(lockFile);
    expect(fs.existsSync(lockFile)).toBe(false);
  });

  it("refuses when a live process holds it, and leaves that lock in place", () => {
    // The parent is alive for as long as this test runs, and is not this process.
    const holder = { ...OTHER, pid: process.ppid };
    fs.writeFileSync(lockFile, JSON.stringify(holder));
    expect(() => acquireRunLock("/repo/client", lockFile)).toThrow(OTHER.checkout);
    releaseRunLock(lockFile);
    expect(read()).toEqual(holder);
  });

  it("takes over a lock left by a dead process", () => {
    // Pids are capped well below this on macOS and Linux, so it cannot be a running process.
    fs.writeFileSync(lockFile, JSON.stringify({ ...OTHER, pid: 99_999_999 }));
    acquireRunLock("/repo/client", lockFile);
    expect(read().pid).toBe(process.pid);
  });

  it("fails rather than guess on a malformed lock file", () => {
    fs.writeFileSync(lockFile, "garbage");
    expect(() => acquireRunLock("/repo/client", lockFile)).toThrow(/malformed/);
    expect(fs.readFileSync(lockFile, "utf-8")).toBe("garbage");
  });

  it("leaves no temp file behind", () => {
    acquireRunLock("/repo/client", lockFile);
    expect(fs.readdirSync(dir)).toEqual(["e2e.lock"]);
  });
});
