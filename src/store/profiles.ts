import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { xpAtLessonStart, xpForLesson } from "../lib/progression/xp";

export type Skill = "letterSounds" | "blending" | "handwriting" | "spelling" | "sentences" | "heartWords";
export type GameKey = "hearIt" | "trace" | "bubbles";

export interface ActivityEntry { at: number; game: Skill; text: string }

export interface Profile {
  id: string;
  /** Anonymous ID the teacher assigns and keeps track of (student number or initials). Defaults to S001. */
  code: string;
  nickname: string; // generated, never a real name
  ageBand: 4 | 5 | 6 | 7 | null;
  currentLesson: number;
  xp: number;
  completed: number[];
  stars: Record<number, GameKey[]>;
  heartReads: Record<string, number>;
  daysPlayed: string[]; // ISO dates
  skills: Record<Skill, { attempts: number; firstTry: number }>;
  activity: ActivityEntry[];
  placementLesson: number | null;
  createdAt: number;
  /** Lesson number to the date (YYYY-MM-DD) it was first finished. Missing on older profiles. */
  lessonDates?: Record<number, string>;
  /** Supabase class this reader syncs to (set on first sync). */
  classId?: string;
  /** Last local change (ms), so sync can tell which side is newer. */
  updatedAt?: number;
}

/** Cleans a teacher-entered ID: letters and numbers only, upper case, max 8. */
export const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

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

interface ProfilesState {
  profiles: Profile[];
  activeId: string | null;
  add: (nickname: string, ageBand: Profile["ageBand"], code?: string) => string;
  remove: (id: string) => void;
  setActive: (id: string | null) => void;
  update: (id: string, fn: (p: Profile) => Partial<Profile>) => void;
  /** Add a reader that was created on another device (from sync). */
  adopt: (p: Pick<Profile, "id" | "code" | "nickname" | "currentLesson" | "placementLesson" | "completed" | "classId">) => void;
  recordItem: (skill: Skill, firstTry: boolean) => void;
  log: (game: Skill, text: string) => void;
  completeGame: (lesson: number, game: GameKey) => void;
  completeLesson: (lesson: number) => void;
  moveLesson: (id: string, lesson: number) => void;
  recordHeartRead: (wordId: string) => void;
}

export const useProfiles = create<ProfilesState>()(
  persist(
    (set, get) => {
      const patchActive = (fn: (p: Profile) => Partial<Profile>) => {
        const id = get().activeId;
        if (id) get().update(id, fn);
      };
      return {
        profiles: [],
        activeId: null,
        add: (nickname, ageBand, wanted) => {
          const id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
          const code = cleanCode(wanted ?? "") || `S${String(get().profiles.length + 1).padStart(3, "0")}`;
          const p: Profile = {
            id, code, nickname, ageBand, currentLesson: 1, xp: 0, completed: [], stars: {}, heartReads: {},
            daysPlayed: [], skills: emptySkills(), activity: [], placementLesson: null, createdAt: Date.now(), lessonDates: {},
          };
          set({ profiles: [...get().profiles, p], activeId: id });
          return id;
        },
        remove: (id) => set({ profiles: get().profiles.filter((p) => p.id !== id), activeId: get().activeId === id ? null : get().activeId }),
        setActive: (id) => set({ activeId: id }),
        update: (id, fn) => set({ profiles: get().profiles.map((p) => (p.id === id ? { ...p, ...fn(p), updatedAt: Date.now() } : p)) }),
        adopt: (x) => {
          if (get().profiles.some((p) => p.id === x.id)) return;
          const p: Profile = { ...x, ageBand: null, xp: xpAtLessonStart(x.currentLesson), stars: {}, heartReads: {}, daysPlayed: [], skills: emptySkills(), activity: [], createdAt: Date.now(), lessonDates: {}, updatedAt: 0 };
          set({ profiles: [...get().profiles, p] });
        },
        recordItem: (skill, firstTry) => patchActive((p) => ({
          skills: { ...p.skills, [skill]: { attempts: p.skills[skill].attempts + 1, firstTry: p.skills[skill].firstTry + (firstTry ? 1 : 0) } },
          daysPlayed: p.daysPlayed.includes(today()) ? p.daysPlayed : [...p.daysPlayed, today()],
        })),
        log: (game, text) => patchActive((p) => ({ activity: [{ at: Date.now(), game, text }, ...p.activity].slice(0, 30) })),
        completeGame: (lesson, g) => patchActive((p) => {
          const cur = p.stars[lesson] ?? [];
          return { stars: { ...p.stars, [lesson]: cur.includes(g) ? cur : [...cur, g] } };
        }),
        completeLesson: (lesson) => patchActive((p) => {
          const first = !p.completed.includes(lesson);
          return {
            completed: first ? [...p.completed, lesson] : p.completed,
            lessonDates: first ? { ...(p.lessonDates ?? {}), [lesson]: today() } : p.lessonDates,
            daysPlayed: p.daysPlayed.includes(today()) ? p.daysPlayed : [...p.daysPlayed, today()],
            xp: first ? p.xp + xpForLesson(lesson) : p.xp,
            currentLesson: lesson === p.currentLesson ? Math.min(lesson + 1, 128) : p.currentLesson,
          };
        }),
        moveLesson: (id, lesson) => get().update(id, () => ({
          currentLesson: lesson, xp: xpAtLessonStart(lesson),
          completed: Array.from({ length: lesson - 1 }, (_, i) => i + 1),
        })),
        recordHeartRead: (wordId) => patchActive((p) => ({ heartReads: { ...p.heartReads, [wordId]: (p.heartReads[wordId] ?? 0) + 1 } })),
      };
    },
    { name: "litlabs-profiles", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export const useActive = () => useProfiles((s) => s.profiles.find((p) => p.id === s.activeId) ?? null);
