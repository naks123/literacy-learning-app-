import { ALL_FIXED_LINES, PRAISE, RETRY, fresh } from "../src/content/lines";

describe("Pip's lines", () => {
  it("never use words that sound like failure, and no em-dashes", () => {
    for (const l of ALL_FIXED_LINES) {
      expect(l).not.toMatch(/\b(wrong|no|bad|fail|failed|incorrect)\b/i);
      expect(l).not.toMatch(/—/);
    }
  });
  it("have enough variety", () => {
    expect(PRAISE.length).toBeGreaterThanOrEqual(12);
    expect(RETRY.length).toBeGreaterThanOrEqual(6);
  });
  it("fresh() doesn't repeat any of the last 3 picks", () => {
    const picks = Array.from({ length: 60 }, () => fresh(PRAISE));
    for (let i = 3; i < picks.length; i++) expect(picks.slice(i - 3, i)).not.toContain(picks[i]);
  });
});
