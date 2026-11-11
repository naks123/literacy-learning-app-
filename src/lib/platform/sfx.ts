// Sound effects, native fallback. The web build resolves sfx.web.ts instead (Web Audio).
// Native stays silent until recorded effect clips ship with the app.

export type Sfx = "tap" | "correct" | "tryAgain" | "star" | "levelUp" | "pop";

export function playSfx(_kind: Sfx): void {
  // silent on native for now
}
