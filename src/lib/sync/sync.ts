import { Platform } from "react-native";
import { useAccount } from "../../store/account";
import { useEvents } from "../../store/events";
import { useProfiles, type Profile } from "../../store/profiles";
import type { AttemptEvent, LevelChange, SessionEvent } from "../progress/types";
import { supabase } from "./supabase";

// Local-first sync: everything is saved on the device first, then uploaded when online.
// Classroom wifi is unreliable, so failures just leave rows unsynced for the next try.

const BATCH = 500;
const iso = (ms: number) => new Date(ms).toISOString();
const ms = (s: string | null) => (s ? new Date(s).getTime() : undefined);
let running = false;

async function upsert(table: string, rows: object[]) {
  for (let i = 0; i < rows.length; i += BATCH) {
    const { error } = await supabase!.from(table).upsert(rows.slice(i, i + BATCH), { onConflict: "id" });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

const studentRow = (p: Profile, classId: string) => ({
  id: p.id, class_id: classId, code: p.code, nickname: p.nickname, current_lesson: p.currentLesson,
  placement_lesson: p.placementLesson, completed: p.completed, updated_at: new Date().toISOString(),
});

/** Upload unsynced data, then pull anything new from other devices in the same class. */
export async function syncNow(): Promise<void> {
  const acct = useAccount.getState();
  if (!supabase) { acct.set({ status: "off" }); return; }
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session || !acct.classId) { acct.set({ status: "off" }); return; }
  if (running) return;
  running = true;
  acct.set({ status: "syncing", error: null });
  const classId = acct.classId;
  try {
    // 1. Students (roster) first, since everything else points at them.
    const profiles = useProfiles.getState();
    for (const p of profiles.profiles) if (!p.classId) profiles.update(p.id, () => ({ classId }));
    await upsert("students", useProfiles.getState().profiles.filter((p) => p.classId === classId).map((p) => studentRow(p, classId)));

    // 2. Unsynced events, in dependency order.
    const ev = useEvents.getState();
    const mine = new Set(useProfiles.getState().profiles.filter((p) => p.classId === classId).map((p) => p.id));
    const sessions = ev.sessions.filter((s) => !s.synced && mine.has(s.studentId));
    const attempts = ev.attempts.filter((a) => !a.synced && mine.has(a.studentId));
    const levels = ev.levelChanges.filter((l) => !l.synced && mine.has(l.studentId));
    await upsert("sessions", sessions.map((s) => ({ id: s.id, student_id: s.studentId, lesson: s.lesson, started_at: iso(s.startedAt), ended_at: s.endedAt ? iso(s.endedAt) : null, completed: s.completed })));
    await upsert("attempts", attempts.map((a) => ({ id: a.id, student_id: a.studentId, session_id: a.sessionId, at: iso(a.at), activity: a.activity, lesson: a.lesson, target: a.target, target_kind: a.targetKind, correct: a.correct, attempt: a.attempt, response_ms: Math.round(a.responseMs) })));
    await upsert("level_changes", levels.map((l) => ({ id: l.id, student_id: l.studentId, at: iso(l.at), from_lesson: l.from, to_lesson: l.to, by: l.by, note: l.note ?? null })));
    useEvents.getState().markSynced({ sessions: sessions.map((s) => s.id), attempts: attempts.map((a) => a.id), levelChanges: levels.map((l) => l.id) });

    // 3. Pull the class: students made on other devices, and their events.
    await pull(classId);
    useAccount.getState().set({ status: "idle", lastSyncAt: Date.now() });
  } catch (e) {
    useAccount.getState().set({ status: "error", error: e instanceof Error ? e.message : String(e) });
  } finally {
    running = false;
  }
}

async function pull(classId: string) {
  const since = useAccount.getState().lastPullAt;
  const sinceIso = since ? iso(since - 10 * 60e3) : iso(0); // small overlap for clock drift
  const started = Date.now();
  const { data: students, error } = await supabase!.from("students").select("*").eq("class_id", classId);
  if (error) throw new Error(`students: ${error.message}`);
  const prof = useProfiles.getState();
  const local = new Map(prof.profiles.map((p) => [p.id, p]));
  for (const s of students ?? []) {
    const l = local.get(s.id);
    if (!l) prof.adopt({ id: s.id, code: s.code, nickname: s.nickname, currentLesson: s.current_lesson, placementLesson: s.placement_lesson, completed: s.completed ?? [], classId });
    else if (new Date(s.updated_at).getTime() > (l.updatedAt ?? 0) && s.current_lesson !== l.currentLesson) {
      // Another device moved this student (for example, a teacher set the level there).
      prof.update(l.id, () => ({ currentLesson: s.current_lesson, completed: [...new Set([...l.completed, ...(s.completed ?? [])])] }));
    }
  }
  const ids = (students ?? []).map((s) => s.id);
  if (!ids.length) { useAccount.getState().set({ lastPullAt: started }); return; }
  const ev = useEvents.getState();
  const have = { s: new Set(ev.sessions.map((x) => x.id)), a: new Set(ev.attempts.map((x) => x.id)), l: new Set(ev.levelChanges.map((x) => x.id)) };
  const [ss, aa, ll] = await Promise.all([
    supabase!.from("sessions").select("*").in("student_id", ids).gte("started_at", sinceIso),
    supabase!.from("attempts").select("*").in("student_id", ids).gte("at", sinceIso).limit(20000),
    supabase!.from("level_changes").select("*").in("student_id", ids).gte("at", sinceIso),
  ]);
  for (const r of [ss, aa, ll]) if (r.error) throw new Error(r.error.message);
  ev.add({
    sessions: (ss.data ?? []).filter((r) => !have.s.has(r.id)).map((r): SessionEvent => ({ id: r.id, studentId: r.student_id, lesson: r.lesson, startedAt: ms(r.started_at)!, endedAt: ms(r.ended_at), completed: r.completed, synced: true })),
    attempts: (aa.data ?? []).filter((r) => !have.a.has(r.id)).map((r): AttemptEvent => ({ id: r.id, studentId: r.student_id, sessionId: r.session_id, at: ms(r.at)!, activity: r.activity, lesson: r.lesson, target: r.target, targetKind: r.target_kind, correct: r.correct, attempt: r.attempt, responseMs: r.response_ms, synced: true })),
    levelChanges: (ll.data ?? []).filter((r) => !have.l.has(r.id)).map((r): LevelChange => ({ id: r.id, studentId: r.student_id, at: ms(r.at)!, from: r.from_lesson, to: r.to_lesson, by: r.by, note: r.note ?? undefined, synced: true })),
  });
  useAccount.getState().set({ lastPullAt: started });
}

/** Delete a student everywhere (device and server). */
export async function deleteStudentRemote(id: string) {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (data.session) await supabase.from("students").delete().eq("id", id);
}

let started = false;
/** Sync every minute, when the browser comes back online, and right away. */
export function startAutoSync() {
  if (started || !supabase) return;
  started = true;
  void syncNow();
  setInterval(() => void syncNow(), 60e3);
  if (Platform.OS === "web") {
    const w = globalThis as unknown as { addEventListener?: (t: string, f: () => void) => void };
    w.addEventListener?.("online", () => void syncNow());
  }
}
