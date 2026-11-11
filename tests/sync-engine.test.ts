jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../src/lib/supabase", () => ({ supabase: null, isSupabaseConfigured: false }));

import type { Profile } from "../src/store/profiles";
import { emptySync, type SyncState } from "../src/store/sync";
import { createEngine, type DbQuery, type DbResult, type EngineClient } from "../src/lib/sync/engine";

interface Call { table: string; op: string; payload?: unknown; filters: unknown[][] }

function fakeClient(opts: { failTable?: string } = {}) {
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      const mk = (op: string, payload?: unknown): DbQuery => {
        const call: Call = { table, op, payload, filters: [] };
        calls.push(call);
        const result = (): DbResult => {
          if (opts.failTable === table) return { data: null, error: { message: "boom" } };
          if (table === "classes" && op === "select") return { data: [], error: null };
          if (table === "classes" && op === "insert") return { data: { id: "class-1" }, error: null };
          return { data: null, error: null };
        };
        const q: DbQuery = {
          select: (c) => { call.filters.push(["select", c]); return q; },
          order: (c) => { call.filters.push(["order", c]); return q; },
          limit: (n) => { call.filters.push(["limit", n]); return q; },
          eq: (c, v) => { call.filters.push(["eq", c, v]); return q; },
          in: (c, v) => { call.filters.push(["in", c, v]); return q; },
          not: (c, o, v) => { call.filters.push(["not", c, o, v]); return q; },
          single: () => Promise.resolve(result()),
          maybeSingle: () => Promise.resolve(result()),
          then: (a, b) => Promise.resolve(result()).then(a, b),
        };
        return q;
      };
      return { select: (c?: string) => mk("select", c), insert: (v: unknown) => mk("insert", v), upsert: (v: unknown) => mk("upsert", v), delete: () => mk("delete") };
    },
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async () => ({ data: { session: { user: { id: "u1" } } }, error: null }),
      signUp: async () => ({ data: { session: null }, error: null }),
      signOut: async () => ({ error: null }),
    },
  } satisfies EngineClient;
  return { client, calls };
}

const skills = () => ({
  letterSounds: { attempts: 0, firstTry: 0 }, blending: { attempts: 0, firstTry: 0 }, handwriting: { attempts: 0, firstTry: 0 },
  spelling: { attempts: 0, firstTry: 0 }, sentences: { attempts: 0, firstTry: 0 }, heartWords: { attempts: 0, firstTry: 0 },
});
const prof = (id: string, o: Partial<Profile> = {}): Profile => ({
  id, code: "S" + id, nickname: "Zippy Otter 42", ageBand: null, currentLesson: 2, xp: 100, completed: [1], stars: {}, heartReads: { "HW-1": 1 },
  daysPlayed: ["2026-11-01"], skills: skills(), activity: [], placementLesson: null, createdAt: 0, lessonDates: { 1: "2026-11-01" }, ...o,
});

function setup(fail?: string) {
  const fc = fakeClient({ failTable: fail });
  let sync: SyncState = { ...emptySync(null), status: "signedOut", email: null, error: null, patch: () => {}, resetFor: () => {} };
  let profiles: Profile[] = [prof("1"), prof("2")];
  const settings = { soundOn: true, slowVoice: false, calmMode: false, playfulVoice: true };
  const engine = createEngine({
    client: fc.client, getProfiles: () => profiles, addProfile: (p) => { profiles = [...profiles, p]; }, isHydrated: () => true,
    getSync: () => sync, patchSync: (p) => { sync = { ...sync, ...p }; }, resetSync: (o) => { sync = { ...sync, ...emptySync(o) }; },
    getSettings: () => settings, applySettings: () => {}, now: () => 1000, debounceMs: 1e9,
  });
  return {
    fc, engine, get sync() { return sync; }, set sync(s) { sync = s; },
    get profiles() { return profiles; }, set profiles(p) { profiles = p; },
    ops: () => fc.calls.map((c) => `${c.op}:${c.table}`),
  };
}
const user = (id = "u1") => ({ user: { id, email: "a@b.co" } });

afterEach(() => jest.useRealTimers());

