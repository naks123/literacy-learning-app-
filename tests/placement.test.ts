import { BLEND_GAP_MS, buildPrompt } from "../src/lib/copy/placement";
import {
  ALL_PASSED_LESSON, IDLE_REPROMPT_MS, ITEMS_PER_STATION, OPTIONS_PER_ITEM, PASS_AT, PICTURE_STATION, PICTURE_WORDS, PLACEMENT_PICTURES,
  PLACEMENT_START, PROMPT_FALLBACK_MS, STATIONS, canTap, currentItem, placementAnswer, placementFrom, placementPicture, placementWrite,
  soundOnly, stationOutcome, stationPassed, type PlacementState,
} from "../src/lib/progression/placement";
import { xpAtLessonStart } from "../src/lib/progression/xp";

/** WS2's `hasArt` once its kit is merged (plan 2.3), or null before that. */
function ws2HasArt(): ((w: string) => boolean) | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ui = require("../src/components/ui") as { hasArt?: (w: string) => boolean };
    if (typeof ui.hasArt === "function") return ui.hasArt;
  } catch { /* WS2 kit not merged yet */ }
  return null;
}

/**
 * Plays a whole run. `pattern[k]` is the answers for station k, in order (true = tap the answer);
 * a station with no pattern is answered all right. Returns the end state and how many taps each
 * station took.
 */
function playPattern(pattern: boolean[][]): { st: PlacementState; taps: number[] } {
  let st = PLACEMENT_START;
  const taps: number[] = [];
  for (let guard = 0; guard < 200 && st.placed === null; guard++) {
    const it = currentItem(st)!;
    const k = st.station;
    const right = pattern[k]?.[st.item] ?? true;
    taps[k] = (taps[k] ?? 0) + 1;
    st = placementAnswer(st, right ? it.answer : it.options.find((o) => o !== it.answer)!);
  }
  return { st, taps };
}
const RIGHT = [true, true, true, true, true];
const MISS = [false, false, false, false, false];

describe("placement table", () => {
  it("keeps the amendment D places-at lessons", () =>
    expect(STATIONS.map((s) => s.placesAt)).toEqual([1, 5, 10, 12, 18, 22, 42, 54, 69, 84]));

  it("every station has 5 items, every item 4 distinct options including the answer", () => {
    expect(ITEMS_PER_STATION).toBe(5);
    expect(PASS_AT).toBe(4);
    for (const st of STATIONS) {
      expect(st.items).toHaveLength(ITEMS_PER_STATION);
      for (const it of st.items) {
        expect(it.options).toHaveLength(OPTIONS_PER_ITEM);
        expect(new Set(it.options).size).toBe(OPTIONS_PER_ITEM);
        expect(it.options).toContain(it.answer);
      }
    }
  });

  it("only station 3 is a picture station; stations 4 to 10 are text only", () => {
    STATIONS.forEach((st, k) => {
      for (const it of st.items) expect(it.kind === "picture").toBe(k === PICTURE_STATION);
    });
    expect(PICTURE_STATION).toBe(2);
  });

  it("every picture option has a picture the screen can show, and no two words share one", () => {
    // The screen renders placementPicture(o) for each card, so this is what the child sees.
    const hasArt = ws2HasArt();
    for (const it of STATIONS[PICTURE_STATION].items) {
      for (const o of it.options) {
        const pic = placementPicture(o);
        expect(pic).toBeTruthy();
        expect(pic!.trim()).toBe(pic);
        if (hasArt) expect(hasArt(o)).toBe(true);
      }
    }
    const pics = PICTURE_WORDS.map(placementPicture);
    expect(new Set(pics).size).toBe(pics.length);
    // Nothing in the picture table goes unused, and unknown words get no picture.
    expect(Object.keys(PLACEMENT_PICTURES).sort()).toEqual([...PICTURE_WORDS].sort());
    expect(placementPicture("mop")).toBeNull();
    expect(placementPicture("toString")).toBeNull();
  });

  it("picture words are singular, with no plural pictures", () => {
    for (const w of PICTURE_WORDS) expect(w).not.toMatch(/[^s]s$/);
  });

  it("each blending item lists at least three separate sounds", () => {
    for (const it of STATIONS[PICTURE_STATION].items) {
      if (it.kind !== "picture") throw new Error("station 3 is pictures only");
      expect(it.phonemes.length).toBeGreaterThanOrEqual(3);
      for (const p of it.phonemes) expect(p).toMatch(/^\/.+\/$/);
    }
  });

  it("word foils share the first and last letter, so those letters alone cannot pick the word", () => {
    for (const st of STATIONS) for (const it of st.items) {
      if (it.kind !== "word") continue;
      const foils = it.options.filter((o) => o !== it.answer);
      const close = foils.filter((o) => o[0] === it.answer[0] && o.at(-1) === it.answer.at(-1));
      expect({ word: it.answer, close: close.length >= 2 }).toEqual({ word: it.answer, close: true });
      expect(foils.every((o) => o[0] === it.answer[0])).toBe(true);
    }
  });

  it("dropped words stay dropped", () => {
    const all = STATIONS.flatMap((s) => s.items.flatMap((i) => i.options));
    expect(all).not.toContain("slap");
  });
});

