import { daysPlayed, firstTryAccuracy, localDate, masteryMap, masteryOf, streak, stuckReason, weeklyAccuracy } from "../src/lib/progress/metrics";
import type { AttemptEvent, SessionEvent } from "../src/lib/progress/types";

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();
const att = (o: Partial<AttemptEvent>): AttemptEvent => ({
  id: Math.random().toString(), studentId: "s", sessionId: "a", at: 0, activity: "letterSounds", lesson: 1,
  target: "m", targetKind: "grapheme", correct: true, attempt: 1, responseMs: 900, ...o,
});
const ses = (o: Partial<SessionEvent>): SessionEvent => ({ id: Math.random().toString(), studentId: "s", lesson: 1, startedAt: 0, completed: false, ...o });

describe("days played", () => {
  it("counts distinct local dates, not sessions", () => {
    const days = daysPlayed([{ startedAt: at(2026, 11, 2, 9) }, { startedAt: at(2026, 11, 2, 15) }, { startedAt: at(2026, 11, 4) }]);
    expect(days).toEqual(["2026-11-02", "2026-11-04"]);
  });
  it("uses the local date, so late-evening play counts for that day", () => {
    expect(localDate(at(2026, 11, 2, 23))).toBe("2026-11-02");
  });
  it("is empty with no sessions", () => expect(daysPlayed([])).toEqual([]));
});

describe("streak", () => {
  // Mon Nov 2 .. Fri Nov 6, 2026
  const week = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"];
  it("counts consecutive school days ending today", () => expect(streak(week, at(2026, 11, 6))).toBe(5));
  it("survives the weekend when weekends are skipped", () => expect(streak(week, at(2026, 11, 8))).toBe(5));
  it("survives the weekend into Monday before Monday's play", () => expect(streak(week, at(2026, 11, 9))).toBe(5));
  it("breaks on a missed school day", () => expect(streak(["2026-11-02", "2026-11-04"], at(2026, 11, 4))).toBe(1));
  it("weekends break it when not skipped", () => expect(streak(week, at(2026, 11, 8), false)).toBe(0));
  it("is 0 when the last play was two school days ago", () => expect(streak(["2026-11-02"], at(2026, 11, 4))).toBe(0));
});

describe("mastery (3 of last 4 first tries, across 2+ sessions)", () => {
  it("not started with no attempts", () => expect(masteryOf([])).toBe("notStarted"));
  it("3 correct in ONE session is not mastery", () => {
    expect(masteryOf([1, 2, 3].map((i) => att({ at: i, sessionId: "a" })))).toBe("inProgress");
  });
  it("3 of 4 correct across 2 sessions is mastery", () => {
    const list = [att({ at: 1, sessionId: "a" }), att({ at: 2, sessionId: "a", correct: false }), att({ at: 3, sessionId: "b" }), att({ at: 4, sessionId: "b" })];
    expect(masteryOf(list)).toBe("mastered");
  });
  it("only the last 4 first tries count", () => {
    const old = [1, 2, 3, 4].map((i) => att({ at: i, sessionId: i < 3 ? "a" : "b" }));
    const recent = [5, 6, 7].map((i) => att({ at: i, sessionId: "c", correct: false }));
    expect(masteryOf([...old, ...recent])).toBe("inProgress");
  });
  it("retries (attempt 2+) don't count toward mastery", () => {
    const list = [att({ at: 1, sessionId: "a", correct: false }), att({ at: 2, sessionId: "a", attempt: 2 }), att({ at: 3, sessionId: "b", correct: false }), att({ at: 4, sessionId: "b", attempt: 2 })];
    expect(masteryOf(list)).toBe("inProgress");
  });
  it("order of input doesn't matter", () => {
    const list = [att({ at: 4, sessionId: "b" }), att({ at: 1, sessionId: "a" }), att({ at: 3, sessionId: "b" })];
    expect(masteryOf(list)).toBe("mastered");
  });
  it("rule is configurable", () => {
    expect(masteryOf([att({ at: 1 })], { window: 1, needCorrect: 1, minSessions: 1 })).toBe("mastered");
  });
  it("masteryMap groups by target, case-insensitive, filtered by kind", () => {
    const m = masteryMap([att({ target: "M", sessionId: "a" }), att({ target: "m", sessionId: "b", at: 2 }), att({ target: "m", sessionId: "b", at: 3 }), att({ target: "map", targetKind: "word" })], "grapheme");
    expect(m.get("m")).toBe("mastered");
    expect(m.has("map")).toBe(false);
  });
});

describe("accuracy and stuck flag", () => {
  it("first-try accuracy ignores retries", () => {
    expect(firstTryAccuracy([att({ correct: false }), att({ attempt: 2 }), att({})])).toBe(0.5);
    expect(firstTryAccuracy([])).toBeNull();
  });
  it("weekly accuracy returns one bucket per week", () => {
    const w = weeklyAccuracy([att({ at: at(2026, 11, 4) })], 3, at(2026, 11, 6));
    expect(w).toHaveLength(3);
    expect(w[2]).toMatchObject({ weekStart: "2026-11-02", accuracy: 1, count: 1 });
  });
  it("flags quiet students", () => {
    expect(stuckReason([ses({ startedAt: at(2026, 10, 1) })], [], 1, at(2026, 11, 6))).toMatch(/No play/);
  });
  it("flags repeated unfinished tries at one lesson", () => {
    const s = [1, 2, 3].map((d) => ses({ lesson: 5, startedAt: at(2026, 11, d + 2) }));
    expect(stuckReason(s, [], 5, at(2026, 11, 6))).toMatch(/3 tries at lesson 5/);
  });
  it("flags low recent accuracy", () => {
    const s = [ses({ id: "x", startedAt: at(2026, 11, 5), completed: true }), ses({ id: "y", startedAt: at(2026, 11, 6), completed: true })];
    const a = [att({ sessionId: "x", correct: false }), att({ sessionId: "y", correct: false }), att({ sessionId: "y" })];
    expect(stuckReason(s, a, 1, at(2026, 11, 6))).toMatch(/33%/);
  });
  it("no flag for a student doing fine", () => {
    const s = [ses({ id: "x", startedAt: at(2026, 11, 6), completed: true })];
    expect(stuckReason(s, [att({ sessionId: "x" })], 1, at(2026, 11, 6))).toBeNull();
  });
});
