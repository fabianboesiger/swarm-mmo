import { test, expect } from "./helpers/base-test";

// Served by Express, not Vite - same reasoning as seo-pages.spec.ts.
const EXPRESS = "http://127.0.0.1:8081";

test.describe("Deploy healthcheck", () => {
  test("answers 200 on any host, without a redirect", async ({ request }) => {
    // Railway probes with its own Host header; the apex-domain redirect must not catch it.
    for (const host of ["healthcheck.railway.app", "swarm-mmo.com"]) {
      const res = await request.get(`${EXPRESS}/health`, {
        headers: { host },
        maxRedirects: 0,
      });
      expect(res.status(), host).toBe(200);
      expect(await res.text()).toBe("ok");
    }
  });
});
