// ReadNest design tokens: a picture-book print look.
// Warm paper, thick ink outlines, flat inks, hard offset shadows (no blur, no gradients).
// Every text/fill pair used for text passes WCAG AA (checked in tests/tokens.test.ts).

/** The core palette. Text on any ink fill uses `paper.ink`. */
export const paper = {
  bg: "#F6EEDD", // page
  bgDeep: "#EADFC8", // grain dots, wells
  card: "#FFFBF2",
  line: "#D9CBB0", // quiet outlines (grown-up UI)
  ink: "#1F1B2E", // outlines, text, shadows
  inkSoft: "#5A546B",
  inkFaint: "#9C95A8",
  tomato: "#E8553D",
  mustard: "#F2B33D",
  teal: "#2FA394",
  sky: "#7CC0E8",
  plum: "#B48AD9",
  leaf: "#8CC063",
  blush: "#F6B2A6",
  cream: "#FFF4D6",
} as const;

/** Inks used for decoration and confetti. */
export const party = [paper.tomato, paper.mustard, paper.teal, paper.sky, paper.plum, paper.leaf] as const;

export type Role = "action" | "success" | "focus" | "sound";
/** Fill + matching tint per role. Text on `fill` is always ink. */
export const candy: Record<Role, string> = { action: paper.sky, success: paper.leaf, focus: paper.mustard, sound: paper.tomato };
export const role: Record<Role, { fill: string; stroke: string }> = {
  action: { fill: "#DCEFFA", stroke: "#1F5F8B" },
  success: { fill: "#E3F2D6", stroke: "#2F6B1E" },
  focus: { fill: "#FCEBC2", stroke: "#8A5A00" },
  sound: { fill: "#FADAD3", stroke: "#A93421" },
};

/** Each animal level gets one of our inks (the spreadsheet's neon colors are not used in the UI). */
export const tierInk = [paper.sky, paper.blush, paper.teal, paper.leaf, paper.plum, paper.mustard, "#C9A57A", paper.tomato, "#F2C94C"] as const;

export const surface = { paper: paper.bg, card: paper.card, line: paper.line, lineSoft: "#EBE1CD", placeholder: paper.bgDeep, glow: paper.cream } as const;
export const ink = { base: paper.ink, soft: paper.inkSoft, faint: paper.inkFaint } as const;
export const gold = { fill: paper.mustard, stroke: "#B9800F" } as const;
export const heart = paper.tomato;
export const dim = "rgba(31,27,46,0.55)";

export type GameId = "hearIt" | "trace" | "build" | "pictureMatch" | "bubbles";
export const gameRole: Record<GameId, Role> = { hearIt: "sound", trace: "action", build: "focus", pictureMatch: "success", bubbles: "action" };

export const radius = { card: 28, tile: 24, button: 22, chip: 12, pill: 999 } as const;
/** Slightly uneven corners so shapes feel cut by hand, not stamped by a template. */
export const handCorners = (r: number) => ({ borderTopLeftRadius: r * 1.1, borderTopRightRadius: r * 0.75, borderBottomRightRadius: r * 1.2, borderBottomLeftRadius: r * 0.85 });
export const border = { rest: 3, meaningful: 3, correct: 5 } as const;
export const space = { xs: 8, sm: 16, md: 24, lg: 32, xl: 48 } as const;
/** Hard offset shadow, like a sticker or a print plate. */
export const drop = (y = 5) => ({ shadowColor: paper.ink, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: y } });

export const size = {
  homeButton: 84, gameChip: 68, speaker: 96, continue: 140, pip: 170,
  stopDone: 84, stopCurrent: 124, kidTarget: 72, grownTarget: 44,
} as const;
export const tap = { kidMin: 72, grownMin: 44 } as const;

export const font = {
  ui: "Grandstander_600SemiBold", uiBold: "Grandstander_800ExtraBold", read: "Andika_400Regular", readBold: "Andika_700Bold",
} as const;
export const type = { display: 60, title: 40, body: 26, caption: 18 } as const;
export const readingSize = { hero: 240, letterCard: 140, tile: 96, sentence: 72, bubble: 26 } as const;

export const motion = { tap: 120, feedback: 400, celebrate: 1600, maxBlocking: 600 } as const;

export const shadow = { card: drop(5), tileLip: 4 } as const;

/** Lighten (amt > 0) or darken (amt < 0) a #RRGGBB color. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const ch = (v: number) => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  const [r, g, b] = [ch((n >> 16) & 255), ch((n >> 8) & 255), ch(n & 255)];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** WCAG contrast ratio between two #RRGGBB colors. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
