/**
 * Cells in open space for a spec to raise bases on: far from every generated galaxy, inside
 * the 40'000 cells per axis `raise_base` accepts, and in a row `y` of the spec's own.
 *
 * Offset per run because the suite shares one world and never resets it: a fixed cell would
 * make a retry collide with the base its own first attempt left behind, and the failure
 * would read as "already on that cell" rather than whatever actually went wrong.
 */
export function openSpaceCells(y: number, spacing = 5): (n: number) => { x: number; y: number } {
  // Positive, because the SQL endpoint refuses a negative literal.
  const start = 2_000 + Math.floor(Math.random() * 1800) * 20;
  return (n) => ({ x: start + n * spacing, y });
}
