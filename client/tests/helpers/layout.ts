import { expect, type Page } from "./base-test";

/** Every rect the element occupies must be inside the viewport. */
export async function expectInsideViewport(
  page: Page,
  locator: ReturnType<Page["locator"]>,
  what: string,
) {
  const size = page.viewportSize()!;
  const box = (await locator.boundingBox())!;
  expect(box, `${what} has no box`).toBeTruthy();
  expect(box.x, `${what} runs off the left edge`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${what} runs off the top edge`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${what} runs off the right edge`).toBeLessThanOrEqual(size.width);
  expect(box.y + box.height, `${what} runs off the bottom edge`).toBeLessThanOrEqual(size.height);
}

export function overlaps(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/**
 * The element is a comfortable touch target: at least `min` px in both directions (44 by
 * default, the size Apple and Google both give as the least a finger hits reliably).
 */
export async function expectTapTarget(
  locator: ReturnType<Page["locator"]>,
  what: string,
  min = 44,
) {
  const box = (await locator.boundingBox())!;
  expect(box, `${what} has no box`).toBeTruthy();
  expect(box.width, `${what} is too narrow to tap`).toBeGreaterThanOrEqual(min);
  expect(box.height, `${what} is too short to tap`).toBeGreaterThanOrEqual(min);
}
