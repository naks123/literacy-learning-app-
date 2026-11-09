import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { lastSpeechEndedAt } from "../lib/audio/audio";
import { uuid } from "../lib/progress/id";
import { localDate } from "../lib/progress/metrics";
import type { Activity, AttemptEvent, LevelChange, SessionEvent, TargetKind } from "../lib/progress/types";
import { useProfiles } from "./profiles";

// Append-only progress log: every answer, every session, every level change.
// Kept on the device and flagged `synced` once uploaded (see src/lib/sync).

const MAX_ATTEMPTS = 20000; // oldest synced attempts are dropped past this

interface EventsState {
  attempts: AttemptEvent[];
  sessions: SessionEvent[];
  levelChanges: LevelChange[];
  add: (p: Partial<Pick<EventsState, "attempts" | "sessions" | "levelChanges">>) => void;
  patchSession: (id: string, fn: (s: SessionEvent) => Partial<SessionEvent>) => void;
  markSynced: (ids: { attempts?: string[]; sessions?: string[]; levelChanges?: string[] }) => void;
  removeStudent: (studentId: string) => void;
}

export const useEvents = create<EventsState>()(
  persist(
    (set, get) => ({
      attempts: [], sessions: [], levelChanges: [],
      add: (p) => {
        let attempts = p.attempts ? [...get().attempts, ...p.attempts] : get().attempts;
        if (attempts.length > MAX_ATTEMPTS) {
          const extra = attempts.length - MAX_ATTEMPTS;
          let dropped = 0;
          attempts = attempts.filter((a) => (dropped < extra && a.synced ? (dropped++, false) : true));
        }
        set({
          attempts,
          sessions: p.sessions ? [...get().sessions, ...p.sessions] : get().sessions,
          levelChanges: p.levelChanges ? [...get().levelChanges, ...p.levelChanges] : get().levelChanges,
        });
      },
      patchSession: (id, fn) => set({ sessions: get().sessions.map((s) => (s.id === id ? { ...s, ...fn(s), synced: false } : s)) }),
      markSynced: (ids) => {
        const mark = <T extends { id: string; synced?: boolean }>(list: T[], done?: string[]) => {
          if (!done?.length) return list;
          const d = new Set(done);
          return list.map((x) => (d.has(x.id) ? { ...x, synced: true } : x));
        };
        set({ attempts: mark(get().attempts, ids.attempts), sessions: mark(get().sessions, ids.sessions), levelChanges: mark(get().levelChanges, ids.levelChanges) });
      },
      removeStudent: (studentId) => set({
        attempts: get().attempts.filter((a) => a.studentId !== studentId),
        sessions: get().sessions.filter((s) => s.studentId !== studentId),
        levelChanges: get().levelChanges.filter((l) => l.studentId !== studentId),
      }),
    }),
    { name: "readnest-events", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

// ---------- logging API used by screens and games ----------
let current: { id: string; studentId: string; lesson: number } | null = null;
let promptAt = 0;

/** Call when a lesson starts. Returns the session id. */
export function startSession(lesson: number): string | null {
  const studentId = useProfiles.getState().activeId;
  if (!studentId) return null;
  const s: SessionEvent = { id: uuid(), studentId, lesson, startedAt: Date.now(), completed: false };
  current = { id: s.id, studentId, lesson };
  useEvents.getState().add({ sessions: [s] });
  return s.id;
}

/** Call when a lesson ends or the child leaves it. */
export function endSession(completed: boolean) {
  if (!current) return;
  const id = current.id;
  useEvents.getState().patchSession(id, (s) => ({ endedAt: Date.now(), completed: s.completed || completed }));
  if (!completed) current = null;
}

/** Call whenever a new question is asked, so response time can be measured. */
export function markPrompt() { promptAt = Date.now(); }

/** Log one answer. `attempt` is 1 for the first try on this item. */
export function logAttempt(a: { activity: Activity; target: string; targetKind: TargetKind; correct: boolean; attempt: number }) {
  if (!current) return;
  const now = Date.now();
  const from = Math.max(promptAt, lastSpeechEndedAt());
  useEvents.getState().add({ attempts: [{
    id: uuid(), studentId: current.studentId, sessionId: current.id, lesson: current.lesson, at: now,
    activity: a.activity, target: a.target.toLowerCase(), targetKind: a.targetKind, correct: a.correct, attempt: a.attempt,
    responseMs: from ? Math.max(0, now - from) : 0,
  }] });
}

/** Log a lesson change made by a teacher or by the reading check. */
export function logLevelChange(studentId: string, from: number, to: number, by: LevelChange["by"], note?: string) {
  if (from === to) return;
  useEvents.getState().add({ levelChanges: [{ id: uuid(), studentId, at: Date.now(), from, to, by, note }] });
}

/** All events for one student. */
export function eventsFor(studentId: string, st: Pick<EventsState, "attempts" | "sessions" | "levelChanges"> = useEvents.getState()) {
  return {
    attempts: st.attempts.filter((a) => a.studentId === studentId),
    sessions: st.sessions.filter((s) => s.studentId === studentId),
    levelChanges: st.levelChanges.filter((l) => l.studentId === studentId),
  };
}

/** Days a student played: session days plus older days recorded before the event log existed. */
export function daysFor(p: { id: string; daysPlayed: string[] }, st: Pick<EventsState, "sessions"> = useEvents.getState()): string[] {
  const fromSessions = st.sessions.filter((s) => s.studentId === p.id).map((s) => localDate(s.startedAt));
  return [...new Set([...p.daysPlayed, ...fromSessions])].sort();
}

/** How many of this week's school days (Mon to Fri) the student played. */
export function schoolDaysThisWeek(days: string[], now = Date.now()): number {
  const today = new Date(now);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const week = new Set(Array.from({ length: 5 }, (_, i) => localDate(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i).getTime())));
  return days.filter((d) => week.has(d)).length;
}
