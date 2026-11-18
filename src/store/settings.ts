import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useProfiles, type Profile } from "./profiles";

interface Settings {
  soundOn: boolean;
  slowVoice: boolean;
  /** Calm mode for every reader on this device (less motion). */
  calmMode: boolean;
  /** Calm mode turns on by itself for readers aged 4 or 5 (plan WS4). On unless a grown-up turns it off. */
  calmForYoung: boolean;
  /** Higher, brighter voice for Pip. */
  playfulVoice: boolean;
  /** TTS voice identifier chosen by a grown-up; null = automatic best voice. */
  voiceId: string | null;
  /** Epoch ms until which the grown-up gate stays locked after a miss. Persisted, so closing and reopening does not reset it. */
  gateLockedUntil: number;
  set: (p: Partial<Omit<Settings, "set">>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      soundOn: true, slowVoice: false, calmMode: false, calmForYoung: true, playfulVoice: true, voiceId: null, gateLockedUntil: 0,
      set: (p) => set(p),
    }),
    { name: "litlabs-settings", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/**
 * Whether calm mode applies: the device setting, or the reader is 4 or 5 (unless a grown-up has
 * turned the age default off). Pure, so WS2's kit and tests can call it directly.
 */
export function calmFor(settings: { calmMode: boolean; calmForYoung?: boolean }, ageBand: Profile["ageBand"] | undefined): boolean {
  if (settings.calmMode) return true;
  return settings.calmForYoung !== false && (ageBand === 4 || ageBand === 5);
}

/** Calm mode for the active reader. Use this instead of reading `calmMode` directly. */
export function useCalm(): boolean {
  const calmMode = useSettings((st) => st.calmMode);
  const calmForYoung = useSettings((st) => st.calmForYoung);
  const ageBand = useProfiles((s) => s.profiles.find((p) => p.id === s.activeId)?.ageBand ?? null);
  return calmFor({ calmMode, calmForYoung }, ageBand);
}
