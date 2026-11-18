import { morphemes, segment } from "../src/lib/curriculum/segment";

const g = (w: string) => segment(w).map((t) => t.g).join("|");

describe("segment", () => {
  it.each([
    ["ship", "sh|i|p"], ["catch", "c|a|tch"], ["cake", "c|a|k|e"], ["night", "n|igh|t"],
    ["boat", "b|oa|t"], ["shark", "sh|ar|k"], ["bus", "b|u|s"], ["glen", "g|l|e|n"], ["table", "t|a|b|le"], ["darkness", "d|ar|k|n|e|ss"], ["knot", "kn|o|t"], ["lamb", "l|a|mb"],
  ])("%s → %s", (w, out) => expect(g(w)).toBe(out));

  it("links VCe vowel and e", () => {
    const t = segment("cake");
    expect(t[1].linkId).toBe(1);
    expect(t[3].linkId).toBe(1);
    expect(t[1].p).toBe("/ā/");
  });

  it("only uses taught graphemes", () => {
    expect(segment("ship", { taught: new Set(["s", "h", "i", "p"]) }).map((t) => t.g)).toEqual(["s", "h", "i", "p"]);
  });

  it("splits morphemes", () => {
    expect(morphemes("unpack")).toEqual(["un", "pack"]);
    expect(morphemes("jumped")).toEqual(["jump", "ed"]);
  });
});
