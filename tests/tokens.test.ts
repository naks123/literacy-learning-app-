import { candy, contrast, paper, role, tierInk } from "../src/theme/tokens";

// Text on kid controls is always ink. Large kid text (24px+) needs 3:1; we hold everything to 4.5:1.
describe("color contrast (WCAG AA)", () => {
  const fills = { ...candy, card: paper.card, bg: paper.bg, cream: paper.cream, teal: paper.teal, plum: paper.plum, blush: paper.blush };
  for (const [name, fill] of Object.entries(fills)) {
    it(`ink text on ${name}`, () => expect(contrast(paper.ink, fill)).toBeGreaterThanOrEqual(4.5));
  }
  it("soft ink on page and card", () => {
    expect(contrast(paper.inkSoft, paper.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(paper.inkSoft, paper.card)).toBeGreaterThanOrEqual(4.5);
  });
  for (const [name, r] of Object.entries(role)) {
    it(`${name} stroke text on its tint`, () => expect(contrast(r.stroke, r.fill)).toBeGreaterThanOrEqual(4.5));
  }
  it("ink on every animal color", () => tierInk.forEach((c) => expect(contrast(paper.ink, c)).toBeGreaterThanOrEqual(4.5)));
});
