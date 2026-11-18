import { firstTryPct, lessonOutcome, starsFor } from "../src/lib/progression/mastery";
import { useProfiles } from "../src/store/profiles";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

describe("stars", () => {
  it.each([[100, 3], [90, 3], [89, 2], [70, 2], [69, 1], [10, 1], [0, 1]])("%i%% gives %i stars", (pct, stars) => {
    expect(starsFor(pct)).toBe(stars);
  });
});

describe("first-try percentage", () => {
  it("counts new content only", () => {
    expect(firstTryPct([
      { firstTry: true, isNew: true }, { firstTry: false, isNew: true },
      { firstTry: false, isNew: false }, { firstTry: false, isNew: false },
    ])).toBe(50);
  });
  it("is 100 when there is nothing new to score", () => {
    expect(firstTryPct([{ firstTry: false, isNew: false }])).toBe(100);
  });
});

describe("mastery rule", () => {
  it("79% on the first attempt stays", () => {
    expect(lessonOutcome(79, 1)).toMatchObject({ advance: false, flagged: false });
  });
  it("79% on the second attempt advances and flags", () => {
    expect(lessonOutcome(79, 2)).toMatchObject({ advance: true, flagged: true });
  });
  it("80% advances without a flag", () => {
    expect(lessonOutcome(80, 1)).toMatchObject({ advance: true, flagged: false });
  });
  it("never gives 0 stars, even on a stay", () => {
    expect(lessonOutcome(0, 1).stars).toBe(1);
  });
});

describe("finishAttempt in the store", () => {
  beforeEach(() => {
    useProfiles.setState({ profiles: [], activeId: null });
    useProfiles.getState().add("Sunny Otter 27", 5);
  });
  const me = () => useProfiles.getState().profiles[0];

  it("a 50% run repeats the lesson and remembers the misses", () => {
    const out = useProfiles.getState().finishAttempt(1, 50, ["g:a"]);
    expect(out.advance).toBe(false);
    expect(me().currentLesson).toBe(1);
    expect(me().completed).toEqual([]);
    expect(me().lessonAttempts[1]).toMatchObject({ tries: 1, bestFirstTryPct: 50, missed: ["g:a"] });
  });

  it("the second try advances, flags, and sends misses to review at box 0", () => {
    useProfiles.getState().markItem("g:a", true, 1);
    useProfiles.getState().finishAttempt(1, 50, ["g:a"]);
    const out = useProfiles.getState().finishAttempt(1, 60, ["g:a"]);
    expect(out).toMatchObject({ advance: true, flagged: true, stars: 1 });
    expect(me().currentLesson).toBe(2);
    expect(me().completed).toEqual([1]);
    expect(me().lessonAttempts[1]).toMatchObject({ tries: 2, bestFirstTryPct: 60, flagged: true });
    expect(me().items["g:a"]?.box).toBe(0);
    expect(me().items["g:a"]?.dueSession).toBeLessThanOrEqual(me().sessions);
  });

  it("mastery on the first try advances with real stars", () => {
    const out = useProfiles.getState().finishAttempt(1, 92, []);
    expect(out).toMatchObject({ advance: true, flagged: false, stars: 3 });
    expect(me().lessonAttempts[1].stars).toBe(3);
  });
});
