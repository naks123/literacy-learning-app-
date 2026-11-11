import { supabase } from "../supabase";
import { nicknameOptions, useProfiles, type Profile } from "../../store/profiles";
import { useSettings } from "../../store/settings";
import { useSync, type SyncState } from "../../store/sync";
import {
  SELECT_ROSTER, diffEvents, eventToRow, newUuid, parseRemoteStudents, profileHash, profileToRows, remoteToProfile,
  type RemoteStudent,
} from "./mapping";

// Minimal structural view of the Supabase client, so tests can pass a hand-written fake.
export interface DbResult { data: unknown; error: { message: string } | null }
export interface DbQuery extends PromiseLike<DbResult> {
  select(columns?: string): DbQuery;
  order(column: string, opts?: { ascending?: boolean }): DbQuery;
  limit(n: number): DbQuery;
  eq(column: string, value: unknown): DbQuery;
  in(column: string, values: unknown[]): DbQuery;
  not(column: string, op: string, value: string): DbQuery;
  single(): PromiseLike<DbResult>;
  maybeSingle(): PromiseLike<DbResult>;
}
export interface DbTable {
  select(columns?: string): DbQuery;
  insert(values: unknown): DbQuery;
  upsert(values: unknown, opts?: { onConflict?: string; ignoreDuplicates?: boolean }): DbQuery;
  delete(): DbQuery;
}
export interface AuthSession { user: { id: string; email?: string | null } }
export interface AuthResult { data: { session: AuthSession | null } | null; error: { message: string } | null }
export interface EngineClient {
  from(table: string): DbTable;
  auth: {
    getSession(): Promise<{ data: { session: AuthSession | null } }>;
    onAuthStateChange(cb: (event: string, session: AuthSession | null) => void): { data: { subscription: { unsubscribe(): void } } };
    signInWithPassword(c: { email: string; password: string }): Promise<AuthResult>;
    signUp(c: { email: string; password: string }): Promise<AuthResult>;
    signOut(): Promise<{ error: { message: string } | null }>;
  };
}

export interface SyncedSettings { soundOn: boolean; slowVoice: boolean; calmMode: boolean; playfulVoice: boolean }
export const settingsHashOf = (s: SyncedSettings) => JSON.stringify([!!s.soundOn, !!s.slowVoice, !!s.calmMode, !!s.playfulVoice]);

export interface EngineDeps {
  client: EngineClient;
  getProfiles: () => Profile[];
  addProfile: (p: Profile) => void;
  isHydrated: () => boolean;
  getSync: () => SyncState;
  patchSync: (p: Partial<SyncState>) => void;
  resetSync: (ownerId: string | null) => void;
  getSettings: () => SyncedSettings;
  applySettings: (s: SyncedSettings) => void;
  now: () => number;
  debounceMs?: number;
}

export const MSG_OFFLINE = "Could not reach the cloud. Your readers are safe on this device.";
const CHUNK = 500;
const EVENT_BATCH = 200;
const RETRY_BASE = 30_000;
const RETRY_MAX = 300_000;

