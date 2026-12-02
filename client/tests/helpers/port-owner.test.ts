import { describe, expect, it } from "vitest";
import { classifyPortHolders, OWN_PROCESS, type PortHolder } from "./port-owner";

// The real-world collision this module exists to prevent: Docker Desktop's backend and the
// e2e Express server both listening on 8081. See `port-owner.ts` for the story.
const DOCKER_BACKEND: PortHolder = {
  pid: 75521,
  command: "/Applications/Docker.app/Contents/MacOS/com.docker.backend services",
  cwd: "/",
};
const CHECKOUT = "/repo/client";
const OTHER_CHECKOUT = "/repo/.claude/worktrees/other/client";
const E2E_EXPRESS: PortHolder = { pid: 72804, command: "node dist-server/server.js", cwd: CHECKOUT };
const E2E_VITE: PortHolder = {
  pid: 12345,
  command: "node /repo/client/node_modules/.bin/vite --port 5174 --strictPort",
  cwd: CHECKOUT,
};
const E2E_SPACETIMEDB: PortHolder = {
  pid: 72703,
  command: "/Users/x/.local/share/spacetime/bin/current/spacetimedb-standalone start",
  cwd: CHECKOUT,
};

const SELF = { pid: 999, ppid: 998 };

describe("classifyPortHolders", () => {
  it("kills a holder matching the expected command and leaves a foreign one alone", () => {
    const verdict = classifyPortHolders([E2E_EXPRESS, DOCKER_BACKEND], OWN_PROCESS.express, SELF);
    expect(verdict.kill).toEqual([E2E_EXPRESS.pid]);
    expect(verdict.foreign).toEqual([DOCKER_BACKEND]);
  });

  it("never kills a port whose only holder is foreign", () => {
    const verdict = classifyPortHolders([DOCKER_BACKEND], OWN_PROCESS.express, SELF);
    expect(verdict.kill).toEqual([]);
    expect(verdict.foreign).toEqual([DOCKER_BACKEND]);
  });

  it("matches the vite and spacetimedb patterns against their own processes", () => {
    expect(classifyPortHolders([E2E_VITE], OWN_PROCESS.vite, SELF)).toEqual({
      kill: [E2E_VITE.pid],
      foreign: [],
    });
    expect(classifyPortHolders([E2E_SPACETIMEDB], OWN_PROCESS.spacetimedb, SELF)).toEqual({
      kill: [E2E_SPACETIMEDB.pid],
      foreign: [],
    });
  });

  it("excludes the caller's own pid and parent pid instead of classifying them", () => {
    const self: PortHolder = { pid: SELF.pid, command: "node playwright-worker", cwd: CHECKOUT };
    const parent: PortHolder = { pid: SELF.ppid, command: "node playwright", cwd: CHECKOUT };
    const verdict = classifyPortHolders([self, parent], OWN_PROCESS.express, SELF);
    expect(verdict.kill).toEqual([]);
    expect(verdict.foreign).toEqual([]);
  });

  it("returns an empty verdict for an empty holder list", () => {
    expect(classifyPortHolders([], OWN_PROCESS.express, SELF)).toEqual({ kill: [], foreign: [] });
  });

  // Two worktrees of the repo run identical command lines, so only the cwd tells a leftover
  // of this checkout from another checkout's live run.
  describe("with a checkout", () => {
    it("kills a matching holder running in this checkout", () => {
      expect(classifyPortHolders([E2E_EXPRESS], OWN_PROCESS.express, SELF, CHECKOUT)).toEqual({
        kill: [E2E_EXPRESS.pid],
        foreign: [],
      });
    });

    it("refuses a matching holder running in another checkout", () => {
      const otherRun: PortHolder = { ...E2E_EXPRESS, pid: 4242, cwd: OTHER_CHECKOUT };
      expect(classifyPortHolders([otherRun], OWN_PROCESS.express, SELF, CHECKOUT)).toEqual({
        kill: [],
        foreign: [otherRun],
      });
    });

    it("does not treat a checkout nested inside this one as this one", () => {
      // Worktrees live under the main checkout, so a prefix match would claim them.
      const nested: PortHolder = { ...E2E_VITE, cwd: `${CHECKOUT}/.claude/worktrees/x/client` };
      expect(classifyPortHolders([nested], OWN_PROCESS.vite, SELF, CHECKOUT).kill).toEqual([]);
    });

    it("refuses a matching holder whose cwd could not be read", () => {
      const unknown: PortHolder = { ...E2E_VITE, cwd: null };
      expect(classifyPortHolders([unknown], OWN_PROCESS.vite, SELF, CHECKOUT)).toEqual({
        kill: [],
        foreign: [unknown],
      });
    });
  });
});
