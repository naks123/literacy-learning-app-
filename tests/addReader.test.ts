jest.mock("../src/lib/audio/audio", () => require("./helpers/audioMock").audioMock);
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import {
  ADJECTIVES, ANIMALS, freshNicknames, nextFreeCode, nicknameParts, normalizeStudentId, pictureKeyOf, studentDigits, studentIdTaken, tintFor,
} from "../app/add-reader";

describe("student number", () => {
  it("keeps digits only, up to 6", () => {
    expect(studentDigits("JD")).toBe("");
    expect(studentDigits("12ab34")).toBe("1234");
    expect(studentDigits("1234567890")).toBe("123456");
    expect(studentDigits(" 0-07 ")).toBe("007");
  });
  it("a blank ID gets the next free number", () => {
    expect(nextFreeCode([])).toBe("1");
    expect(nextFreeCode(["1", "S002", "3"])).toBe("2");
    expect(nextFreeCode(["001", "002"])).toBe("3"); // older padded codes count as used
    expect(nextFreeCode(["1", "2"])).toMatch(/^[0-9]+$/);
  });

  it('normalizes so "1", "01" and "001" are the same student', () => {
    expect(normalizeStudentId("001")).toBe("1");
    expect(normalizeStudentId("01")).toBe("1");
    expect(normalizeStudentId("1")).toBe("1");
    expect(normalizeStudentId("0")).toBe("0");
    expect(normalizeStudentId("000")).toBe("0");
    expect(normalizeStudentId("100")).toBe("100");
    expect(normalizeStudentId(" 042 ")).toBe("42");
    expect(normalizeStudentId("s001")).toBe("S001"); // legacy letter codes stay as they are
  });

  it('"1" is taken when another reader has "001", and the other way round', () => {
    expect(studentIdTaken("1", ["001"])).toBe(true);
    expect(studentIdTaken("001", ["1"])).toBe(true);
    expect(studentIdTaken("01", ["7", "1"])).toBe(true);
    expect(studentIdTaken("10", ["1", "100"])).toBe(false);
    expect(studentIdTaken("", ["1"])).toBe(false);
    expect(studentIdTaken("1", ["S001"])).toBe(false);
  });
});

describe("nickname choices", () => {
  it("picture key is adjective and animal", () => expect(pictureKeyOf("Sunny Otter 27")).toBe("sunny|otter"));

  it("offers 4 names whose pictures are all different", () => {
    const names = freshNicknames(12345, []);
    expect(names).toHaveLength(4);
    expect(new Set(names.map(pictureKeyOf)).size).toBe(4);
  });

  it("never offers a picture already used on this device", () => {
    for (let seed = 1; seed < 200; seed++) {
      const used = freshNicknames(seed * 31, []);
      const fresh = freshNicknames(seed, used);
      const usedKeys = new Set(used.map(pictureKeyOf));
      for (const n of fresh) expect(usedKeys.has(pictureKeyOf(n))).toBe(false);
    }
  });

  it("every batch of 4 has 4 different animals", () => {
    for (let seed = 1; seed < 300; seed++) {
      const names = freshNicknames(seed, []);
      expect(names).toHaveLength(4);
      expect(new Set(names.map((n) => nicknameParts(n).animal)).size).toBe(4);
    }
  });

  it("offers animals nobody on the device has before reusing one", () => {
    const used = ["Sunny Otter 12", "Brave Panda 40", "Cozy Fox 77"];
    for (let seed = 1; seed < 100; seed++) {
      for (const n of freshNicknames(seed, used)) expect(["otter", "panda", "fox"]).not.toContain(nicknameParts(n).animal);
    }
    // With 10 animals taken only 2 fresh ones remain; the batch tops up with taken animals in new tints.
    const ten = ANIMALS.slice(0, 10).map((a, i) => `${ADJECTIVES[i]} ${a} 1${i}`);
    const batch = freshNicknames(5, ten);
    expect(batch).toHaveLength(4);
    expect(new Set(batch.map((n) => nicknameParts(n).animal)).size).toBe(4);
    const fresh = batch.filter((n) => !ten.some((t) => nicknameParts(t).animal === nicknameParts(n).animal));
    expect(fresh).toHaveLength(2);
    for (const n of batch) expect(ten.map(pictureKeyOf)).not.toContain(pictureKeyOf(n));
  });

  it("each adjective has its own tint", () => {
    const tints = ADJECTIVES.map((a) => tintFor(a));
    expect(new Set(tints).size).toBe(ADJECTIVES.length);
    expect(tintFor("SUNNY")).toBe(tintFor("sunny"));
  });
});