export function friendlyAuthError(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "That email and password did not match. Try again.";
  if (m.includes("not confirmed")) return "Check your email and tap the link to finish signing up.";
  if (m.includes("already registered") || m.includes("already exists")) return "That email already has an account. Try signing in.";
  if (m.includes("password")) return "Use a longer password, at least 6 characters.";
  if (m.includes("email")) return "Check the email address and try again.";
  if (m.includes("rate") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  if (m.includes("fetch") || m.includes("network")) return MSG_OFFLINE;
  return "Something got stuck. Try again in a moment.";
}

class DbError extends Error {}
async function run(q: PromiseLike<DbResult>): Promise<unknown> {
  const { data, error } = await q;
  if (error) throw new DbError(error.message);
  return data;
}

export function createEngine(d: EngineDeps) {
  let userId: string | null = null;
  let running = false;
  let again = false;
  let failures = 0;
  let debounce: ReturnType<typeof setTimeout> | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let pulledFor: string | null = null;
  const debounceMs = d.debounceMs ?? 3000;

  const clearTimers = () => {
    if (debounce) clearTimeout(debounce);
    if (retry) clearTimeout(retry);
    debounce = retry = null;
  };
  const schedule = (ms = debounceMs) => {
    if (!userId) return;
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => { debounce = null; void pushNow(); }, ms);
  };

  async function upsertChunks(table: string, rows: unknown[], onConflict: string, ignoreDuplicates = false) {
    for (let i = 0; i < rows.length; i += CHUNK) {
      await run(d.client.from(table).upsert(rows.slice(i, i + CHUNK), { onConflict, ignoreDuplicates }));
    }
  }

  async function ensureClass(): Promise<string> {
    const have = d.getSync().classId;
    if (have) return have;
    const rows = (await run(d.client.from("classes").select("id").order("created_at", { ascending: true }).limit(1))) as { id: string }[] | null;
    let id = rows?.[0]?.id;
    if (!id) id = ((await run(d.client.from("classes").insert({ code: "CLASS1" }).select("id").single())) as { id: string }).id;
    d.patchSync({ classId: id });
    return id;
  }

  async function cycle(owner: string) {
    const classId = await ensureClass();
    const profiles = d.getProfiles();
    const local = new Set(profiles.map((p) => p.id));

    // Deletes: only when hydrated (checked by caller) and the owner still matches.
    const s0 = d.getSync();
    const gone = Object.keys(s0.remoteIds).filter((id) => !local.has(id));
    if (gone.length) {
      await run(d.client.from("students").delete().in("id", gone.map((id) => s0.remoteIds[id])));
      const s = d.getSync();
      const remoteIds = { ...s.remoteIds }, pushed = { ...s.pushed };
      for (const id of gone) { delete remoteIds[id]; delete pushed[id]; }
      d.patchSync({ remoteIds, pushed, outbox: s.outbox.filter((e) => !gone.includes(e.localId)) });
    }

    // Dirty profiles.
    const s1 = d.getSync();
    const dirty = profiles.map((p) => ({ p, hash: profileHash(p) })).filter((x) => s1.pushed[x.p.id] !== x.hash);
    if (dirty.length) {
      const remoteIds = { ...s1.remoteIds };
      let added = false;
      for (const { p } of dirty) if (!remoteIds[p.id]) { remoteIds[p.id] = newUuid(); added = true; }
      if (added) d.patchSync({ remoteIds });
      const all = dirty.map(({ p }) => profileToRows(p, remoteIds[p.id], classId));
      await upsertChunks("students", all.map((r) => r.student), "id");
      await upsertChunks("lesson_progress", all.flatMap((r) => r.lessons), "student_id,lesson");
      await upsertChunks("skill_mastery", all.flatMap((r) => r.skills), "student_id,skill");
      await upsertChunks("heart_word_reads", all.flatMap((r) => r.heartWords), "student_id,word_id");
      await upsertChunks("play_days", all.flatMap((r) => r.days), "student_id,day", true);
      for (const r of all) {
        const q = d.client.from("lesson_progress").delete().eq("student_id", r.student.id);
        await run(r.lessons.length ? q.not("lesson", "in", `(${r.lessons.map((l) => l.lesson).join(",")})`) : q);
      }
      if (userId !== owner) return;
      const pushed = { ...d.getSync().pushed };
      for (const { p, hash } of dirty) pushed[p.id] = hash;
      d.patchSync({ pushed });
    }

    // Events.
    const s2 = d.getSync();
    const batch = s2.outbox.slice(0, EVENT_BATCH);
    if (batch.length) {
      const send = batch.filter((e) => local.has(e.localId) && s2.remoteIds[e.localId]);
      if (send.length) await upsertChunks("attempt_events", send.map((e) => eventToRow(e, s2.remoteIds[e.localId])), "id", true);
      const done = new Set(batch.map((e) => e.id));
      d.patchSync({ outbox: d.getSync().outbox.filter((e) => !done.has(e.id)) });
      if (d.getSync().outbox.length) again = true;
    }

    // Settings.
    const st = d.getSettings();
    const sh = settingsHashOf(st);
    if (sh !== d.getSync().settingsHash) {
      await run(d.client.from("teacher_settings").upsert(
        { teacher_id: owner, sound_on: !!st.soundOn, slow_voice: !!st.slowVoice, calm_mode: !!st.calmMode, playful_voice: !!st.playfulVoice },
        { onConflict: "teacher_id" },
      ));
      d.patchSync({ settingsHash: sh });
    }
  }

  async function pushNow(opts?: { resume?: boolean }): Promise<void> {
    try {
      if (!userId || !d.isHydrated()) return;
      if (opts?.resume && d.getSync().paused) d.patchSync({ paused: false });
      if (d.getSync().paused) return;
      if (running) { again = true; return; }
      running = true;
      const owner = userId;
      if (debounce) { clearTimeout(debounce); debounce = null; }
      d.patchSync({ status: "syncing" });
      try {
        await cycle(owner);
        failures = 0;
        if (retry) { clearTimeout(retry); retry = null; }
        if (userId === owner) d.patchSync({ status: "idle", error: null, lastSyncedAt: d.now() });
      } catch {
        if (userId === owner) {
          d.patchSync({ status: "error", error: MSG_OFFLINE });
          const wait = Math.min(RETRY_BASE * 2 ** failures, RETRY_MAX);
          failures++;
          if (retry) clearTimeout(retry);
          retry = setTimeout(() => { retry = null; void pushNow(); }, wait);
        }
        again = false;
      } finally {
        running = false;
      }
      if (again) { again = false; await pushNow(); }
    } catch {
      // never throws
    }
  }

  async function pullSettings(owner: string) {
    if (pulledFor === owner) return;
    pulledFor = owner;
    try {
      const row = (await run(d.client.from("teacher_settings").select("sound_on, slow_voice, calm_mode, playful_voice").eq("teacher_id", owner).maybeSingle())) as
        { sound_on: unknown; slow_voice: unknown; calm_mode: unknown; playful_voice: unknown } | null;
      if (!row) return;
      const s: SyncedSettings = { soundOn: row.sound_on === true, slowVoice: row.slow_voice === true, calmMode: row.calm_mode === true, playfulVoice: row.playful_voice === true };
      d.applySettings(s);
      d.patchSync({ settingsHash: settingsHashOf(s) });
    } catch {
      pulledFor = null;
    }
  }

  /** Applies an auth session. `signedIn` is true for a fresh SIGNED_IN event (pull settings once, clear pause). */
  async function setSession(session: AuthSession | null, signedIn = false): Promise<void> {
    if (!session) {
      clearTimers();
      userId = null;
      pulledFor = null;
      d.patchSync({ status: "signedOut", email: null, error: null });
      return;
    }
    const id = session.user.id;
    if (d.getSync().ownerId !== id) d.resetSync(id);
    const fresh = userId !== id;
    userId = id;
    d.patchSync({ status: d.getSync().status === "syncing" ? "syncing" : "idle", email: session.user.email ?? null });
    if (signedIn) {
      if (d.getSync().paused) d.patchSync({ paused: false });
      await pullSettings(id);
    }
    if (fresh || signedIn) await pushNow();
  }

  function onProfiles(next: Profile[], prev: Profile[]) {
    if (!userId || !d.isHydrated() || next === prev) return;
    const events = diffEvents(prev, next, d.now());
    if (events.length) d.patchSync({ outbox: [...d.getSync().outbox, ...events] });
    schedule();
  }

  async function signIn(email: string, password: string): Promise<string | null> {
    try {
      const { data, error } = await d.client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return friendlyAuthError(error.message);
      if (data?.session) await setSession(data.session, true);
      return null;
    } catch {
      return MSG_OFFLINE;
    }
  }

  async function signUp(email: string, password: string): Promise<{ error: string | null; needsConfirm: boolean }> {
    try {
      const { data, error } = await d.client.auth.signUp({ email: email.trim(), password });
      if (error) return { error: friendlyAuthError(error.message), needsConfirm: false };
      if (!data?.session) return { error: null, needsConfirm: true };
      await setSession(data.session, true);
      return { error: null, needsConfirm: false };
    } catch {
      return { error: MSG_OFFLINE, needsConfirm: false };
    }
  }

  async function signOut(): Promise<void> {
    clearTimers();
    try { await d.client.auth.signOut(); } catch { /* local data stays */ }
    await setSession(null);
  }

  async function fetchRoster(): Promise<RemoteStudent[]> {
    const data = await run(d.client.from("students").select(SELECT_ROSTER).order("code"));
    return parseRemoteStudents(data);
  }

  function restoreStudent(r: RemoteStudent): string {
    const s = d.getSync();
    const profiles = d.getProfiles();
    const linked = Object.keys(s.remoteIds).find((lid) => s.remoteIds[lid] === r.id && profiles.some((p) => p.id === lid));
    if (linked) return linked;
    const t = d.now();
    const localId = `${t}-${Math.floor(Math.random() * 1e6)}`;
    const p = remoteToProfile(r, localId, nicknameOptions(t, 1)[0]);
    d.patchSync({ remoteIds: { ...s.remoteIds, [localId]: r.id }, pushed: { ...s.pushed, [localId]: profileHash(p) } });
    d.addProfile(p);
    return localId;
  }

  async function deleteCloudData(): Promise<string | null> {
    if (!userId) return "Sign in first, then try again.";
    try {
      clearTimers();
      await run(d.client.from("classes").delete().eq("teacher_id", userId));
      d.patchSync({ classId: null, remoteIds: {}, pushed: {}, outbox: [], paused: true, status: "idle", error: null });
      return null;
    } catch {
      return MSG_OFFLINE;
    }
  }

  return {
    pushNow, setSession, onProfiles, schedule, signIn, signUp, signOut, fetchRoster, restoreStudent, deleteCloudData,
    dispose: () => { clearTimers(); userId = null; },
    get userId() { return userId; },
  };
}

