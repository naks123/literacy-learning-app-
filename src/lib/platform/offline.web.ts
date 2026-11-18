// Offline support for the web build: registers public/sw.js (see that file for the caching
// rules). Only in production builds, so the dev server's live reload is never cached.
// Metro picks this file over offline.ts on web.

import { publicUrl } from "./publicUrl";

export function registerOffline(): void {
  if (typeof __DEV__ !== "undefined" && __DEV__) return;
  const nav = (globalThis as { navigator?: { serviceWorker?: ServiceWorkerContainer } }).navigator;
  const sw = nav?.serviceWorker;
  if (!sw) return;
  const scope = publicUrl("");
  const register = () => {
    sw.register(publicUrl("sw.js"), { scope }).catch((e: unknown) => console.warn("[offline] service worker not registered", e));
  };
  // Wait for load so the first visit's own downloads are not slowed down.
  const w = globalThis as { document?: { readyState?: string }; addEventListener?: (t: string, f: () => void) => void };
  if (w.document?.readyState === "complete") register();
  else w.addEventListener?.("load", register);
}
