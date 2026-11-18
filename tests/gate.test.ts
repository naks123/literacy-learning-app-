jest.mock("../src/lib/audio/audio", () => require("./helpers/audioMock").audioMock);
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

import {
  GATE_LOCK_MS, clampLock, gateReducer, initialGate, isGateLocked, keyAction, lockSecondsLeft, makeGateQuestion, type GateState,
} from "../src/components/Gate";
import { calmFor } from "../src/store/settings";

const type = (st: GateState, digits: string, now = 0) =>
  [...digits].reduce((s, d) => gateReducer(s, { type: "digit", digit: d, now }), st);

describe("gate question", () => {
  it("is a times-table question written in words, so a young child cannot read or solve it", () => {
    const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
    for (let seed = 0; seed < 2000; seed++) {
      const q = makeGateQuestion(seed * 7919 + 13);
      expect(q.a).toBeGreaterThanOrEqual(6);
      expect(q.a).toBeLessThanOrEqual(9);
      expect(q.b).toBeGreaterThanOrEqual(3);
      expect(q.b).toBeLessThanOrEqual(9);
      expect(q.answer).toBe(q.a * q.b);
      expect(q.answer).toBeGreaterThanOrEqual(18); // always two digits
      expect(q.text).toBe(`${WORDS[q.a]} times ${WORDS[q.b]}`);
      expect(q.text).not.toMatch(/\d/); // no numerals to copy onto the pad
    }
  });

  it("is deterministic per seed and varies across seeds", () => {
    expect(makeGateQuestion(42)).toEqual(makeGateQuestion(42));
    const seen = new Set(Array.from({ length: 50 }, (_, i) => JSON.stringify(makeGateQuestion(i))));
    expect(seen.size).toBeGreaterThan(15);
  });
});

const start = initialGate(7);
const { answer } = start.question;

describe("gate reducer", () => {
  it("passes on the typed answer", () => {
    const st = gateReducer(type(start, String(answer)), { type: "submit", now: 0 });
    expect(st.passed).toBe(true);
  });

  it("erase removes the last digit and input is capped at 3 digits", () => {
    expect(gateReducer(type(start, "12"), { type: "erase", now: 0 }).typed).toBe("1");
    expect(type(start, "12345").typed).toBe("123");
    expect(gateReducer(start, { type: "digit", digit: "x", now: 0 }).typed).toBe("");
  });

  it("an empty submit does nothing", () => expect(gateReducer(start, { type: "submit", now: 0 })).toBe(start));

  it("a wrong answer locks for 30 seconds with a new question", () => {
    const t0 = 1_000_000;
    const st = gateReducer(type(start, String(answer + 1), t0), { type: "submit", now: t0 });
    expect(st.passed).toBe(false);
    expect(st.lockedUntil).toBe(t0 + GATE_LOCK_MS);
    expect(GATE_LOCK_MS).toBe(30_000);
    expect(st.typed).toBe("");
    expect(st.seed).not.toBe(start.seed);
    expect(isGateLocked(st, t0 + 29_999)).toBe(true);

    // While locked, nothing can be typed or submitted, not even the right answer.
    const during = t0 + 10_000;
    const tried = gateReducer(type(st, String(st.question.answer), during), { type: "submit", now: during });
    expect(tried.passed).toBe(false);
    expect(tried.typed).toBe("");
    expect(gateReducer(st, { type: "tick", now: during }).lockedUntil).toBe(t0 + GATE_LOCK_MS);
  });

  it("the lock clears after 30 seconds", () => {
    const t0 = 5_000;
    const locked = gateReducer(type(start, String(answer + 1), t0), { type: "submit", now: t0 });
    const after = t0 + GATE_LOCK_MS;
    expect(isGateLocked(locked, after)).toBe(false);
    const cleared = gateReducer(locked, { type: "tick", now: after });
    expect(cleared.lockedUntil).toBe(0);
    const passed = gateReducer(type(cleared, String(cleared.question.answer), after), { type: "submit", now: after });
    expect(passed.passed).toBe(true);
  });

  it("reopening keeps a lock that is still running", () => {
    const st = gateReducer(start, { type: "open", seed: 99, lockedUntil: 50_000, now: 40_000 });
    expect(isGateLocked(st, 49_000)).toBe(true);
    expect(st.lockedUntil).toBe(50_000);
    expect(st.question).toEqual(makeGateQuestion(99));
    expect(lockSecondsLeft(st)).toBe(10);
  });

  it("reopening after a lock ran out starts unlocked", () => {
    const st = gateReducer(start, { type: "open", seed: 99, lockedUntil: 50_000, now: 60_000 });
    expect(st.lockedUntil).toBe(0);
    expect(isGateLocked(st, 60_000)).toBe(false);
  });
});

