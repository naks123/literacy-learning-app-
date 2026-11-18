import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { lessonOutcome, type LessonOutcome, type Stars } from "../lib/progression/mastery";
import { resetItem, updateItem, type ItemId, type ItemStat } from "../lib/progression/review";
import { xpAtLessonStart, xpForLesson } from "../lib/progression/xp";
// NOTE: this file must never import src/store/settings.ts (settings imports profiles).

export type { ItemId, ItemStat } from "../lib/progression/review";
export type Skill = "letterSounds" | "blending" | "handwriting" | "spelling" | "sentences" | "heartWords";
export type GameKey = "hearIt" | "trace" | "bubbles";

export interface ActivityEntry { at: number; game: Skill; text: string }

/** One lesson's attempt history. `flagged`, `stars` and `missed` are optional extras (plan 2.4 superset). */
export interface LessonAttempt {
  tries: number;
  bestFirstTryPct: number;
  /** Advanced on the second try without mastery: the dashboard flags the lesson. */
  flagged?: boolean;
  /** Best stars earned (from the first-try percentage). */
  stars?: Stars;
  /** New-content items missed on the last run; the next run leads with them. */
  missed?: ItemId[];
}

/**
 * Where to pick a lesson back up. `lesson` and `stepIndex` are the plan 2.4 contract; the rest are
 * optional, local-only extras that let the same plan be rebuilt exactly. Never synced (WS6).
 */
export interface ResumePoint {
  lesson: number;
  stepIndex: number;
  attempt?: number;
  reviewIds?: ItemId[];
  lead?: ItemId[];
  /** Step key to first-try result, for the steps already played. */
  results?: Record<string, boolean>;
}

export interface Profile {
  id: string;
  /** Anonymous student number the teacher assigns: digits only, up to 6. Legacy codes are kept as they are. */
  code: string;
  nickname: string; // generated, never a real name
  ageBand: 4 | 5 | 6 | 7 | null;
  currentLesson: number;
  xp: number;
  /** Lessons played and finished, and nothing else. */
  completed: number[];
  /** Lessons placed past (placement) or moved past by a grown-up. Never counted as learned. */
  skipped: number[];
  /** Progress pennants per lesson (Listen, Read and Write, Sentence). */
  stars: Record<number, GameKey[]>;
  heartReads: Record<string, number>;
  daysPlayed: string[]; // ISO dates
  skills: Record<Skill, { attempts: number; firstTry: number }>;
  activity: ActivityEntry[];
  placementLesson: number | null;
  createdAt: number;
  /** Lesson number to the date (YYYY-MM-DD) it was first finished. Missing on older profiles. */
  lessonDates?: Record<number, string>;
  /** Spaced-review state per item. */
  items: Partial<Record<ItemId, ItemStat>>;
  /** Fresh lesson starts so far; the clock for spaced review. */
  sessions: number;
  lessonAttempts: Record<number, LessonAttempt>;
  resume: ResumePoint | null;
  /** Self-reported or unscored reading, kept apart from first-try evidence. */
  selfCheck: { heartWords: number; sentences: number };
}

/** Cleans a teacher-entered student number: digits only, up to 6, leading zeros dropped ("007" is "7"). */
export const cleanCode = (raw: string) => {
  const d = raw.replace(/\D/g, "").slice(0, 6);
  return d ? String(Number(d)) : "";
};

/** The lowest student number not used on this device yet. */
export function nextFreeCode(taken: readonly string[]): string {
  const used = new Set(taken);
  let k = 1;
  while (used.has(String(k))) k++;
  return String(k);
}

const emptySkills = (): Profile["skills"] => ({
  letterSounds: { attempts: 0, firstTry: 0 }, blending: { attempts: 0, firstTry: 0 },
  handwriting: { attempts: 0, firstTry: 0 }, spelling: { attempts: 0, firstTry: 0 },
  sentences: { attempts: 0, firstTry: 0 }, heartWords: { attempts: 0, firstTry: 0 },
});

