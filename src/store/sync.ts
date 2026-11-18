import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { QueuedEvent } from "../lib/sync/mapping";

export type SyncStatus = "off" | "signedOut" | "idle" | "syncing" | "error";
export const OUTBOX_CAP = 500;

export interface SyncState {
  // persisted
  ownerId: string | null;
  classId: string | null;
  /** local profile id -> students.id */
  remoteIds: Record<string, string>;
  /** local profile id -> profileHash at last successful push */
  pushed: Record<string, string>;
  outbox: QueuedEvent[];
  /** students.id values whose local reader was deleted, waiting for the cloud delete. */
  deleted: string[];
  lastSyncedAt: number | null;
  settingsHash: string | null;
  /** True after "Delete cloud data": background pushes wait until "Sync now" or the next sign-in. */
  paused: boolean;
  // not persisted
  status: SyncStatus;
  email: string | null;
  error: string | null;
  patch: (p: Partial<SyncState>) => void;
  resetFor: (ownerId: string | null) => void;
}

export type PersistedSync = Pick<SyncState, "ownerId" | "classId" | "remoteIds" | "pushed" | "outbox" | "deleted" | "lastSyncedAt" | "settingsHash" | "paused">;

export const emptySync = (ownerId: string | null): PersistedSync => ({
  ownerId, classId: null, remoteIds: {}, pushed: {}, outbox: [], deleted: [], lastSyncedAt: null, settingsHash: null, paused: false,
});

export const useSync = create<SyncState>()(
  persist(
    (set) => ({
      ...emptySync(null),
      status: "off", email: null, error: null,
      patch: (p) => set(p.outbox && p.outbox.length > OUTBOX_CAP ? { ...p, outbox: p.outbox.slice(-OUTBOX_CAP) } : p),
      resetFor: (ownerId) => set(emptySync(ownerId)),
    }),
    {
      name: "litlabs-sync",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s): PersistedSync => ({
        ownerId: s.ownerId, classId: s.classId, remoteIds: s.remoteIds, pushed: s.pushed, outbox: s.outbox, deleted: s.deleted,
        lastSyncedAt: s.lastSyncedAt, settingsHash: s.settingsHash, paused: s.paused,
      }),
    },
  ),
);
