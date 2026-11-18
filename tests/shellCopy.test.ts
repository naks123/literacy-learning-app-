import { ALL_SHELL_STRINGS, BUTTON_SAY, FRIEND_HELLO, FRIEND_LINES, FRIEND_NAMES, SHELL } from "../src/lib/copy/shell";

const BANNED = /\b(wrong|no|bad|fail|failed|incorrect|xp|level)\b/i;

describe("shell copy", () => {
  it("collects every string", () => {
    const all = [...Object.values(SHELL), ...Object.values(BUTTON_SAY), ...Object.values(FRIEND_LINES), ...Object.values(FRIEND_HELLO), ...Object.values(FRIEND_NAMES)];
    for (const s of all) expect(ALL_SHELL_STRINGS).toContain(s);
  });

  it.each(ALL_SHELL_STRINGS.map((s) => [s]))("%s follows the copy rules", (s) => {
    expect(s).not.toMatch(/[–—]/);
    expect(s).not.toMatch(BANNED);
    expect(s).not.toMatch(/\d/);
    expect(s.length).toBeLessThan(90);
  });

  it("has a line, hello and name for each of the nine friends", () => {
    for (let lv = 1; lv <= 9; lv++) {
      expect(FRIEND_LINES[lv]).toBeTruthy();
      expect(FRIEND_HELLO[lv]).toBeTruthy();
      expect(FRIEND_NAMES[lv]).toBeTruthy();
    }
  });
});
