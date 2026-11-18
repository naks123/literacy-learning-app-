jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import { useProfiles, type Profile } from "../src/store/profiles";
import { CODE_RE, diffEvents, eventToRow, parseRemoteStudents, profileHash, profileToRows, remoteToProfile, syncCode, type RemoteStudent } from "../src/lib/sync/mapping";

const skills = () => ({
  letterSounds: { attempts: 0, firstTry: 0 }, blending: { attempts: 0, firstTry: 0 }, handwriting: { attempts: 0, firstTry: 0 },
  spelling: { attempts: 0, firstTry: 0 }, sentences: { attempts: 0, firstTry: 0 }, heartWords: { attempts: 0, firstTry: 0 },
});
const base = (o: Partial<Profile> = {}): Profile => ({
  id: "1700000000000-424242", code: "S001", nickname: "Zippy Otter 42", ageBand: 5, currentLesson: 4, xp: 300,
  completed: [1, 2, 3], stars: { 1: ["hearIt", "trace", "bubbles"], 4: ["trace"] }, heartReads: { "HW-1": 3, "HW-22": 1 },
  daysPlayed: ["2026-11-01", "2026-11-02"], skills: { ...skills(), blending: { attempts: 10, firstTry: 7 } },
  activity: [{ at: 1, game: "blending", text: "Read the word cat all by herself today" }], placementLesson: null,
  skipped: [], items: {}, sessions: 0, lessonAttempts: {}, resume: null, selfCheck: { heartWords: 0, sentences: 0 },
  createdAt: Date.UTC(2026, 10, 1), lessonDates: { 1: "2026-11-01", 2: "2026-11-01", 3: "2026-11-02" }, ...o,
});
let n = 0;
const ids = () => `e${++n}`;

