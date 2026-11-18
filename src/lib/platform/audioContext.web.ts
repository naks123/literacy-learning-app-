// One shared Web Audio context for clips and sound effects (web build).
// Browsers start it suspended until a tap. iPad Safari also moves it to "interrupted" after a
// screen lock, a call or a tab switch, so we resume it on the next tap and when the page is
// visible again. Metro picks this file over audioContext.ts on web.

type Ctx = AudioContext;
let ctx: Ctx | null = null;
const gestureSubs = new Set<() => void>();

export function getAudioContext(): Ctx | null {
  if (ctx) return ctx;
  const W = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = W.AudioContext ?? W.webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  ctx.onstatechange = () => {
    // "interrupted" is Safari only; try to come back as soon as the page is in front again.
    if (ctx && (ctx.state as string) === "interrupted" && pageVisible()) void ctx.resume().catch(() => undefined);
  };
  return ctx;
}

const pageVisible = () => {
  const d = (globalThis as { document?: { visibilityState?: string } }).document;
  return !d || d.visibilityState !== "hidden";
};

/** Resolves true when the context is running, trying resume() first. Never waits longer than `ms`. */
export function ensureRunning(c: Ctx, ms = 300): Promise<boolean> {
  if (c.state === "running") return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; clearTimeout(t); resolve(c.state === "running"); } };
    const t = setTimeout(finish, ms);
    c.resume().then(finish, finish);
  });
}

/** Called on every tap, after the context has been resumed inside the tap (audio unlock). */
export function onUserGesture(cb: () => void): () => void {
  gestureSubs.add(cb);
  return () => { gestureSubs.delete(cb); };
}

let gestures = 0;
/** How many user activations this page has seen. Changes on every tap, click or key. */
export const gestureCount = () => gestures;

/** True once the page has had a user activation (so the browser lets audio and speech start). */
export function hasUserActivation(): boolean {
  const ua = (globalThis as { navigator?: { userActivation?: { hasBeenActive?: boolean } } }).navigator?.userActivation;
  return gestures > 0 || ua?.hasBeenActive === true;
}

/**
 * Runs inside an activation-granting event. Exported for tests; the listeners below call it.
 * For touch, the activation comes on pointerup, touchend and click, not on pointerdown (HTML user
 * activation rules; older iOS also unlocks Web Audio only on touchend). So pointerdown counts only
 * for a mouse, and every other listed event unlocks and replays.
 */
export function userGesture(): void {
  gestures++;
  const c = getAudioContext();
  if (c && c.state !== "running") {
    void c.resume().catch(() => undefined);
    // iOS needs a sound started inside the gesture; a one-sample silent buffer is enough.
    try {
      const b = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource();
      s.buffer = b;
      s.connect(c.destination);
      s.start(0);
    } catch {
      // ignore
    }
  }
  gestureSubs.forEach((f) => f());
}

type Ev = { pointerType?: string };
const W = globalThis as unknown as {
  addEventListener?: (t: string, f: (e: Ev) => void, o?: unknown) => void;
  document?: { addEventListener?: (t: string, f: () => void) => void };
};
const opts = { capture: true, passive: true };
W.addEventListener?.("pointerdown", (e) => { if (e?.pointerType === "mouse") userGesture(); }, opts);
for (const t of ["pointerup", "touchend", "click", "keydown"]) W.addEventListener?.(t, () => userGesture(), opts);
W.document?.addEventListener?.("visibilitychange", () => {
  if (ctx && ctx.state !== "running" && pageVisible()) void ctx.resume().catch(() => undefined);
});
