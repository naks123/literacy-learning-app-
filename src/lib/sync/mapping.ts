import { z } from "zod";
import { migrateProfile, type GameKey, type Profile, type Skill } from "../../store/profiles";

export interface StudentRow { id: string; class_id: string; code: string; age_band: number | null; current_lesson: number; placement_lesson: number | null; xp: number; created_at: string }
export interface LessonProgressRow { student_id: string; lesson: number; completed: boolean; completed_on: string | null; star_hear_it: boolean; star_trace: boolean; star_bubbles: boolean }
export interface SkillMasteryRow { student_id: string; skill: Skill; attempts: number; first_try: number }
export interface HeartWordRow { student_id: string; word_id: string; reads: number }
export interface PlayDayRow { student_id: string; day: string }
export type EventKind = "item" | "game_complete" | "lesson_complete" | "lesson_moved" | "placement";
export interface AttemptEventRow { id: string; student_id: string; occurred_at: string; kind: EventKind; skill: Skill | null; game: GameKey | null; lesson: number | null; first_try: boolean | null }
export interface StudentRows { student: StudentRow; lessons: LessonProgressRow[]; skills: SkillMasteryRow[]; heartWords: HeartWordRow[]; days: PlayDayRow[] }

/** Outbox event: like AttemptEventRow but keyed by the local profile id and epoch ms. */
export interface QueuedEvent { id: string; localId: string; at: number; kind: EventKind; skill: Skill | null; game: GameKey | null; lesson: number | null; firstTry: boolean | null }

/** Shape returned by the nested roster select; validated with zod before use. */
export interface RemoteStudent extends StudentRow { updated_at: string; lesson_progress: Omit<LessonProgressRow, "student_id">[]; skill_mastery: Omit<SkillMasteryRow, "student_id">[]; heart_word_reads: Omit<HeartWordRow, "student_id">[]; play_days: { day: string }[] }

export const SKILLS: Skill[] = ["letterSounds", "blending", "handwriting", "spelling", "sentences", "heartWords"];
export const GAMES: GameKey[] = ["hearIt", "trace", "bubbles"];
/** Synced student ID: at most 2 letters then digits, 1 to 8 chars (S001, JD, 12). Matches the SQL CHECK. */
export const CODE_RE = /^(?=.{1,8}$)[A-Z]{0,2}[0-9]{0,6}$/;
const WORD_RE = /^HW-[0-9]{1,4}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const SELECT_ROSTER =
  "id, class_id, code, age_band, current_lesson, placement_lesson, xp, created_at, updated_at, " +
  "lesson_progress(lesson, completed, completed_on, star_hear_it, star_trace, star_bubbles), " +
  "skill_mastery(skill, attempts, first_try), heart_word_reads(word_id, reads), play_days(day)";

export function newUuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === "x" ? r : (r & 3) | 8).toString(16);
  });
}

export const isDay = (s: unknown): s is string => typeof s === "string" && DAY_RE.test(s) && !Number.isNaN(Date.parse(s));
const int = (n: unknown, lo: number, hi = Number.MAX_SAFE_INTEGER) => {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : lo;
  return Math.min(hi, Math.max(lo, v));
};
const isLesson = (n: number) => Number.isInteger(n) && n >= 1 && n <= 128;
const lessonOrNull = (n: unknown) => (typeof n === "number" && isLesson(Math.round(n)) ? Math.round(n) : null);

/** Lessons that get a lesson_progress row: completed or with any star. Sorted ascending. */
export function syncedLessons(p: Profile): number[] {
  const set = new Set<number>();
  for (const l of p.completed ?? []) if (isLesson(l)) set.add(l);
  for (const [k, v] of Object.entries(p.stars ?? {})) { const l = Number(k); if (isLesson(l) && (v ?? []).length > 0) set.add(l); }
  return [...set].sort((a, b) => a - b);
}

/**
 * The code that is uploaded. A local code that could hold a name (EMMA) is reduced to its first two
 * letters plus its digits (max 6): EMMA -> EM, SAM12 -> SA12. Empty result -> S000. The local code is unchanged.
 */
export function syncCode(code: unknown): string {
  if (typeof code !== "string") return "S000";
  if (CODE_RE.test(code)) return code;
  const up = code.toUpperCase();
  const reduced = (up.match(/[A-Z]/g) ?? []).slice(0, 2).join("") + (up.match(/[0-9]/g) ?? []).slice(0, 6).join("");
  return CODE_RE.test(reduced) ? reduced : "S000";
}

