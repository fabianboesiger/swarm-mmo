import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freePort, startServer, type TestServer } from "./harness";

/** What the server answers a request it cannot use. Nothing listens behind it: none of
 *  these gets as far as the database. */
describe("requests the server cannot use", () => {
  let server: TestServer;
  let origin: string;

  beforeAll(async () => {
    const port = await freePort();
    const deadPort = await freePort();
    origin = `http://127.0.0.1:${port}`;
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${deadPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${deadPort}`,
    });
  });
  afterAll(() => { server?.child.kill("SIGKILL"); });

  it.each(["/api/verify-code", "/api/send-verification-email", "/api/invite-code"])("%s without a body is a 400", async (path) => {
    const res = await fetch(origin + path, { method: "POST" });
    expect(res.status).toBe(400);
    expect(await res.json()).toHaveProperty("error");
  });

  it("answers a body that is not JSON in JSON, without a stack trace", async () => {
    const res = await fetch(`${origin}/api/verify-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad",
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Bad request" });
  });

  it("answers a malformed address without a stack trace", async () => {
    const res = await fetch(`${origin}/wiki/%E0%A4%A`);
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("Bad request");
  });
});
