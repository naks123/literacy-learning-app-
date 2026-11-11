import { advance, completeIndex, smoothPath, STROKES, toleranceFor, type Pt } from "../src/lib/curriculum/strokes";

const tol = toleranceFor(6);

describe("tracing geometry", () => {
  it("every letter a to z completes when fed its own points", () => {
    for (const ch of "abcdefghijklmnopqrstuvwxyz") {
      for (const pts of STROKES[ch]) {
        let p = 0;
        let done = false;
        for (const u of pts) { const r = advance(pts, p, u, tol); p = r.progress; done = done || r.done; }
        expect([ch, done]).toEqual([ch, true]);
      }
    }
  });

  it("a touch far from the path makes no progress", () => {
    const pts = STROKES.l[0];
    const r = advance(pts, 0, [95, 95], tol);
    expect(r).toEqual({ progress: 0, onPath: false, done: false });
  });

  it("a touch at the start of a full circle does not complete it", () => {
    for (const ch of ["a", "b", "d", "g", "o", "p", "q"]) {
      const pts = STROKES[ch].find((s) => s.length > 30 && Math.hypot(s[0][0] - s[s.length - 1][0], s[0][1] - s[s.length - 1][1]) < 1);
      expect(pts).toBeDefined();
      const r = advance(pts as Pt[], 0, pts![0], tol);
      expect(r.done).toBe(false);
      expect(r.progress).toBeLessThan(completeIndex(pts as Pt[]));
    }
  });

  it("a stroke has to begin near its start: a tap at the far end does nothing", () => {
    for (const [ch, k] of [["t", 1], ["f", 1], ["r", 1], ["a", 1]] as const) {
      const pts = STROKES[ch][k];
      const r = advance(pts, 0, pts[pts.length - 1], 1);
      expect([ch, r.done, r.progress]).toEqual([ch, false, 0]);
    }
  });

  it("dots finish on a single touch", () => {
    expect(advance(STROKES.i[1], 0, STROKES.i[1][1], tol).done).toBe(true);
  });

  it("progress never goes backwards", () => {
    const pts = STROKES.l[0];
    expect(advance(pts, 10, pts[8], tol).progress).toBe(10);
  });

  it("smoothPath uses quadratic curves", () => {
    expect(smoothPath(STROKES.o[0])).toMatch(/^M[\d.-]+,[\d.-]+ Q/);
    expect(smoothPath([[1, 2]])).toBe("M1.0,2.0");
  });
});