export function profileToRows(p: Profile, studentId: string, classId: string): StudentRows {
  const ageBand = typeof p.ageBand === "number" && p.ageBand >= 4 && p.ageBand <= 7 ? Math.round(p.ageBand) : null;
  const student: StudentRow = {
    id: studentId, class_id: classId,
    code: syncCode(p.code),
    age_band: ageBand, current_lesson: int(p.currentLesson, 1, 128), placement_lesson: lessonOrNull(p.placementLesson),
    xp: int(p.xp, 0), created_at: new Date(typeof p.createdAt === "number" && Number.isFinite(p.createdAt) ? p.createdAt : 0).toISOString(),
  };
  const done = new Set((p.completed ?? []).filter(isLesson));
  const dates = p.lessonDates ?? {};
  const lessons = syncedLessons(p).map((lesson): LessonProgressRow => {
    const st = p.stars?.[lesson] ?? [];
    const d = dates[lesson];
    return {
      student_id: studentId, lesson, completed: done.has(lesson), completed_on: isDay(d) ? d : null,
      star_hear_it: st.includes("hearIt"), star_trace: st.includes("trace"), star_bubbles: st.includes("bubbles"),
    };
  });
  const skills = SKILLS.map((skill): SkillMasteryRow => {
    const s = p.skills?.[skill];
    const attempts = int(s?.attempts, 0);
    return { student_id: studentId, skill, attempts, first_try: int(s?.firstTry, 0, attempts) };
  });
  const heartWords = Object.entries(p.heartReads ?? {})
    .filter(([w]) => WORD_RE.test(w)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([word_id, reads]): HeartWordRow => ({ student_id: studentId, word_id, reads: int(reads, 0) }));
  const days = [...new Set((p.daysPlayed ?? []).filter(isDay))].sort().map((day): PlayDayRow => ({ student_id: studentId, day }));
  return { student, lessons, skills, heartWords, days };
}

/** Stable string over synced fields only. */
export function profileHash(p: Profile): string {
  const r = profileToRows(p, "", "");
  const { id: _i, class_id: _c, ...student } = r.student;
  return JSON.stringify({
    s: [student.code, student.age_band, student.current_lesson, student.placement_lesson, student.xp, student.created_at],
    l: r.lessons.map((x) => [x.lesson, x.completed, x.completed_on, x.star_hear_it, x.star_trace, x.star_bubbles]),
    k: r.skills.map((x) => [x.skill, x.attempts, x.first_try]),
    h: r.heartWords.map((x) => [x.word_id, x.reads]),
    d: r.days.map((x) => x.day),
  });
}

export function diffEvents(prev: Profile[], next: Profile[], now: number, makeId: () => string = newUuid): QueuedEvent[] {
  if (prev === next) return [];
  const out: QueuedEvent[] = [];
  const before = new Map(prev.map((p) => [p.id, p]));
  for (const n of next) {
    const o = before.get(n.id);
    if (!o || o === n) continue;
    const ev = (kind: EventKind, x: Partial<Pick<QueuedEvent, "skill" | "game" | "lesson" | "firstTry">>) =>
      out.push({ id: makeId(), localId: n.id, at: now, kind, skill: x.skill ?? null, game: x.game ?? null, lesson: x.lesson ?? null, firstTry: x.firstTry ?? null });
    for (const skill of SKILLS) {
      const a = o.skills?.[skill], b = n.skills?.[skill];
      if (!b) continue;
      const dA = (b.attempts ?? 0) - (a?.attempts ?? 0);
      if (dA <= 0) continue;
      let dF = Math.max(0, Math.min(dA, (b.firstTry ?? 0) - (a?.firstTry ?? 0)));
      for (let i = 0; i < Math.min(dA, 50); i++) { ev("item", { skill, firstTry: dF > 0 }); if (dF > 0) dF--; }
    }
    if (o.stars !== n.stars) {
      for (const [k, games] of Object.entries(n.stars ?? {})) {
        const lesson = lessonOrNull(Number(k));
        if (lesson === null) continue;
        const had = o.stars?.[lesson] ?? [];
        for (const game of games ?? []) if (!had.includes(game) && GAMES.includes(game)) ev("game_complete", { lesson, game });
      }
    }
    let newDate = false;
    if (o.lessonDates !== n.lessonDates) {
      for (const k of Object.keys(n.lessonDates ?? {})) {
        if (o.lessonDates && k in o.lessonDates) continue;
        newDate = true;
        const lesson = lessonOrNull(Number(k));
        if (lesson !== null) ev("lesson_complete", { lesson });
      }
    }
    const placed = n.placementLesson !== o.placementLesson && typeof n.placementLesson === "number";
    if (placed) { const lesson = lessonOrNull(n.placementLesson); if (lesson !== null) ev("placement", { lesson }); }
    if (n.currentLesson !== o.currentLesson && !newDate && !placed) {
      const lesson = lessonOrNull(n.currentLesson);
      if (lesson !== null) ev("lesson_moved", { lesson });
    }
  }
  return out;
}

