// Physical keyboard input, native fallback. The web build resolves keys.web.ts instead.
// Touch devices have no hardware keyboard to listen to, so this is a no-op.
// Keep the exported shape identical to keys.web.ts.

/** Calls `onKey` with each key pressed (e.g. "7", "Backspace", "Enter") while `enabled`. */
export function useKeyDown(_onKey: (key: string) => void, _enabled: boolean): void {
  // no hardware keyboard events on native
}
