import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface Settings {
  soundOn: boolean;
  slowVoice: boolean;
  calmMode: boolean;
  set: (p: Partial<Omit<Settings, "set">>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({ soundOn: true, slowVoice: false, calmMode: false, set: (p) => set(p) }),
    { name: "litlabs-settings", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
