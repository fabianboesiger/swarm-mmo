import { expect, type Browser } from "@playwright/test";
import { enterGame } from "./test-utils";
import { col, identityOf, querySqlAsOwner } from "./db";

/**
 * Two fresh guests in their own browser contexts, the second invited by the first, so an
 * unpaid `referral2` row links them. Returns both identities and pages.
 */
export async function inviteAGuest(browser: Browser) {
  const referrerPage = await (await browser.newContext()).newPage();
  const inviteePage = await (await browser.newContext()).newPage();

  await enterGame(referrerPage, { freshIdentity: true });
  const referrer = await identityOf(referrerPage);

  // The referrer's own invite code, created when the Cosmetics panel opens.
  await referrerPage.getByTestId("btn-skins").click();
  const codeRows = () => querySqlAsOwner(`SELECT code FROM referral_code2 WHERE identity = x'${referrer}'`);
  await expect.poll(async () => (await codeRows()).length, { timeout: 15_000 }).toBe(1);
  const code = String(col((await codeRows())[0], "code", 0));

  // Join carrying the code, which is what writes the unpaid referral row. The code is
  // seeded into localStorage rather than passed as `?ref=`, because `enterGame` navigates
  // to "/" itself and would drop the query string; z-referral.spec.ts does the same.
  await inviteePage.addInitScript((c) => {
    localStorage.setItem("swarm_referral_code", c as string);
  }, code);
  await enterGame(inviteePage, { freshIdentity: true });
  const invitee = await identityOf(inviteePage);
  expect(invitee).not.toBe(referrer);

  return { referrer, referrerPage, invitee, inviteePage };
}
