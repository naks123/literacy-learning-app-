// Offline support, native: nothing to do (clips ship inside the app bundle). The web build
// resolves offline.web.ts instead, which registers the service worker.

export function registerOffline(): void {
  // native: no service worker
}
