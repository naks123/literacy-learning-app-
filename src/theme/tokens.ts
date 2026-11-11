// Design tokens. Source of truth: docs/DESIGN_LANGUAGE.md.

export const surface = {
  paper: "#FFF4DE", card: "#FFFFFF", line: "#E8D9BE", lineSoft: "#F3E8D2", placeholder: "#F1E4CC", glow: "#FFE27A",
} as const;

/** Kid-screen sky (matches <Screen> background) so fades between kid screens never flash paper. */
export const sky = "#D9F2FF";

export const ink = { base: "#24233A", soft: "#5C5A70", faint: "#A9A4B4" } as const;

export type Role = "action" | "success" | "focus" | "sound";
export const role: Record<Role, { fill: string; stroke: string }> = {
  action: { fill: "#C7E6FF", stroke: "#0466C8" },
  success: { fill: "#C4F2CB", stroke: "#1E7A34" },
  focus: { fill: "#FFE08F", stroke: "#A65300" },
  sound: { fill: "#FFCFC4", stroke: "#C8321B" },
};

export const gold = { fill: "#FFC21A", stroke: "#E09A00" } as const;
export const heart = "#FF3B5C";
export const dim = "rgba(40,38,50,0.55)";

export type GameId = "hearIt" | "trace" | "build" | "pictureMatch" | "bubbles";
export const gameRole: Record<GameId, Role> = {
  hearIt: "sound", trace: "action", build: "focus", pictureMatch: "success", bubbles: "action",
};

export const radius = { card: 32, tile: 28, button: 24, chip: 12, pill: 999 } as const;
export const border = { rest: 2, meaningful: 3, correct: 6 } as const;
export const space = { xs: 8, sm: 16, md: 24, lg: 32, xl: 48 } as const;

export const size = {
  homeButton: 88, gameChip: 72, speaker: 120, continue: 150, pip: 180,
  stopDone: 88, stopCurrent: 128, kidTarget: 72, grownTarget: 44,
} as const;

export const font = {
  ui: "Fredoka_600SemiBold", uiBold: "Fredoka_700Bold", read: "Andika_400Regular", readBold: "Andika_700Bold",
} as const;

export const readingSize = { hero: 240, letterCard: 140, tile: 96, sentence: 72, bubble: 26 } as const;

export const shadow = {
  card: { shadowColor: "#3C280A", shadowOpacity: 0.06, shadowRadius: 24, shadowOffset: { width: 0, height: 8 } },
  tileLip: 4,
} as const;

/** Bright party colors for confetti and decorations. */
export const party = ["#FF4D6D", "#FFC21A", "#2EC4B6", "#3A86FF", "#8338EC", "#FB5607"] as const;

/** Saturated "candy" fills for chunky kid buttons (white text, except focus which uses ink). */
export const candy: Record<Role, string> = { action: "#2F6FEB", success: "#22A447", focus: "#FFB703", sound: "#F0483E" };

/** Lighten (amt > 0) or darken (amt < 0) a #RRGGBB color. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const ch = (v: number) => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  const [r, g, b] = [ch((n >> 16) & 255), ch((n >> 8) & 255), ch(n & 255)];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