export type Engine = ReturnType<typeof createEngine>;

// ---- Module-level engine bound to the real client and stores ----

let engine: Engine | null = null;
let started = false;

function realEngine(): Engine | null {
  if (!supabase) return null;
  if (!engine) {
    engine = createEngine({
      client: supabase as unknown as EngineClient,
      getProfiles: () => useProfiles.getState().profiles,
      addProfile: (p) => useProfiles.setState((s) => ({ profiles: [...s.profiles, p] })),
      isHydrated: () => useProfiles.persist.hasHydrated() && useSync.persist.hasHydrated(),
      getSync: () => useSync.getState(),
      patchSync: (p) => useSync.getState().patch(p),
      resetSync: (o) => useSync.getState().resetFor(o),
      getSettings: () => useSettings.getState(),
      applySettings: (s) => useSettings.getState().set(s),
      now: () => Date.now(),
    });
  }
  return engine;
}

type Hydratable = { persist: { hasHydrated(): boolean; onFinishHydration(fn: () => void): () => void } };
const hydrated = (s: Hydratable) =>
  s.persist.hasHydrated() ? Promise.resolve() : new Promise<void>((res) => { const u = s.persist.onFinishHydration(() => { u(); res(); }); });

export function startSync(): void {
  if (started) return;
  started = true;
  const e = realEngine();
  if (!e || !supabase) { useSync.setState({ status: "off" }); return; }
  useSync.setState({ status: "signedOut" });
  const client = supabase as unknown as EngineClient;
  void (async () => {
    try {
      await Promise.all([hydrated(useProfiles), hydrated(useSync), hydrated(useSettings)]);
      useProfiles.subscribe((s, prev) => e.onProfiles(s.profiles, prev.profiles));
      let lastSettings = settingsHashOf(useSettings.getState());
      useSettings.subscribe((s) => { const h = settingsHashOf(s); if (h !== lastSettings) { lastSettings = h; e.schedule(); } });
      const { data } = await client.auth.getSession();
      await e.setSession(data.session);
      client.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT") void e.setSession(null);
        else if (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED")) {
          // Defer so we never call back into supabase-js inside its own auth lock.
          setTimeout(() => void e.setSession(session, event === "SIGNED_IN"), 0);
        }
      });
    } catch {
      useSync.setState({ status: "error", error: MSG_OFFLINE });
    }
  })();
}

const off = async () => {};
export const signIn = (email: string, password: string) => realEngine()?.signIn(email, password) ?? Promise.resolve<string | null>(MSG_OFFLINE);
export const signUp = (email: string, password: string) =>
  realEngine()?.signUp(email, password) ?? Promise.resolve({ error: MSG_OFFLINE as string | null, needsConfirm: false });
export const signOut = (): Promise<void> => realEngine()?.signOut() ?? off();
export const pushNow = (opts?: { resume?: boolean }): Promise<void> => realEngine()?.pushNow(opts) ?? off();
export const fetchRoster = (): Promise<RemoteStudent[]> => realEngine()?.fetchRoster() ?? Promise.resolve([]);
export function restoreStudent(r: RemoteStudent): string {
  const e = realEngine();
  if (e) return e.restoreStudent(r);
  const localId = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  useProfiles.setState((s) => ({ profiles: [...s.profiles, remoteToProfile(r, localId, nicknameOptions(Date.now(), 1)[0])] }));
  return localId;
}
export const deleteCloudData = (): Promise<string | null> => realEngine()?.deleteCloudData() ?? Promise.resolve(null);
