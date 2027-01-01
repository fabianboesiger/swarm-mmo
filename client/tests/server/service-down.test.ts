import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { freePort, startServer, type TestServer } from "./harness";

const IDENTITY = "aa".repeat(32);
const CODE = "654321";
const WEBHOOK_SECRET = "whsec_test";

const cell = (some: string) => ({ name: { some } });
const PENDING = [{
  schema: { elements: ["identity", "email", "code", "attempts", "expires_at"].map(cell) },
  rows: [[[`0x${IDENTITY}`], "someone@example.com", CODE, 0, [Date.UTC(2100, 0) * 1000]]],
}];

/** SpacetimeDB answering over HTTP while the service account's own socket is down, which is
 *  what the first moments after a database restart look like. */
describe("with the service connection down", () => {
  let upstream: Server;
  let server: TestServer;
  let origin: string;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    const jwt = ["{}", JSON.stringify({ hex_identity: IDENTITY }), "sig"].map((p) => Buffer.from(p).toString("base64url")).join(".");
    upstream = createServer((req, res) => {
      let sql = "";
      req.on("data", (d) => { sql += d; });
      req.on("end", () => {
        const body = req.url?.endsWith("/websocket-token") ? { token: jwt } : sql.includes("pending_verification") ? PENDING : [];
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(body));
      });
    });
    upstream.on("upgrade", (_req, socket) => socket.end("HTTP/1.1 503 Service Unavailable\r\n\r\n"));
    upstream.listen(upstreamPort, "127.0.0.1");
    const port = await freePort();
    origin = `http://127.0.0.1:${port}`;
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      STRIPE_SECRET_KEY: "sk_test_unused",
      STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
      STRIPE_PRICE_ID_50: "p", STRIPE_PRICE_ID_100: "p", STRIPE_PRICE_ID_200: "p", STRIPE_PRICE_ID_500: "p",
    });
  });
  afterAll(async () => {
    server?.child.kill("SIGKILL");
    upstream.closeAllConnections();
    await new Promise<void>((done) => upstream.close(() => done()));
  });

  it.each([["the right", CODE], ["a wrong", "000000"]])("answers %s verification code alike", async (_which, code) => {
    // A guess that cannot be counted must not be told apart from the right one.
    const res = await fetch(`${origin}/api/verify-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, token: "t" }),
    });
    expect(res.status).toBe(503);
    expect((await res.json() as { code: string }).code).toBe("api.verify.unavailable");
  });

  function stripeEvent(type: string, payment_status: string): Promise<Response> {
    const payload = JSON.stringify({
      id: "evt_1", object: "event", type,
      data: { object: { id: "cs_1", object: "checkout.session", payment_status, metadata: { identity_hex: IDENTITY, credits: "100" } } },
    });
    return fetch(`${origin}/api/stripe-webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET }),
      },
      body: payload,
    });
  }

  // 503 makes Stripe deliver the event again, so it is the answer to a purchase that is owed
  // its credits; 200 tells Stripe there was nothing to do.
  it.each([
    ["checkout.session.completed", "paid", 503],
    ["checkout.session.completed", "unpaid", 200],
    ["checkout.session.async_payment_succeeded", "paid", 503],
    ["checkout.session.async_payment_failed", "unpaid", 200],
  ])("%s with payment %s is a %i", async (type, paymentStatus, status) => {
    expect((await stripeEvent(type, paymentStatus)).status).toBe(status);
  });
});
