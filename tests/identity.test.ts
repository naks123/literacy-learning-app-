jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
import { ADJECTIVE_DISC, ANIMAL_IDS, pictureKey, readerPicture } from "../src/lib/identity";
import { nicknameOptions } from "../src/store/profiles";

const ADJ = Object.keys(ADJECTIVE_DISC);

describe("reader identity", () => {
  it("every adjective x animal pair is a distinct picture (144)", () => {
    const keys = new Set<string>();
    const looks = new Set<string>();
    for (const a of ADJ) for (const an of ANIMAL_IDS) {
      const nick = `${a[0].toUpperCase()}${a.slice(1)} ${an[0].toUpperCase()}${an.slice(1)} 42`;
      const p = readerPicture(nick);
      expect(p).not.toBeNull();
      keys.add(pictureKey(nick));
      looks.add(`${p!.animal}|${p!.tone}|${p!.pattern}`);
    }
    expect(keys.size).toBe(144);
    expect(looks.size).toBe(144);
  });

  it("color is never the only cue: each tone appears with different patterns", () => {
    const byLook = new Set(Object.values(ADJECTIVE_DISC).map((d) => `${d.tone}|${d.pattern}`));
    expect(byLook.size).toBe(ADJ.length);
  });

  it("unknown nicknames give null, not a crash", () => {
    expect(readerPicture("")).toBeNull();
    expect(readerPicture("Grumpy Walrus 12")).toBeNull();
  });

  it("covers every nickname the app can generate", () => {
    for (let seed = 1; seed < 400; seed += 7) {
      for (const n of nicknameOptions(seed, 4)) expect(readerPicture(n)).not.toBeNull();
    }
  });
});
