import { PIP_LINES, pipLine, type LineKind } from "../src/lib/copy/pip";

const KINDS = Object.keys(PIP_LINES) as LineKind[];
const BANNED = /\b(wrong|no|bad|fail|incorrect)\b/i;

describe("Pip copy", () => {
  it.each(KINDS)("%s lines follow the copy rules", (kind) => {
    const pool = PIP_LINES[kind];
    expect(pool.length).toBeGreaterThan(0);
    expect(new Set(pool).size).toBe(pool.length);
    for (const line of pool) {
      expect(line).not.toMatch(/[–—]/);
      expect(line).not.toMatch(BANNED);
      expect(line).not.toMatch(/\d/);
      expect(line.length).toBeLessThan(90);
      for (const [, v] of line.matchAll(/\{(\w+)\}/g)) expect(["letter", "word"]).toContain(v);
    }
  });

  it("traceStart lines are instructive", () => {
    for (const l of PIP_LINES.traceStart) expect(l).toMatch(/green dot.*follow the arrow/i);
  });

  it.each(KINDS)("pipLine(%s) never repeats back to back and fills vars", (kind) => {
    let prev = "";
    for (let i = 0; i < 200; i++) {
      const l = pipLine(kind, { letter: "m", word: "cat" });
      expect(l).not.toMatch(/[{}]/);
      if (PIP_LINES[kind].length > 1) expect(l).not.toBe(prev);
      prev = l;
    }
  });
});