describe("placement blending prompt", () => {
  const sound = (p: string) => `<${p}>`;

  it("Pip says only the separate sounds, never the whole word", () => {
    for (const it of STATIONS[PICTURE_STATION].items) {
      if (it.kind !== "picture") continue;
      for (let i = 0; i < 6; i++) {
        const pr = buildPrompt(it, sound);
        const texts = pr.spoken.map((s) => s.text);
        for (const p of it.phonemes) expect(texts).toContain(`<${p}>`);
        // The sounds come in order, with a gap after each.
        const at = texts.indexOf(`<${it.phonemes[0]}>`);
        expect(texts.slice(at, at + it.phonemes.length)).toEqual(it.phonemes.map(sound));
        for (const s of pr.spoken.slice(at, at + it.phonemes.length)) expect(s.pauseMs).toBe(BLEND_GAP_MS);
        for (const t of [...texts, pr.shown]) {
          for (const o of it.options) expect(t.toLowerCase()).not.toMatch(new RegExp(`\\b${o}\\b`));
        }
        // Taps open at the question after the sounds, and the fallback waits for the sounds too.
        expect(pr.readyAt).toBe(at + it.phonemes.length);
        expect(pr.fallbackMs).toBeGreaterThan(PROMPT_FALLBACK_MS);
      }
    }
  });

  it("the sound stand-in drops the 'as in' keyword", () => {
    expect(soundOnly("aah, as in apple")).toBe("aah");
    expect(soundOnly("ih as in itch")).toBe("ih");
    expect(soundOnly("mmm")).toBe("mmm");
  });
});

describe("taps wait for the prompt", () => {
  it("are ignored until the prompt starts or the fallback passes", () => {
    expect(PROMPT_FALLBACK_MS).toBe(1200);
    expect(canTap(1_000, 1_000, false)).toBe(false);
    expect(canTap(2_199, 1_000, false)).toBe(false);
    expect(canTap(2_200, 1_000, false)).toBe(true);
    expect(canTap(1_001, 1_000, true)).toBe(true);
    expect(canTap(3_000, 1_000, false, 5_000)).toBe(false);
  });

  it("Pip asks again after about 8 seconds with no tap", () => expect(IDLE_REPROMPT_MS).toBe(8000));
});

describe("placement scoring", () => {
  it("a station needs 4 of 5", () => {
    expect(stationPassed([true, true, true, true, true])).toBe(true);
    expect(stationPassed([true, true, true, true])).toBe(true);
    expect(stationPassed([false, true, true, true, true])).toBe(true);
    expect(stationPassed([true, false, true, true, true])).toBe(true);
    expect(stationPassed([true, true, true, false, false])).toBe(false);
    expect(stationPassed([true, true, true])).toBe(false);
  });

  it("ends early once the result is certain", () => {
    expect(stationOutcome([true, true, true, true])).toBe("pass");
    expect(stationOutcome([false, false])).toBe("fail");
    expect(stationOutcome([true, false, true, false])).toBe("fail");
    expect(stationOutcome([true, true, true])).toBeNull();
    expect(stationOutcome([false, true, true, true])).toBeNull();
  });

  it("a station takes 4 taps when all right, 5 with one miss, 2 with two early misses", () => {
    expect(playPattern([RIGHT, MISS]).taps[0]).toBe(4);
    expect(playPattern([[false, true, true, true, true], MISS]).taps[0]).toBe(5);
    expect(playPattern([[false, false]]).taps[0]).toBe(2);
  });

  it("one miss still passes; two misses fail the station", () => {
    expect(playPattern([RIGHT, [true, false, true, true, true], MISS]).st.placed).toBe(10);
    expect(playPattern([RIGHT, [true, true, false, true, false]]).st.placed).toBe(5);
    expect(playPattern([RIGHT, [true, true, true, false, false]]).st.placed).toBe(5);
  });

  it("pass stations 1 to 3 and fail 4: land at lesson 12 (amendment D)", () => {
    expect(playPattern([RIGHT, RIGHT, RIGHT, MISS]).st.placed).toBe(12);
    expect(placementFrom([true, true, true, false])).toBe(12);
  });

  it("a first-station fail places at lesson 1", () => expect(playPattern([MISS]).st.placed).toBe(1));

  it("passing everything places at lesson 98", () => {
    expect(playPattern([]).st.placed).toBe(ALL_PASSED_LESSON);
    expect(placementFrom(STATIONS.map(() => true))).toBe(ALL_PASSED_LESSON);
  });

  it("guessing passes a station about 1.6% of the time", () => {
    // P(at least 4 of 5) with a 1 in 4 chance each.
    const p = 0.25;
    const chance = 5 * p ** 4 * (1 - p) + p ** 5;
    expect(chance).toBeCloseTo(0.0156, 4);
  });

  it("keeps testing while passing", () => {
    expect(placementFrom([true, true])).toBeNull();
    let st = PLACEMENT_START;
    for (let i = 0; i < PASS_AT; i++) st = placementAnswer(st, STATIONS[0].items[i].answer);
    expect(st.placed).toBeNull();
    expect(st.station).toBe(1);
    expect(st.item).toBe(0);
  });

  it("ignores taps once placed", () => {
    const { st } = playPattern([MISS]);
    expect(placementAnswer(st, "m")).toBe(st);
    expect(currentItem(st)).toBeNull();
  });
});

describe("placement write", () => {
  it("records passed-over lessons as skipped and never writes completed", () => {
    const w = placementWrite(12);
    expect(w).toEqual({ placementLesson: 12, currentLesson: 12, xp: xpAtLessonStart(12), skipped: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] });
    expect(Object.keys(w)).not.toContain("completed");
  });

  it("placing at 42 skips 1 to 41 and claims none of them as learned", () => {
    const w = placementWrite(42);
    expect(w.skipped).toHaveLength(41);
    expect("completed" in w).toBe(false);
  });

  it("lessons the child actually played stay out of skipped", () => {
    expect(placementWrite(6, [1, 2]).skipped).toEqual([3, 4, 5]);
  });

  it("start from the beginning skips nothing", () => {
    const w = placementWrite(1, [1, 2, 3]);
    expect(w).toMatchObject({ placementLesson: 1, currentLesson: 1, skipped: [] });
    expect("completed" in w).toBe(false);
  });
});