const ADJ = ["Sunny", "Bouncy", "Happy", "Brave", "Cozy", "Sparkly", "Zippy", "Giggly", "Jolly", "Lucky", "Merry", "Snuggly"];
const ANIMALS = ["Otter", "Panda", "Koala", "Llama", "Robin", "Turtle", "Puffin", "Fox", "Hippo", "Seal", "Duckling", "Lamb"];
export function nicknameOptions(seed = Date.now(), n = 4): string[] {
  const out: string[] = [];
  let s = seed;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  while (out.length < n) {
    const name = `${ADJ[Math.floor(r() * ADJ.length)]} ${ANIMALS[Math.floor(r() * ANIMALS.length)]} ${10 + Math.floor(r() * 90)}`;
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

const today = () => new Date().toISOString().slice(0, 10);
const withToday = (days: string[]) => (days.includes(today()) ? days : [...days, today()]);

// ---------- persistence: v1 to v2 ----------
type V1Profile = Omit<Profile, "items" | "sessions" | "lessonAttempts" | "resume" | "skipped" | "selfCheck"> & Partial<Profile>;

/**
 * Bring a stored profile up to v2 without losing anything.
 * - Keeps an existing `skipped` (WS4 placement already writes it).
 * - Repairs old fake completions: a lesson below `placementLesson` that sits in `completed` with no
 *   `lessonDates` entry was written by the old placement, not played, so it moves to `skipped`.
 * - Old "I read it!" heart-word taps become self-check counts, not evidence.
 * - Legacy student codes are kept as they are.
 */
export function migrateProfile(p: V1Profile): Profile {
  const dates = p.lessonDates ?? {};
  const placed = p.placementLesson ?? 0;
  const fake = (n: number) => n < placed && !dates[n];
  const completed = (p.completed ?? []).filter((n) => !fake(n));
  const skipped = [...new Set([...(p.skipped ?? []), ...(p.completed ?? []).filter(fake)])].sort((a, b) => a - b);
  const heartReads = p.heartReads ?? {};
  return {
    ...p,
    completed,
    skipped,
    stars: p.stars ?? {},
    heartReads,
    daysPlayed: p.daysPlayed ?? [],
    skills: { ...emptySkills(), ...(p.skills ?? {}) },
    activity: p.activity ?? [],
    lessonDates: dates,
    items: p.items ?? {},
    sessions: p.sessions ?? 0,
    lessonAttempts: p.lessonAttempts ?? {},
    resume: p.resume ?? null,
    selfCheck: p.selfCheck ?? { heartWords: Object.values(heartReads).reduce((a, b) => a + b, 0), sentences: 0 },
  };
}

export const PROFILES_VERSION = 2;

/** zustand persist `migrate`: any older stored state to the current shape. */
export function migrateProfilesState(persisted: unknown, version: number): { profiles: Profile[]; activeId: string | null } {
  const st = (persisted ?? {}) as { profiles?: V1Profile[]; activeId?: string | null };
  const profiles = st.profiles ?? [];
  return { profiles: version < PROFILES_VERSION ? profiles.map(migrateProfile) : (profiles as Profile[]), activeId: st.activeId ?? null };
}

// ---------- store ----------
interface ProfilesState {
  profiles: Profile[];
  activeId: string | null;
  add: (nickname: string, ageBand: Profile["ageBand"], code?: string) => string;
  remove: (id: string) => void;
  setActive: (id: string | null) => void;
  update: (id: string, fn: (p: Profile) => Partial<Profile>) => void;
  /**
   * One answer: bumps the skill's attempt and first-try counts, and when `itemId` is given, moves
   * that item through the review boxes. `lesson` is the lesson teaching it as new content; leave it
   * out for review answers.
   */
  recordItem: (skill: Skill, firstTry: boolean, itemId?: ItemId, lesson?: number) => void;
  /** Review boxes only, with no skill count (for example a misplaced tile inside one Build It word). */
  markItem: (itemId: ItemId, firstTry: boolean, lesson?: number) => void;
  /** Items that must come back soon: box 0, due now. */
  deferItems: (ids: ItemId[], lesson: number) => void;
  log: (game: Skill, text: string) => void;
  completeGame: (lesson: number, game: GameKey) => void;
  /** A fresh lesson start: advances the review clock. Not called on resume. */
  beginLesson: (lesson: number) => void;
  /** A finished run of a lesson. Applies the mastery rule and returns what happened. */
  finishAttempt: (lesson: number, pct: number, missed: ItemId[]) => LessonOutcome;
  /** Marks a lesson finished and moves the reader on (no mastery check). Kept for compatibility. */
  completeLesson: (lesson: number) => void;
  moveLesson: (id: string, lesson: number) => void;
  setResume: (r: ResumePoint | null) => void;
  recordSelfCheck: (kind: "heartWords" | "sentences") => void;
  recordHeartRead: (wordId: string) => void;
}

export const useProfiles = create<ProfilesState>()(
  persist(
    (set, get) => {
      const active = () => get().profiles.find((p) => p.id === get().activeId) ?? null;
      const patchActive = (fn: (p: Profile) => Partial<Profile>) => {
        const id = get().activeId;
        if (id) get().update(id, fn);
      };
      const markDone = (p: Profile, lesson: number): Partial<Profile> => {
        const first = !p.completed.includes(lesson);
        return {
          completed: first ? [...p.completed, lesson] : p.completed,
          skipped: p.skipped.filter((n) => n !== lesson),
          lessonDates: first ? { ...(p.lessonDates ?? {}), [lesson]: today() } : p.lessonDates,
          daysPlayed: withToday(p.daysPlayed),
          xp: first ? p.xp + xpForLesson(lesson) : p.xp,
          currentLesson: lesson === p.currentLesson ? Math.min(lesson + 1, 128) : p.currentLesson,
          resume: null,
        };
      };
      return {
        profiles: [],
        activeId: null,
        add: (nickname, ageBand, wanted) => {
          const id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
          const taken = get().profiles.map((p) => p.code);
          const asked = cleanCode(wanted ?? "");
          const code = asked && !taken.includes(asked) ? asked : nextFreeCode(taken);
          const p: Profile = {
            id, code, nickname, ageBand, currentLesson: 1, xp: 0, completed: [], skipped: [], stars: {}, heartReads: {},
            daysPlayed: [], skills: emptySkills(), activity: [], placementLesson: null, createdAt: Date.now(), lessonDates: {},
            items: {}, sessions: 0, lessonAttempts: {}, resume: null, selfCheck: { heartWords: 0, sentences: 0 },
          };
          set({ profiles: [...get().profiles, p], activeId: id });
          return id;
        },
        remove: (id) => set({ profiles: get().profiles.filter((p) => p.id !== id), activeId: get().activeId === id ? null : get().activeId }),
        setActive: (id) => set({ activeId: id }),
        update: (id, fn) => set({ profiles: get().profiles.map((p) => (p.id === id ? { ...p, ...fn(p) } : p)) }),
        recordItem: (skill, firstTry, itemId, lesson) => patchActive((p) => ({
          skills: { ...p.skills, [skill]: { attempts: p.skills[skill].attempts + 1, firstTry: p.skills[skill].firstTry + (firstTry ? 1 : 0) } },
          items: itemId ? { ...p.items, [itemId]: updateItem(p.items[itemId], firstTry, p.sessions, lesson) } : p.items,
          daysPlayed: withToday(p.daysPlayed),
        })),
        markItem: (itemId, firstTry, lesson) => patchActive((p) => ({
          items: { ...p.items, [itemId]: updateItem(p.items[itemId], firstTry, p.sessions, lesson) },
        })),
        deferItems: (ids, lesson) => patchActive((p) => {
          const items = { ...p.items };
          for (const id of ids) items[id] = resetItem(items[id], p.sessions, lesson);
          return { items };
        }),
        log: (game, text) => patchActive((p) => ({ activity: [{ at: Date.now(), game, text }, ...p.activity].slice(0, 30) })),
        completeGame: (lesson, g) => patchActive((p) => {
          const cur = p.stars[lesson] ?? [];
          return { stars: { ...p.stars, [lesson]: cur.includes(g) ? cur : [...cur, g] } };
        }),
        beginLesson: () => patchActive((p) => ({ sessions: p.sessions + 1, daysPlayed: withToday(p.daysPlayed) })),
        finishAttempt: (lesson, pct, missed) => {
          const p = active();
          const prev = p?.lessonAttempts[lesson];
          const tries = (prev?.tries ?? 0) + 1;
          const out = lessonOutcome(pct, tries);
          if (!p) return out;
          patchActive((q) => {
            const attempt: LessonAttempt = {
              tries,
              bestFirstTryPct: Math.max(prev?.bestFirstTryPct ?? 0, pct),
              stars: Math.max(prev?.stars ?? 1, out.stars) as Stars,
              flagged: out.flagged || prev?.flagged || undefined,
              missed: out.advance ? undefined : missed,
            };
            const base: Partial<Profile> = { lessonAttempts: { ...q.lessonAttempts, [lesson]: attempt }, resume: null, daysPlayed: withToday(q.daysPlayed) };
            if (!out.advance) return base;
            // Forced advance: whatever was missed comes back in review straight away.
            const items = { ...q.items };
            if (out.flagged) for (const id of missed) items[id] = resetItem(items[id], q.sessions, lesson);
            return { ...base, ...markDone(q, lesson), items };
          });
          return out;
        },
        completeLesson: (lesson) => patchActive((p) => markDone(p, lesson)),
        moveLesson: (id, lesson) => get().update(id, (p) => {
          const done = new Set(p.completed);
          const passed = Array.from({ length: lesson - 1 }, (_, i) => i + 1).filter((n) => !done.has(n));
          return {
            currentLesson: lesson, xp: xpAtLessonStart(lesson), resume: null,
            skipped: [...new Set([...p.skipped.filter((n) => n < lesson), ...passed])].sort((a, b) => a - b),
          };
        }),
        setResume: (r) => patchActive(() => ({ resume: r })),
        recordSelfCheck: (kind) => patchActive((p) => ({ selfCheck: { ...p.selfCheck, [kind]: p.selfCheck[kind] + 1 } })),
        recordHeartRead: (wordId) => patchActive((p) => ({
          heartReads: { ...p.heartReads, [wordId]: (p.heartReads[wordId] ?? 0) + 1 },
          selfCheck: { ...p.selfCheck, heartWords: p.selfCheck.heartWords + 1 },
        })),
      };
    },
    {
      name: "litlabs-profiles",
      storage: createJSONStorage(() => AsyncStorage),
      version: PROFILES_VERSION,
      migrate: (persisted, version) => migrateProfilesState(persisted, version) as never,
    },
  ),
);

export const useActive = () => useProfiles((s) => s.profiles.find((p) => p.id === s.activeId) ?? null);