export function eventToRow(e: QueuedEvent, studentId: string): AttemptEventRow {
  return {
    id: e.id, student_id: studentId, occurred_at: new Date(e.at).toISOString(), kind: e.kind,
    skill: e.skill && SKILLS.includes(e.skill) ? e.skill : null, game: e.game && GAMES.includes(e.game) ? e.game : null,
    lesson: lessonOrNull(e.lesson), first_try: typeof e.firstTry === "boolean" ? e.firstTry : null,
  };
}

const small = z.coerce.number().int();
const lessonZ = z.object({
  lesson: small.min(1).max(128), completed: z.boolean(), completed_on: z.string().nullable(),
  star_hear_it: z.boolean(), star_trace: z.boolean(), star_bubbles: z.boolean(),
});
const skillZ = z.object({ skill: z.enum(["letterSounds", "blending", "handwriting", "spelling", "sentences", "heartWords"]), attempts: small.min(0), first_try: small.min(0) });
const wordZ = z.object({ word_id: z.string().regex(WORD_RE), reads: small.min(0) });
const dayZ = z.object({ day: z.string() });
const studentZ = z.object({
  id: z.string().min(1), class_id: z.string().min(1), code: z.string().regex(CODE_RE),
  age_band: small.min(4).max(7).nullable(), current_lesson: small.min(1).max(128), placement_lesson: small.min(1).max(128).nullable(),
  xp: small.min(0), created_at: z.string(), updated_at: z.string(),
  lesson_progress: z.array(z.unknown()).nullable().optional(), skill_mastery: z.array(z.unknown()).nullable().optional(),
  heart_word_reads: z.array(z.unknown()).nullable().optional(), play_days: z.array(z.unknown()).nullable().optional(),
});
function keep<T>(schema: z.ZodType<T>, arr: unknown[] | null | undefined): T[] {
  const out: T[] = [];
  for (const x of arr ?? []) { const r = schema.safeParse(x); if (r.success) out.push(r.data); }
  return out;
}

/** Validates the roster select. Invalid rows are dropped, never thrown. */
export function parseRemoteStudents(data: unknown): RemoteStudent[] {
  if (!Array.isArray(data)) return [];
  const out: RemoteStudent[] = [];
  for (const raw of data) {
    const r = studentZ.safeParse(raw);
    if (!r.success) continue;
    const { lesson_progress, skill_mastery, heart_word_reads, play_days, ...s } = r.data;
    out.push({
      ...s,
      lesson_progress: keep(lessonZ, lesson_progress).map((l) => ({ ...l, completed_on: isDay(l.completed_on) ? l.completed_on.slice(0, 10) : null })),
      skill_mastery: keep(skillZ, skill_mastery).map((k) => ({ ...k, first_try: Math.min(k.first_try, k.attempts) })),
      heart_word_reads: keep(wordZ, heart_word_reads),
      play_days: keep(dayZ, play_days).map((d) => ({ day: d.day.slice(0, 10) })).filter((d) => isDay(d.day)),
    });
  }
  return out;
}

export function remoteToProfile(r: RemoteStudent, localId: string, nickname: string): Profile {
  const completed: number[] = [];
  const stars: Record<number, GameKey[]> = {};
  const lessonDates: Record<number, string> = {};
  for (const l of [...r.lesson_progress].sort((a, b) => a.lesson - b.lesson)) {
    if (l.completed) completed.push(l.lesson);
    const g: GameKey[] = [];
    if (l.star_hear_it) g.push("hearIt");
    if (l.star_trace) g.push("trace");
    if (l.star_bubbles) g.push("bubbles");
    if (g.length) stars[l.lesson] = g;
    if (l.completed_on && isDay(l.completed_on)) lessonDates[l.lesson] = l.completed_on;
  }
  const skills = Object.fromEntries(SKILLS.map((s) => [s, { attempts: 0, firstTry: 0 }])) as Profile["skills"];
  for (const k of r.skill_mastery) skills[k.skill] = { attempts: k.attempts, firstTry: k.first_try };
  const heartReads: Record<string, number> = {};
  for (const w of r.heart_word_reads) heartReads[w.word_id] = w.reads;
  const created = Date.parse(r.created_at);
  const ab = r.age_band;
  // Cloud rows use the legacy schema; restore with the same v2 defaults as local persistence.
  return migrateProfile({
    id: localId, code: r.code, nickname, ageBand: ab === 4 || ab === 5 || ab === 6 || ab === 7 ? ab : null,
    currentLesson: r.current_lesson, xp: r.xp, completed, stars, heartReads,
    daysPlayed: [...new Set(r.play_days.map((d) => d.day))].sort(), skills, activity: [],
    placementLesson: r.placement_lesson, createdAt: Number.isNaN(created) ? Date.now() : created, lessonDates,
  });
}