describe("sync mapping", () => {
  it("never uploads nickname, activity text or the local id", () => {
    const p = base();
    const next = { ...p, skills: { ...p.skills, blending: { attempts: 11, firstTry: 8 } }, stars: { ...p.stars, 5: ["hearIt" as const] } };
    const evs = diffEvents([p], [next], 5, ids);
    const blob = JSON.stringify([profileToRows(next, "sid", "cid"), evs.map((e) => eventToRow(e, "sid")), profileHash(next)]);
    for (const bad of ["Zippy Otter 42", "Read the word cat", p.id]) expect(blob).not.toContain(bad);
  });

  it("maps rows", () => {
    const r = profileToRows(base(), "sid", "cid");
    expect(r.student).toEqual({ id: "sid", class_id: "cid", code: "S001", age_band: 5, current_lesson: 4, placement_lesson: null, xp: 300, created_at: "2026-11-01T00:00:00.000Z" });
    expect(r.lessons.map((l) => l.lesson)).toEqual([1, 2, 3, 4]);
    expect(r.lessons[0]).toEqual({ student_id: "sid", lesson: 1, completed: true, completed_on: "2026-11-01", star_hear_it: true, star_trace: true, star_bubbles: true });
    expect(r.lessons[3]).toMatchObject({ lesson: 4, completed: false, completed_on: null, star_trace: true, star_hear_it: false });
    expect(r.skills).toHaveLength(6);
    expect(r.skills.find((s) => s.skill === "blending")).toEqual({ student_id: "sid", skill: "blending", attempts: 10, first_try: 7 });
    expect(r.heartWords).toHaveLength(2);
    expect(r.days.map((d) => d.day)).toEqual(["2026-11-01", "2026-11-02"]);
  });

  it("sanitizes values that would break DB checks", () => {
    const p = base({
      code: "bad code!", currentLesson: 400, xp: -5, ageBand: 9 as Profile["ageBand"], completed: [0, 2, 129], stars: {},
      heartReads: { "HW-1": 2, "the": 4, "HW-12345": 1 }, daysPlayed: ["2026-11-01", "2026-11-01", "yesterday"],
      skills: { ...skills(), spelling: { attempts: 2, firstTry: 5 } }, lessonDates: { 2: "soon" },
    });
    const r = profileToRows(p, "s", "c");
    expect(r.student).toMatchObject({ code: "BA", current_lesson: 128, xp: 0, age_band: null });
    expect(r.lessons).toEqual([expect.objectContaining({ lesson: 2, completed_on: null })]);
    expect(r.heartWords.map((h) => h.word_id)).toEqual(["HW-1"]);
    expect(r.days.map((d) => d.day)).toEqual(["2026-11-01"]);
    expect(r.skills.find((s) => s.skill === "spelling")!.first_try).toBe(2);
    const old = { ...base(), lessonDates: undefined };
    expect(profileToRows(old, "s", "c").lessons[0].completed_on).toBeNull();
  });

  it("hash ignores nickname/activity but tracks progress", () => {
    const p = base();
    expect(profileHash({ ...p, nickname: "Jolly Seal 11", activity: [] })).toBe(profileHash(p));
    expect(profileHash({ ...p, xp: 301 })).not.toBe(profileHash(p));
    expect(profileHash({ ...p, heartReads: { ...p.heartReads, "HW-1": 4 } })).not.toBe(profileHash(p));
  });

  it("diffEvents rules", () => {
    const p = base();
    expect(diffEvents([p], [p], 0)).toEqual([]);
    const arr = [p];
    expect(diffEvents(arr, arr, 0)).toEqual([]);
    const item = diffEvents([p], [{ ...p, skills: { ...p.skills, blending: { attempts: 11, firstTry: 7 } } }], 9, ids);
    expect(item).toEqual([expect.objectContaining({ kind: "item", skill: "blending", firstTry: false, at: 9, localId: p.id })]);
    const game = diffEvents([p], [{ ...p, stars: { ...p.stars, 4: ["trace", "bubbles"] } }], 0, ids);
    expect(game).toEqual([expect.objectContaining({ kind: "game_complete", lesson: 4, game: "bubbles" })]);
    const done = diffEvents([p], [{ ...p, completed: [1, 2, 3, 4], currentLesson: 5, lessonDates: { ...p.lessonDates, 4: "2026-11-03" } }], 0, ids);
    expect(done.map((e) => [e.kind, e.lesson])).toEqual([["lesson_complete", 4]]);
    const placed = diffEvents([p], [{ ...p, placementLesson: 20, currentLesson: 20 }], 0, ids);
    expect(placed.map((e) => [e.kind, e.lesson])).toEqual([["placement", 20]]);
    const moved = diffEvents([p], [{ ...p, currentLesson: 128, completed: Array.from({ length: 127 }, (_, i) => i + 1) }], 0, ids);
    expect(moved.map((e) => [e.kind, e.lesson])).toEqual([["lesson_moved", 128]]);
    expect(diffEvents([], [p], 0)).toEqual([]);
  });

  it("round trips through remote rows", () => {
    const p = base();
    const r = profileToRows(p, "sid", "cid");
    const strip = <T extends { student_id: string }>(x: T) => { const { student_id: _s, ...rest } = x; return rest; };
    const remote: RemoteStudent = {
      ...r.student, updated_at: "2026-11-02T00:00:00Z", lesson_progress: r.lessons.map(strip), skill_mastery: r.skills.map(strip),
      heart_word_reads: r.heartWords.map(strip), play_days: r.days.map((d) => ({ day: d.day })),
    };
    const [parsed] = parseRemoteStudents([remote]);
    const back = remoteToProfile(parsed, "local2", "Happy Panda 12");
    expect(back.activity).toEqual([]);
    expect(back.nickname).toBe("Happy Panda 12");
    expect(profileHash(back)).toBe(profileHash(p));
    expect(back.completed).toEqual([1, 2, 3]);
    expect(back.stars).toEqual(p.stars);
    expect(back.lessonDates).toEqual(p.lessonDates);
    // Restored readers must be usable immediately: persist migration does not run on an inserted profile.
    expect(back).toMatchObject({ skipped: [], items: {}, sessions: 0, lessonAttempts: {}, resume: null });
    expect(back.selfCheck).toEqual({ heartWords: 4, sentences: 0 });
    const before = useProfiles.getState();
    try {
      useProfiles.setState({ profiles: [back], activeId: back.id });
      const store = useProfiles.getState();
      store.beginLesson(4);
      store.recordItem("letterSounds", true, "g:a", 4);
      expect(store.finishAttempt(4, 100, []).advance).toBe(true);
      const played = useProfiles.getState().profiles[0];
      expect(played.sessions).toBe(1);
      expect(played.items["g:a"]?.seen).toBe(1);
      expect(played.completed).toContain(4);
    } finally {
      useProfiles.setState({ profiles: before.profiles, activeId: before.activeId });
    }
  });

  it("parseRemoteStudents drops invalid rows and coerces numbers", () => {
    const good = { id: "a", class_id: "c", code: "S1", age_band: "5", current_lesson: "3", placement_lesson: null, xp: 10, created_at: "x", updated_at: "y",
      lesson_progress: [{ lesson: 2, completed: true, completed_on: null, star_hear_it: false, star_trace: false, star_bubbles: false }, { lesson: 999 }],
      skill_mastery: [], heart_word_reads: [{ word_id: "nope", reads: 1 }], play_days: [{ day: "2026-11-01" }] };
    const out = parseRemoteStudents([good, { id: "b", code: "bad code" }, null, 5]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ age_band: 5, current_lesson: 3 });
    expect(out[0].lesson_progress).toHaveLength(1);
    expect(out[0].heart_word_reads).toHaveLength(0);
    expect(parseRemoteStudents("junk")).toEqual([]);
  });

  it("syncCode keeps names out of the cloud", () => {
    const cases: [unknown, string][] = [
      ["EMMA", "EM"], ["SAMUEL", "SA"], ["SAM12", "SA12"], ["S001", "S001"], ["12", "12"], ["JD", "JD"], ["", "S000"],
      [undefined, "S000"], [null, "S000"], [42, "S000"], ["S1234567", "S123456"], ["12345678", "123456"], ["emma7", "EM7"], ["s001", "S001"],
      ["!!", "S000"], ["Sam Smith", "SA"],
    ];
    for (const [input, out] of cases) {
      expect(syncCode(input)).toBe(out);
      expect(CODE_RE.test(syncCode(input))).toBe(true);
    }
    for (const bad of ["EMMA", "SAMUEL", "", "S00000001", "s001", "ABC1"]) expect(CODE_RE.test(bad)).toBe(false);
    expect(profileToRows(base({ code: "EMMA" }), "s", "c").student.code).toBe("EM");
    expect(profileToRows(base({ code: "SAM12" }), "s", "c").student.code).toBe("SA12");
    expect(profileToRows(base({ code: "S001" }), "s", "c").student.code).toBe("S001");
  });
});
