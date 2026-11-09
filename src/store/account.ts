import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Which teacher class this device syncs to, and the last sync result. No student data here. */
interface AccountState {
  classId: string | null;
  className: string | null;
  lastSyncAt: number | null;
  lastPullAt: number | null;
  status: "off" | "idle" | "syncing" | "error";
  error: string | null;
  set: (p: Partial<Omit<AccountState, "set">>) => void;
}

export const useAccount = create<AccountState>()(
  persist(
    (set) => ({ classId: null, className: null, lastSyncAt: null, lastPullAt: null, status: "off", error: null, set: (p) => set(p) }),
    { name: "readnest-account", storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ classId: s.classId, className: s.className, lastSyncAt: s.lastSyncAt, lastPullAt: s.lastPullAt }) as AccountState },
  ),
);
