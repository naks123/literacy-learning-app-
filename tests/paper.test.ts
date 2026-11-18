import { cutBlob, cutRect, cutRectGeometry, tiltFor } from "../src/art/paper";

describe("cut-paper geometry", () => {
  it("is deterministic per seed and differs between seeds", () => {
    expect(cutRect(300, 200, "a")).toBe(cutRect(300, 200, "a"));
    expect(cutBlob(60, 60, 40, 40, "x")).toBe(cutBlob(60, 60, 40, 40, "x"));
    expect(cutRect(300, 200, "a")).not.toBe(cutRect(300, 200, "b"));
  });

  it.each([[156, 156], [300, 200], [520, 120], [90, 90]])("a %ix%i sheet stays within 2%% of its box", (w, h) => {
    for (const seed of ["s1", "s2", "card-7", "tile-q"]) {
      const g = cutRectGeometry(w, h, seed);
      for (const [x, y] of g.points) {
        expect(x).toBeGreaterThanOrEqual(-0.02 * w);
        expect(x).toBeLessThanOrEqual(1.02 * w);
        expect(y).toBeGreaterThanOrEqual(-0.02 * h);
        expect(y).toBeLessThanOrEqual(1.02 * h);
      }
      for (const [x, y] of g.corners) {
        expect(Math.min(x, w - x)).toBeLessThanOrEqual(0.02 * w);
        expect(Math.min(y, h - y)).toBeLessThanOrEqual(0.02 * h);
      }
    }
  });

  it("corner radii are hand-cut, 6 to 14", () => {
    for (const seed of ["a", "b", "c", "d", "e"]) {
      for (const r of cutRectGeometry(300, 200, seed).radii) {
        expect(r).toBeGreaterThanOrEqual(6);
        expect(r).toBeLessThanOrEqual(14);
      }
    }
  });

  it("tilts are small and never zero", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const t = Math.abs(tiltFor(seed));
      expect(t).toBeGreaterThanOrEqual(1.5);
      expect(t).toBeLessThanOrEqual(3);
    }
  });
});
