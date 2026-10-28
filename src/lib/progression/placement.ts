// Placement Adventure stations (BUILD_PROMPT_AMENDMENTS.md section D). Each station tests only
// what is taught inside its own lesson range; the first non-pass places the child there.

export type PlacementItem = { kind: "sound"; answer: string; phoneme: string; options: string[] } | { kind: "word"; answer: string; options: string[] };
export interface Station { placesAt: number; items: PlacementItem[] }

const snd = (answer: string, phoneme: string, options: string[]): PlacementItem => ({ kind: "sound", answer, phoneme, options });
const wd = (answer: string, options: string[]): PlacementItem => ({ kind: "word", answer, options });

export const STATIONS: Station[] = [
  { placesAt: 1, items: [snd("m", "/m/", ["m", "s", "t", "a"]), snd("s", "/s/", ["a", "s", "m", "t"]), snd("a", "/ă/", ["t", "m", "a", "s"])] },
  { placesAt: 5, items: [snd("p", "/p/", ["p", "f", "t"]), snd("i", "/ĭ/", ["a", "i", "n"]), snd("n", "/n/", ["m", "f", "n"])] },
  { placesAt: 10, items: [wd("sat", ["sat", "pin", "map"]), wd("pin", ["pan", "pin", "tip"]), wd("fit", ["fat", "sit", "fit"])] },
  { placesAt: 12, items: [snd("o", "/ŏ/", ["a", "o", "i"]), snd("d", "/d/", ["b", "d", "p"]), snd("u", "/ŭ/", ["u", "o", "a"])] },
  { placesAt: 18, items: [wd("bed", ["bed", "bad", "bud"]), wd("cups", ["cup", "cups", "caps"]), wd("hens", ["hen", "hens", "pens"])] },
  { placesAt: 22, items: [wd("frog", ["frog", "fog", "flag"]), wd("clap", ["cap", "clap", "slap"]), wd("jump", ["jump", "dump", "jam"])] },
  { placesAt: 42, items: [wd("ship", ["sip", "chip", "ship"]), wd("chick", ["chick", "kick", "thick"]), wd("bath", ["bat", "bath", "bash"])] },
  { placesAt: 54, items: [wd("cake", ["cak", "cake", "cape"]), wd("bike", ["bike", "bik", "bake"]), wd("bone", ["bon", "bone", "cone"])] },
  { placesAt: 69, items: [wd("catch", ["cat", "catch", "chat"]), wd("car", ["car", "cart", "cat"]), wd("bird", ["bird", "bid", "burn"])] },
  { placesAt: 84, items: [wd("rain", ["ran", "rain", "rail"]), wd("boat", ["boat", "bat", "boot"]), wd("tree", ["tree", "three", "trap"])] },
];

export const ALL_PASSED_LESSON = 98;

/** Given per-station pass results so far, the lesson to place at, or null if testing continues. */
export function placementFrom(results: boolean[]): number | null {
  const firstFail = results.indexOf(false);
  if (firstFail >= 0) return STATIONS[firstFail].placesAt;
  return results.length >= STATIONS.length ? ALL_PASSED_LESSON : null;
}
