// Physical keyboard input for the web build (Chromebook keyboards, iPad keyboard cases).
// Metro picks this file over keys.ts on web. Keep the exported shape identical to keys.ts.

import { useEffect, useRef } from "react";

/** Calls `onKey` with each key pressed (e.g. "7", "Backspace", "Enter") while `enabled`. */
export function useKeyDown(onKey: (key: string) => void, enabled: boolean): void {
  const latest = useRef(onKey);
  latest.current = onKey;
  useEffect(() => {
    if (!enabled) return;
    const doc = (globalThis as unknown as { document?: Document }).document;
    if (!doc) return;
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      latest.current(e.key);
    };
    doc.addEventListener("keydown", handler);
    return () => doc.removeEventListener("keydown", handler);
  }, [enabled]);
}
