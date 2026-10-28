// Design tokens. Source of truth: docs/DESIGN_LANGUAGE.md.

export const surface = {
  paper: "#FAF5EC", card: "#FFFDF8", line: "#E4DCCD", lineSoft: "#EFE8DA", placeholder: "#EEE6D8", glow: "#FCEBC0",
} as const;

export const ink = { base: "#24233A", soft: "#5C5A70", faint: "#A9A4B4" } as const;

export type Role = "action" | "success" | "focus" | "sound";
export const role: Record<Role, { fill: string; stroke: string }> = {
  action: { fill: "#DCEEFB", stroke: "#0B5E95" },
  success: { fill: "#DDF3DF", stroke: "#2E6B3A" },
  focus: { fill: "#FAEBC4", stroke: "#9A6215" },
  sound: { fill: "#FBDDD6", stroke: "#B5452F" },
};

export const gold = { fill: "#ECB443", stroke: "#C98E22" } as const;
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
