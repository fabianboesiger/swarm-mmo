import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, openPanel } from "./helpers/test-utils";

/**
 * The tech tree's pan and zoom on a phone: the zoom buttons, a one-finger drag that pans and
 * never selects the node it started on, a two-finger pinch that zooms about the fingers, and
 * the detail rail as a sheet under the tree. Runs under the `mobile` and `ios` projects.
 */

const tree = (page: Page) => page.getByTestId("tech-tree-canvas");

/** The tree's transform as the view writes it: scale, and the translation in px. */
async function viewOf(page: Page): Promise<{ s: number; tx: number; ty: number }> {
  return tree(page).evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { s: m.a, tx: m.e, ty: m.f };
  });
}

/** Dispatch a pointer gesture on the tree viewport: each step moves every finger at once. */
async function gesture(page: Page, fingers: { x: number; y: number }[][]): Promise<void> {
  await page.getByTestId("tech-tree").evaluate((vp, steps) => {
    const r = vp.getBoundingClientRect();
    const fire = (target: EventTarget, type: string, id: number, p: { x: number; y: number }) =>
      target.dispatchEvent(new PointerEvent(type, {
        pointerId: id, pointerType: "touch", isPrimary: id === 1, bubbles: true,
        clientX: r.left + p.x, clientY: r.top + p.y,
      }));
    steps[0].forEach((p, i) => fire(vp, "pointerdown", i + 1, p));
    for (const step of steps.slice(1)) step.forEach((p, i) => fire(window, "pointermove", i + 1, p));
    steps[steps.length - 1].forEach((p, i) => fire(window, "pointerup", i + 1, p));
  }, fingers);
}

test("the tech tree pans, pinches and zooms on a phone", async ({ page }) => {
  await enterGame(page, { freshIdentity: true });
  await openPanel(page, "tech");
  const panel = page.getByTestId("tech-panel");
  await expect(panel.getByTestId("tech-node-construction")).toBeVisible();

  // Phones open at full size, with the rail as a sheet below the tree, inside the screen.
  const start = await viewOf(page);
  expect(start.s).toBeCloseTo(1, 3);
  const vp = (await page.getByTestId("tech-tree").boundingBox())!;
  const rail = (await panel.getByTestId("tech-detail").boundingBox())!;
  expect(rail.y, "the rail sits under the tree").toBeGreaterThanOrEqual(vp.y + vp.height - 1);
  expect(rail.x + rail.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);

  // The zoom buttons are full touch targets and step the scale.
  const zoomIn = panel.getByTestId("tech-zoom-in");
  const btn = (await zoomIn.boundingBox())!;
  expect(btn.height).toBeGreaterThanOrEqual(44);
  await zoomIn.tap();
  expect((await viewOf(page)).s).toBeCloseTo(1.25, 3);
  await panel.getByTestId("tech-zoom-out").tap();
  expect((await viewOf(page)).s).toBeCloseTo(1, 3);

  // One finger drags the tree.
  const before = await viewOf(page);
  await gesture(page, [[{ x: 200, y: 150 }], [{ x: 170, y: 140 }], [{ x: 120, y: 110 }]]);
  const dragged = await viewOf(page);
  expect(dragged.tx - before.tx).toBeCloseTo(-80, 0);
  expect(dragged.ty - before.ty).toBeCloseTo(-40, 0);
  expect(dragged.s).toBeCloseTo(before.s, 6);

  // Two fingers spreading apart zoom in about the point between them.
  await gesture(page, [
    [{ x: 150, y: 150 }, { x: 250, y: 150 }],
    [{ x: 130, y: 150 }, { x: 270, y: 150 }],
    [{ x: 100, y: 150 }, { x: 300, y: 150 }],
  ]);
  const pinched = await viewOf(page);
  expect(pinched.s).toBeCloseTo(dragged.s * 2 > 1.8 ? 1.8 : dragged.s * 2, 2);
  // The content point under the midpoint stayed under it.
  const contentX = (200 - dragged.tx) / dragged.s;
  expect(contentX * pinched.s + pinched.tx).toBeCloseTo(200, 0);

  // Fit shows the tree at a readable size again.
  await panel.getByTestId("tech-zoom-fit").tap();
  const fitted = await viewOf(page);
  expect(fitted.s).toBeGreaterThanOrEqual(0.6 - 1e-6);
  expect(fitted.s).toBeLessThanOrEqual(1);

  // A drag that starts on a node pans and does not select it, even though the browser
  // follows the release with a click on that node; a tap does select.
  await panel.getByTestId("tech-node-assault").press("Enter");
  await expect(panel.getByTestId("tech-detail-name")).toHaveText("Assault");
  const node = panel.getByTestId("tech-node-construction");
  await node.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const at = (dx: number) => ({ clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2 });
    const opts = { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true };
    el.dispatchEvent(new PointerEvent("pointerdown", { ...opts, ...at(0) }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...opts, ...at(30) }));
    window.dispatchEvent(new PointerEvent("pointermove", { ...opts, ...at(60) }));
    window.dispatchEvent(new PointerEvent("pointerup", { ...opts, ...at(60) }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
  });
  await expect(panel.getByTestId("tech-detail-name"), "a drag selected the node it started on").toHaveText("Assault");
  await node.tap();
  await expect(panel.getByTestId("tech-detail-name")).toHaveText("Construction");
});
