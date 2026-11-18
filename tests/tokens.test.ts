import { contrast, ink, paper, role, tone, toneFill, TONE_NAMES } from "../src/theme/tokens";

// WCAG AA: 4.5 for body text, 3 for large text (kid labels are all 22px+ bold) and for UI shapes.
describe("palette contrast", () => {
  it("ink reads on every paper", () => {
    for (const p of [paper.cream, paper.white, paper.kraft]) expect(contrast(ink.base, p)).toBeGreaterThanOrEqual(7);
    expect(contrast(ink.soft, paper.cream)).toBeGreaterThanOrEqual(4.5);
  });

  it("ink reads on every tone fill and on marigold", () => {
    for (const t of TONE_NAMES) expect(contrast(ink.base, toneFill[t])).toBeGreaterThanOrEqual(7);
    expect(contrast(ink.base, tone.marigold)).toBeGreaterThanOrEqual(7);
    expect(contrast(ink.base, paper.cream)).toBeGreaterThanOrEqual(12);
  });

  it("white icons read on the button tones (large text / UI shape level)", () => {
    for (const t of [tone.leaf, tone.pond, tone.tomato, tone.plum, tone.teal, tone.night]) {
      expect(contrast(paper.white, t)).toBeGreaterThanOrEqual(3);
    }
  });

  it("role strokes stand out from their fills", () => {
    for (const r of Object.values(role)) {
      expect(contrast(r.stroke, r.fill)).toBeGreaterThanOrEqual(3);
      // focus edges and strokes also sit on the kraft lesson table
      expect(contrast(r.stroke, paper.kraft)).toBeGreaterThanOrEqual(3);
    }
  });

  it("contrast() matches the WCAG reference values", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
  });
});
