import { cleanCode, migrateProfile, migrateProfilesState, nextFreeCode, PROFILES_VERSION, useProfiles, type Profile } from "../src/store/profiles";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

// A v1 profile as stored before WS5: old placement wrote 1..11 into `completed` with no dates.
const v1 = {
  id: "p1", code: "JD", nickname: "Sunny Otter 27", ageBand: 5, currentLesson: 14, xp: 1234,
  completed: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  stars: { 12: ["hearIt", "trace", "bubbles"], 13: ["hearIt"] },
  heartReads: { "HW-001": 2, "HW-002": 1 },
  daysPlayed: ["2026-11-01", "2026-11-02"],
  skills: {
    letterSounds: { attempts: 9, firstTry: 7 }, blending: { attempts: 3, firstTry: 2 }, handwriting: { attempts: 2, firstTry: 2 },
    spelling: { attempts: 2, firstTry: 1 }, sentences: { attempts: 2, firstTry: 2 }, heartWords: { attempts: 3, firstTry: 3 },
  },
  activity: [{ at: 1, game: "spelling", text: "Built \"mat\"" }],
  placementLesson: 12, createdAt: 99,
  lessonDates: { 12: "2026-11-01", 13: "2026-11-02" },
};

describe("profiles v1 to v2 migration", () => {
  it("keeps every v1 field and adds the v2 fields", () => {
    const p = migrateProfile(v1 as never);
    for (const k of ["id", "code", "nickname", "ageBand", "currentLesson", "xp", "stars", "heartReads", "daysPlayed", "skills", "activity", "placementLesson", "createdAt", "lessonDates"] as const) {
      expect(p[k]).toEqual((v1 as Record<string, unknown>)[k]);
    }
    expect(p.items).toEqual({});
    expect(p.sessions).toBe(0);
    expect(p.lessonAttempts).toEqual({});
    expect(p.resume).toBeNull();
    expect(p.selfCheck).toEqual({ heartWords: 3, sentences: 0 });
  });

  it("moves placement's fake completions to skipped and keeps real ones", () => {
    const p = migrateProfile(v1 as never);
    expect(p.completed).toEqual([12, 13]);
    expect(p.skipped).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("keeps a lesson below placement that was really played (it has a date)", () => {
    const p = migrateProfile({ ...v1, lessonDates: { ...v1.lessonDates, 3: "2026-10-01" } } as never);
    expect(p.completed).toContain(3);
    expect(p.skipped).not.toContain(3);
  });

  it("preserves an existing skipped array", () => {
    const p = migrateProfile({ ...v1, completed: [12, 13], skipped: [1, 2, 3] } as never);
    expect(p.skipped).toEqual([1, 2, 3]);
    expect(p.completed).toEqual([12, 13]);
  });

  it("keeps a legacy student code as it is", () => {
    expect(migrateProfile(v1 as never).code).toBe("JD");
  });

  it("migrates the whole persisted state and leaves v2 alone", () => {
    const out = migrateProfilesState({ profiles: [v1], activeId: "p1" }, 0);
    expect(out.activeId).toBe("p1");
    expect(out.profiles[0].skipped.length).toBe(11);
    const again = migrateProfilesState(out, PROFILES_VERSION);
    expect(again.profiles[0]).toBe(out.profiles[0]);
  });
});

describe("student codes", () => {
  it("keeps digits only, up to 6, normalized", () => {
    expect(cleanCode("JD")).toBe("");
    expect(cleanCode("0042")).toBe("42");
    expect(cleanCode("12a34")).toBe("1234");
    expect(cleanCode("12345678")).toBe("123456");
  });
  it("the default code is the lowest free number, never S001", () => {
    expect(nextFreeCode([])).toBe("1");
    expect(nextFreeCode(["1", "2", "4"])).toBe("3");
    useProfiles.setState({ profiles: [], activeId: null });
    const a = useProfiles.getState().add("Sunny Otter 27", 5);
    const b = useProfiles.getState().add("Brave Fox 31", 6, "1");
    const codes = useProfiles.getState().profiles.map((p: Profile) => [p.id, p.code]);
    expect(codes).toEqual([[a, "1"], [b, "2"]]);
  });
});

describe("moveLesson", () => {
  it("writes passed-over lessons to skipped and never to completed", () => {
    useProfiles.setState({ profiles: [], activeId: null });
    const id = useProfiles.getState().add("Sunny Otter 27", 5);
    useProfiles.getState().completeLesson(1);
    useProfiles.getState().moveLesson(id, 6);
    let p = useProfiles.getState().profiles[0];
    expect(p.completed).toEqual([1]);
    expect(p.skipped).toEqual([2, 3, 4, 5]);
    useProfiles.getState().moveLesson(id, 3);
    p = useProfiles.getState().profiles[0];
    expect(p.skipped).toEqual([2]);
    expect(p.currentLesson).toBe(3);
  });
});