describe("sync engine", () => {
  it("first push creates the class, then students before child tables", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const ops = t.ops();
    expect(ops.slice(0, 2)).toEqual(["select:classes", "insert:classes"]);
    expect(ops.indexOf("upsert:students")).toBeLessThan(ops.indexOf("upsert:lesson_progress"));
    expect(ops).toEqual(expect.arrayContaining(["upsert:skill_mastery", "upsert:heart_word_reads", "upsert:play_days", "upsert:teacher_settings"]));
    const students = t.fc.calls.find((c) => c.op === "upsert" && c.table === "students")!.payload as { class_id: string }[];
    expect(students).toHaveLength(2);
    expect(students[0].class_id).toBe("class-1");
    expect(JSON.stringify(t.fc.calls)).not.toContain("Zippy");
    const stale = t.fc.calls.filter((c) => c.op === "delete" && c.table === "lesson_progress");
    expect(stale[0].filters).toEqual([["eq", "student_id", t.sync.remoteIds["1"]], ["not", "lesson", "in", "(1)"]]);
    expect(t.sync.status).toBe("idle");
    expect(t.sync.classId).toBe("class-1");
  });

  it("a second push with no changes sends nothing; a change sends only that profile", async () => {
    const t = setup();
    await t.engine.setSession(user());
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([]);
    t.profiles = [t.profiles[0], { ...t.profiles[1], xp: 200 }];
    await t.engine.pushNow();
    const students = t.fc.calls.find((c) => c.op === "upsert" && c.table === "students")!.payload as { id: string }[];
    expect(students.map((s) => s.id)).toEqual([t.sync.remoteIds["2"]]);
  });

  it("a removed local profile deletes the cloud student", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const rid = t.sync.remoteIds["2"];
    t.fc.calls.length = 0;
    t.profiles = [t.profiles[0]];
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([{ table: "students", op: "delete", payload: undefined, filters: [["in", "id", [rid]]] }]);
    expect(t.sync.remoteIds["2"]).toBeUndefined();
  });

  it("a failed upsert leaves hashes and outbox untouched and sets error", async () => {
    jest.useFakeTimers();
    const t = setup("lesson_progress");
    await t.engine.setSession(user());
    const prev = t.profiles;
    t.profiles = [{ ...prev[0], skills: { ...prev[0].skills, blending: { attempts: 1, firstTry: 1 } } }, prev[1]];
    t.engine.onProfiles(t.profiles, prev);
    await t.engine.pushNow();
    expect(t.sync.status).toBe("error");
    expect(t.sync.error).not.toMatch(/wrong|fail|incorrect|—/i);
    expect(t.sync.pushed).toEqual({});
    expect(t.sync.outbox).toHaveLength(1);
    t.engine.dispose();
  });

  it("events are sent once and removed", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const prev = t.profiles;
    t.profiles = [{ ...prev[0], stars: { 2: ["trace"] } }, prev[1]];
    t.engine.onProfiles(t.profiles, prev);
    expect(t.sync.outbox).toHaveLength(1);
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    const ev = t.fc.calls.filter((c) => c.table === "attempt_events");
    expect(ev).toHaveLength(1);
    expect((ev[0].payload as { kind: string; student_id: string }[])[0]).toMatchObject({ kind: "game_complete", student_id: t.sync.remoteIds["1"] });
    expect(t.sync.outbox).toEqual([]);
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([]);
  });

  it("sends nothing when signed out", async () => {
    const t = setup();
    t.engine.onProfiles([prof("1", { xp: 5 })], t.profiles);
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([]);
    expect(t.sync.outbox).toEqual([]);
  });

  it("an owner change resets the mapping", async () => {
    const t = setup();
    await t.engine.setSession(user("u1"));
    const first = t.sync.remoteIds["1"];
    await t.engine.signOut();
    expect(t.sync.status).toBe("signedOut");
    t.fc.calls.length = 0;
    await t.engine.setSession(user("u2"), true);
    expect(t.sync.ownerId).toBe("u2");
    expect(t.sync.remoteIds["1"]).not.toBe(first);
    expect(t.ops()).toContain("insert:classes");
  });

  it("restore links without re-upload; delete cloud data pauses", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const remote = { id: "r9", class_id: "class-1", code: "S1", age_band: null, current_lesson: 3, placement_lesson: null, xp: 0,
      created_at: "2026-11-01T00:00:00.000Z", updated_at: "x", lesson_progress: [], skill_mastery: [], heart_word_reads: [], play_days: [] };
    const lid = t.engine.restoreStudent(remote);
    expect(t.engine.restoreStudent(remote)).toBe(lid);
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([]);
    expect(await t.engine.deleteCloudData()).toBeNull();
    expect(t.sync).toMatchObject({ paused: true, classId: null, remoteIds: {} });
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([]);
    await t.engine.pushNow({ resume: true });
    expect(t.ops()).toContain("upsert:students");
  });
});
