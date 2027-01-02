import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "net";
import { mountSsrRoutes } from "./mount.js";
import { resetLeaderboardCache, type SqlQuery } from "./leaderboard.js";

const table = (columns: string[], rows: unknown[][]) =>
  [{ schema: { elements: columns.map((name) => ({ name: { some: name } })) }, rows }];

/** A database whose only player is `username`. */
const databaseOf = (username: string): SqlQuery => async (sql) =>
  sql.includes("FROM player WHERE") ? table(["identity", "username", "total_energy"], [[["0xaa"], username, 5]]) : table([], []);

const sql = vi.fn<SqlQuery>();
const app = express();
app.use((_req, res, next) => {
  res.locals.cspNonce = "n0nce";
  next();
});
mountSsrRoutes(app, (q) => sql(q));
const server = app.listen(0);
const get = (path: string, init: RequestInit = {}) =>
  fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { redirect: "manual", ...init });

afterAll(() => { server.close(); });
beforeEach(() => {
  resetLeaderboardCache();
  sql.mockReset();
});

describe("/leaderboard", () => {
  it("reads the standings once for every locale", async () => {
    sql.mockImplementation(databaseOf("alice"));
    for (const path of ["/leaderboard", "/de/leaderboard", "/leaderboard"]) {
      expect(await (await get(path)).text()).toContain("alice");
    }
    expect(sql).toHaveBeenCalledTimes(4);
  });

  it("gives its inline scripts the nonce, or the language menu is refused by the CSP", async () => {
    sql.mockImplementation(databaseOf("alice"));
    const inline = [...(await (await get("/leaderboard")).text()).matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)];
    expect(inline.length).toBeGreaterThan(0);
    for (const [, attrs] of inline) expect(attrs).toContain('nonce="n0nce"');
  });

  it("shows the new database's rows after a reset, not the rendered page of the old one", async () => {
    sql.mockImplementation(databaseOf("alice"));
    await get("/leaderboard");
    sql.mockImplementation(databaseOf("bob"));
    resetLeaderboardCache();
    const html = await (await get("/leaderboard")).text();
    expect(html).toContain("bob");
    expect(html).not.toContain("alice");
  });

  it("does not keep the answer of a read the reset overtook", async () => {
    let answer = () => {};
    const gate = new Promise<void>((r) => { answer = r; });
    sql.mockImplementation(async (q) => { await gate; return databaseOf("alice")(q); });
    const slow = get("/leaderboard");
    await vi.waitFor(() => expect(sql).toHaveBeenCalled());
    resetLeaderboardCache();
    sql.mockImplementation(databaseOf("bob"));
    answer();
    await slow;
    expect(await (await get("/leaderboard")).text()).toContain("bob");
  });

  it("answers a failed read with a short-lived page, and does not retry at once", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    sql.mockRejectedValue(new Error("down"));
    const res = await get("/leaderboard");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=30");
    await get("/de/leaderboard");
    expect(sql).toHaveBeenCalledTimes(4);
    log.mockRestore();
  });
});

describe("the /en redirect", () => {
  it.each([
    ["/en", "/"],
    ["/en/wiki", "/wiki"],
    ["/en/?ref=K7QMX2", "/?ref=K7QMX2"],
    // Neither may leave the site: a browser reads "//host" as another origin.
    ["/en//evil.example", "/evil.example"],
    ["/en///evil.example/x", "/evil.example/x"],
  ])("%s goes to %s", async (path, location) => {
    const res = await get(path);
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe(location);
  });
});

describe("an invite link", () => {
  it("keeps the code on every Play link and in the language menu", async () => {
    const html = await (await get("/?ref=K7QMX2")).text();
    const play = [...html.matchAll(/<a[^>]*data-placement="([^"]+)"/g)].map(([tag, placement]) => ({ tag, placement }));
    expect(play.map((p) => p.placement)).toEqual(expect.arrayContaining(["nav", "hero", "closer", "footer"]));
    for (const { tag, placement } of play) expect(tag, placement).toContain("ref=K7QMX2");
    expect(html).toContain('data-href="/de/?ref=K7QMX2"');
  });
});
