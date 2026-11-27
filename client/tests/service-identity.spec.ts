import { test, expect } from "./helpers/base-test";
import {
  callAsPlayer,
  enterGame,
  getServiceToken,
  publishDeleteData,
  resetModuleState,
} from "./helpers/test-utils";
import { col, hex, querySqlAsOwner } from "./helpers/db";

/**
 * The service identity (the one that can grant credits, reset the world, verify emails) is
 * the database's publisher, fixed by `init`. It used to be whoever called `register_service`
 * first, which left a window after every fresh publish for any client to take it.
 */

/** A SpacetimeDB token is a JWT whose `hex_identity` claim is the identity it acts as. */
function identityOfToken(jwt: string): string {
  const claims = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString("utf8") || "{}");
  return hex(claims.hex_identity);
}

test.describe("Service identity", () => {
  test("a fresh database trusts its publisher before anyone else connects", async () => {
    // Republish and read straight away, without waiting for Express to reconnect: the row
    // has to come from the publish itself, not from whichever client calls in first.
    publishDeleteData();
    const rows = await querySqlAsOwner(
      "SELECT service_identity FROM service_config WHERE key = 'service'",
    );
    expect(rows).toHaveLength(1);
    expect(hex(col(rows[0], "service_identity", 0))).toBe(identityOfToken(getServiceToken()));

    // Leave a fully regenerated world and a reconnected Express for the next spec.
    await resetModuleState();
  });

  test("a player cannot claim the service role", async ({ page }) => {
    await enterGame(page);
    expect(await callAsPlayer(page, "register_service", [])).toContain("Not authorized");
    // And the service reducers it would unlock stay closed.
    expect(
      await callAsPlayer(page, "grant_credits", ["00".repeat(32), 1_000_000, "forged"]),
    ).toContain("Not authorized");
  });
});
