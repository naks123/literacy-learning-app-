// Native has no Web Audio context. The web build resolves audioContext.web.ts instead.

export function getAudioContext(): null {
  return null;
}

export function ensureRunning(_c: unknown, _ms?: number): Promise<boolean> {
  return Promise.resolve(false);
}

/** Native audio needs no unlock tap, so nothing ever calls back. */
export function onUserGesture(_cb: () => void): () => void {
  return () => undefined;
}

export const gestureCount = () => 0;
export const hasUserActivation = () => true;
export function userGesture(): void {}
