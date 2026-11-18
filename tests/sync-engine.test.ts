jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../src/lib/supabase", () => ({ supabase: null, isSupabaseConfigured: false }));

import type { Profile } from "../src/store/profiles";
import { emptySync, type SyncState } from "../src/store/sync";
import { createEngine, type DbQuery, type DbResult, type EngineClient } from "../src/lib/sync/engine";

interface Call { table: string; op: string; payload?: unknown; filters: unknown[][] }

type Hook = (call: Call) => DbResult | Promise<DbResult> | undefined;

function fakeClient(opts: { failTable?: string } = {}) {
  const calls: Call[] = [];
  const classes = new Set<string>();
  const hooks: Hook[] = [];
  let minted = 0;
  const base = (call: Call): DbResult => {
    const { table, op } = call;
    if (opts.failTable === table) return { data: null, error: { message: "boom" } };
    if (table === "classes" && op === "select") {
      const byId = call.filters.find((f) => f[0] === "eq" && f[1] === "id");
      return { data: byId ? [...classes].filter((c) => c === byId[2]).map((id) => ({ id })) : [...classes].map((id) => ({ id })), error: null };
    }
    if (table === "classes" && op === "insert") { const id = `class-${++minted}`; classes.add(id); return { data: { id }, error: null }; }
    if (table === "classes" && op === "delete") classes.clear();
    return { data: null, error: null };
  };
  const client = {
    from(table: string) {
      const mk = (op: string, payload?: unknown): DbQuery => {
        const call: Call = { table, op, payload, filters: [] };
        calls.push(call);
        const result = (): Promise<DbResult> => {
          for (const h of hooks) { const r = h(call); if (r) return Promise.resolve(r); }
          return Promise.resolve(base(call));
        };
        const q: DbQuery = {
          select: (c) => { call.filters.push(["select", c]); return q; },
          order: (c) => { call.filters.push(["order", c]); return q; },
          limit: (n) => { call.filters.push(["limit", n]); return q; },
          eq: (c, v) => { call.filters.push(["eq", c, v]); return q; },
          in: (c, v) => { call.filters.push(["in", c, v]); return q; },
          not: (c, o, v) => { call.filters.push(["not", c, o, v]); return q; },
          single: () => result(),
          maybeSingle: () => result(),
          then: (a, b) => result().then(a, b),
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
  /** Holds the first call matching `match` until release() is called. */
  const block = (match: (c: Call) => boolean) => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    let used = false;
    hooks.push((c) => {
      if (used || !match(c)) return undefined;
      used = true;
      return gate.then(() => base(c));
    });
    return () => release();
  };
  return { client, calls, classes, hooks, block };
}

const skills = () => ({
  letterSounds: { attempts: 0, firstTry: 0 }, blending: { attempts: 0, firstTry: 0 }, handwriting: { attempts: 0, firstTry: 0 },
  spelling: { attempts: 0, firstTry: 0 }, sentences: { attempts: 0, firstTry: 0 }, heartWords: { attempts: 0, firstTry: 0 },
});
const prof = (id: string, o: Partial<Profile> = {}): Profile => ({
  id, code: "S" + id, nickname: "Zippy Otter 42", ageBand: null, currentLesson: 2, xp: 100, completed: [1], stars: {}, heartReads: { "HW-1": 1 },
  skipped: [], items: {}, sessions: 0, lessonAttempts: {}, resume: null, selfCheck: { heartWords: 0, sentences: 0 },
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
const remoteRow = { id: "r9", class_id: "class-1", code: "S1", age_band: null, current_lesson: 3, placement_lesson: null, xp: 0,
  created_at: "2026-11-01T00:00:00.000Z", updated_at: "x", lesson_progress: [], skill_mastery: [], heart_word_reads: [], play_days: [] };
const tick = () => new Promise((r) => setTimeout(r, 0));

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
    expect(t.ops()).toEqual(["select:classes"]);
    t.profiles = [t.profiles[0], { ...t.profiles[1], xp: 200 }];
    await t.engine.pushNow();
    const students = t.fc.calls.find((c) => c.op === "upsert" && c.table === "students")!.payload as { id: string }[];
    expect(students.map((s) => s.id)).toEqual([t.sync.remoteIds["2"]]);
  });

  it("a profile removed through onProfiles deletes exactly that cloud student", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const rid = t.sync.remoteIds["2"];
    t.fc.calls.length = 0;
    const prev = t.profiles;
    t.profiles = [prev[0]];
    t.engine.onProfiles(t.profiles, prev);
    expect(t.sync.deleted).toEqual([rid]);
    expect(t.sync.remoteIds["2"]).toBeUndefined();
    await t.engine.pushNow();
    expect(t.fc.calls.filter((c) => c.op === "delete")).toEqual([{ table: "students", op: "delete", payload: undefined, filters: [["in", "id", [rid]]] }]);
    expect(t.sync.deleted).toEqual([]);
  });

  it("an empty or partial profile list with existing remoteIds deletes nothing", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const before = { ...t.sync.remoteIds };
    t.fc.calls.length = 0;
    t.profiles = [];
    await t.engine.pushNow();
    expect(t.fc.calls.filter((c) => c.op === "delete")).toEqual([]);
    expect(t.sync.remoteIds).toEqual(before);
    t.profiles = [prof("1")];
    await t.engine.pushNow();
    expect(t.fc.calls.filter((c) => c.table === "students" && c.op === "delete")).toEqual([]);
  });

  it("a reader removed while signed out is deleted at the next sign-in", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const rid = t.sync.remoteIds["1"];
    await t.engine.signOut();
    const prev = t.profiles;
    t.profiles = [prev[1]];
    t.engine.onProfiles(t.profiles, prev);
    expect(t.sync.deleted).toEqual([rid]);
    t.fc.calls.length = 0;
    await t.engine.setSession(user());
    expect(t.fc.calls.filter((c) => c.op === "delete" && c.table === "students")).toEqual([
      { table: "students", op: "delete", payload: undefined, filters: [["in", "id", [rid]]] },
    ]);
    expect(t.sync.deleted).toEqual([]);
  });

  it("restoring a reader clears its pending delete", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const rid = t.sync.remoteIds["2"];
    const prev = t.profiles;
    t.profiles = [prev[0]];
    t.engine.onProfiles(t.profiles, prev);
    t.engine.restoreStudent({ ...remoteRow, id: rid });
    expect(t.sync.deleted).toEqual([]);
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
    expect(t.ops()).toEqual(["select:classes"]);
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
    t.fc.classes.clear(); // u2 cannot see u1's class (RLS)
    await t.engine.setSession(user("u2"), true);
    expect(t.sync.ownerId).toBe("u2");
    expect(t.sync.remoteIds["1"]).not.toBe(first);
    expect(t.ops()).toContain("insert:classes");
  });

  it("restore links without re-upload; delete cloud data pauses", async () => {
    const t = setup();
    await t.engine.setSession(user());
    const remote = remoteRow;
    const lid = t.engine.restoreStudent(remote);
    expect(t.engine.restoreStudent(remote)).toBe(lid);
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.ops()).toEqual(["select:classes"]);
    expect(await t.engine.deleteCloudData()).toBeNull();
    expect(t.sync).toMatchObject({ paused: true, classId: null, remoteIds: {} });
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.fc.calls).toEqual([]);
    await t.engine.pushNow({ resume: true });
    expect(t.ops()).toContain("upsert:students");
  });

  it("sign-out during an in-flight cycle leaves no stale state and no error", async () => {
    const t = setup();
    const release = t.fc.block((c) => c.table === "students" && c.op === "upsert");
    const p = t.engine.setSession(user());
    await tick();
    await t.engine.signOut();
    release();
    await p;
    expect(t.sync.status).toBe("signedOut");
    expect(t.sync.error).toBeNull();
    expect(t.sync.pushed).toEqual({});
    expect(t.sync.lastSyncedAt).toBeNull();
    expect(t.ops()).not.toContain("upsert:lesson_progress");
  });

  it("an owner switch during an in-flight cycle does not leak the old class or mapping", async () => {
    const t = setup();
    await t.engine.setSession(user("u1"));
    t.profiles = [{ ...t.profiles[0], xp: 999 }, t.profiles[1]];
    const release = t.fc.block((c) => c.table === "students" && c.op === "upsert");
    const p = t.engine.pushNow();
    await tick();
    t.fc.classes.clear();
    const q = t.engine.setSession(user("u2"), true);
    release();
    await Promise.all([p, q]);
    await tick();
    expect(t.sync.ownerId).toBe("u2");
    expect(t.sync.status).toBe("idle");
    expect(t.sync.error).toBeNull();
    expect(Object.keys(t.sync.pushed).sort()).toEqual(["1", "2"]);
    expect(t.sync.classId).toBe("class-2");
    const last = t.fc.calls.filter((c) => c.table === "students" && c.op === "upsert").pop()!.payload as { class_id: string }[];
    expect(last.every((r) => r.class_id === "class-2")).toBe(true);
  });

  it("delete cloud data during an in-flight cycle wins", async () => {
    const t = setup();
    const release = t.fc.block((c) => c.table === "students" && c.op === "upsert");
    const p = t.engine.setSession(user());
    await tick();
    const d = t.engine.deleteCloudData();
    release();
    expect(await d).toBeNull();
    await p;
    expect(t.sync).toMatchObject({ classId: null, remoteIds: {}, pushed: {}, outbox: [], deleted: [], paused: true, status: "idle", error: null, settingsHash: null });
  });

  it("an auth event for the same user keeps the pause; an explicit sign-in clears it", async () => {
    const t = setup();
    await t.engine.setSession(user());
    await t.engine.deleteCloudData();
    t.fc.calls.length = 0;
    await t.engine.setSession(user(), false);
    expect(t.sync.paused).toBe(true);
    expect(t.fc.calls).toEqual([]);
    await t.engine.signIn("a@b.co", "secret1");
    expect(t.sync.paused).toBe(false);
    expect(t.ops()).toContain("upsert:students");
  });

  it("a cached class deleted elsewhere clears the mapping and pauses; resume starts fresh", async () => {
    const t = setup();
    await t.engine.setSession(user());
    t.fc.classes.clear();
    t.profiles = [{ ...t.profiles[0], xp: 5 }, t.profiles[1]];
    t.fc.calls.length = 0;
    await t.engine.pushNow();
    expect(t.ops()).toEqual(["select:classes"]);
    expect(t.sync).toMatchObject({ classId: null, remoteIds: {}, pushed: {}, deleted: [], settingsHash: null, paused: true, status: "idle", error: null });
    await t.engine.pushNow();
    expect(t.ops()).toEqual(["select:classes"]);
    await t.engine.pushNow({ resume: true });
    expect(t.ops()).toEqual(expect.arrayContaining(["insert:classes", "upsert:students", "upsert:teacher_settings"]));
    expect(t.sync.classId).toBe("class-2");
  });

  it("a class check error is a normal failure with retry", async () => {
    jest.useFakeTimers();
    const t = setup();
    await t.engine.setSession(user());
    t.fc.hooks.push((c) => (c.table === "classes" ? { data: null, error: { message: "offline" } } : undefined));
    await t.engine.pushNow();
    expect(t.sync).toMatchObject({ status: "error", classId: "class-1", paused: false });
    t.engine.dispose();
  });

  it("delete cloud data removes teacher_settings and resets settingsHash", async () => {
    const t = setup();
    await t.engine.setSession(user());
    expect(t.sync.settingsHash).not.toBeNull();
    t.fc.calls.length = 0;
    await t.engine.deleteCloudData();
    expect(t.fc.calls.filter((c) => c.op === "delete").map((c) => [c.table, c.filters])).toEqual([
      ["classes", [["eq", "teacher_id", "u1"]]], ["teacher_settings", [["eq", "teacher_id", "u1"]]],
    ]);
    expect(t.sync.settingsHash).toBeNull();
    await t.engine.pushNow({ resume: true });
    expect(t.ops()).toContain("upsert:teacher_settings");
  });
});