describe("gate lock clamp", () => {
  it("clampLock never reaches past now + 30 s", () => {
    expect(clampLock(0, 1_000)).toBe(0);
    expect(clampLock(20_000, 1_000)).toBe(20_000);
    expect(clampLock(10_000_000, 1_000)).toBe(1_000 + GATE_LOCK_MS);
  });

  it("a saved lock an hour out (clock went back) locks for 30 s at most, then clears", () => {
    const now = 1_000_000;
    const st = gateReducer(start, { type: "open", seed: 3, lockedUntil: now + 3_600_000, now });
    expect(st.lockedUntil).toBe(now + GATE_LOCK_MS);
    expect(lockSecondsLeft(st)).toBe(30);
    expect(isGateLocked(st, now + GATE_LOCK_MS - 1)).toBe(true);
    expect(isGateLocked(st, now + GATE_LOCK_MS)).toBe(false);
    const cleared = gateReducer(st, { type: "tick", now: now + GATE_LOCK_MS });
    expect(cleared.lockedUntil).toBe(0);
  });

  it("isGateLocked clamps a far-future lock even without an open", () => {
    const st: GateState = { ...start, lockedUntil: 99_999_999, now: 0 };
    expect(isGateLocked(st, 50_000_000)).toBe(true);
    expect(lockSecondsLeft(st)).toBe(30);
  });
});

describe("gate countdown", () => {
  it("every tick is a new state with the new time, so the seconds shown go down", () => {
    const t0 = 1_000_000;
    const locked = gateReducer(type(start, String(answer + 1), t0), { type: "submit", now: t0 });
    expect(lockSecondsLeft(locked)).toBe(30);
    const t1 = gateReducer(locked, { type: "tick", now: t0 + 1_000 });
    expect(t1).not.toBe(locked);
    expect(lockSecondsLeft(t1)).toBe(29);
    const t2 = gateReducer(t1, { type: "tick", now: t0 + 12_000 });
    expect(lockSecondsLeft(t2)).toBe(18);
  });
});

describe("gate keys", () => {
  it("pad keys and physical keys map to the same actions", () => {
    expect(keyAction("7", 5)).toEqual({ type: "digit", digit: "7", now: 5 });
    expect(keyAction("Backspace", 5)).toEqual({ type: "erase", now: 5 });
    expect(keyAction("erase", 5)).toEqual({ type: "erase", now: 5 });
    expect(keyAction("Enter", 5)).toEqual({ type: "submit", now: 5 });
    expect(keyAction("ok", 5)).toEqual({ type: "submit", now: 5 });
    expect(keyAction("a", 5)).toBeNull();
    expect(keyAction("Tab", 5)).toBeNull();
  });
});

describe("calm default", () => {
  it("is on for ages 4 and 5, off for 6, 7 and unknown", () => {
    const s = { calmMode: false, calmForYoung: true };
    expect(calmFor(s, 4)).toBe(true);
    expect(calmFor(s, 5)).toBe(true);
    expect(calmFor(s, 6)).toBe(false);
    expect(calmFor(s, 7)).toBe(false);
    expect(calmFor(s, null)).toBe(false);
  });
  it("the device setting turns it on for everyone", () => expect(calmFor({ calmMode: true }, 7)).toBe(true));
  it("a grown-up can turn the age default off", () => expect(calmFor({ calmMode: false, calmForYoung: false }, 4)).toBe(false));
  it("settings saved before this change still get the age default", () => expect(calmFor({ calmMode: false }, 5)).toBe(true));
});
