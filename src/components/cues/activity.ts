// One app-wide "the child just touched the screen" signal. The root layout reports every touch
// (without claiming it), and TapCue waits for a quiet stretch before it points at anything.

type Listener = () => void;
const listeners = new Set<Listener>();

/** Called on every touch anywhere in the app. */
export function markActivity(): void {
  listeners.forEach((f) => f());
}

/** Subscribe to touches. Returns the unsubscribe function. */
export function onActivity(f: Listener): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
