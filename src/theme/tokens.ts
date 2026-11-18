// Design tokens: the cut-paper picture book (docs/plans/next-iteration.md section 4.3).
// Everything a kid sees is flat colored paper on cream, with ink for details.
// COMPAT: every export from the old candy theme (surface, sky, ink, role, candy, gold, heart, party,
// radius, border, space, size, font, readingSize, shadow, shade, gameRole, dim) keeps its name and
// shape, remapped onto the paper palette, so screens that are not restyled yet adopt the new look.

// ---------- the paper palette ----------
export const paper = {
  cream: "#F4EBDD", // page / kid background
  kraft: "#E3CDA4", // lesson "table" sheet, ground
  white: "#FBF8F1", // cards (warm, never pure #FFF)
  shadow: "#B9A684", // stacked-paper shadow
  line: "#D8C7A6", // dashed slots, rules
} as const;

/** Grown-up page (variant "adult"): flat, calm, no grain. */
export const adultPage = "#F7F3EC";

export const ink = { base: "#2B2118", soft: "#6B5A47", faint: "#A8977E" } as const;

export const tone = {
  tomato: "#E0523A", marigold: "#F2A93B", leaf: "#4C9A5A", pond: "#2F6E9E",
  plum: "#7B4E8E", rose: "#D9577A", teal: "#2C8C84", sand: "#D9B98A", night: "#2B3A55",
} as const;
export type ToneName = keyof typeof tone;
export const TONE_NAMES = Object.keys(tone) as ToneName[];

/** Each tone at 18% over paper.white (a pale paper), 45% (a tint) and darkened 25% (deep). Precomputed. */
export const toneFill: Record<ToneName, string> = {
  tomato: "#F6DAD0", marigold: "#F9EAD0", leaf: "#DCE7D6", pond: "#D6DFE2", plum: "#E4D9DF",
  rose: "#F5DBDC", teal: "#D6E5DD", sand: "#F5EDDE", night: "#D6D6D5",
};
export const toneTint: Record<ToneName, string> = {
  tomato: "#EFAD9F", marigold: "#F7D49F", leaf: "#ACCEAD", pond: "#9FBACC", plum: "#C1ACC4",
  rose: "#ECB0BB", teal: "#9EC7C0", sand: "#ECDCC3", night: "#9DA3AB",
};
export const toneDeep: Record<ToneName, string> = {
  tomato: "#A83E2C", marigold: "#B67F2C", leaf: "#397444", pond: "#235377", plum: "#5C3B6B",
  rose: "#A3415C", teal: "#216963", sand: "#A38B68", night: "#202C40",
};

// ---------- roles: meaning is fixed ----------
// sound = tomato, action = pond, success = leaf, focus = marigold, heart = rose.
export type Role = "action" | "success" | "focus" | "sound" | "heart";
export const roleTone: Record<Role, ToneName> = { action: "pond", success: "leaf", focus: "marigold", sound: "tomato", heart: "rose" };
export const role: Record<Role, { fill: string; stroke: string }> = {
  action: { fill: toneFill.pond, stroke: toneDeep.pond },
  success: { fill: toneFill.leaf, stroke: toneDeep.leaf },
  // marigold is light, so its stroke/text color goes deeper than toneDeep to keep 3:1 on its fill
  focus: { fill: toneFill.marigold, stroke: shade(tone.marigold, -0.45) },
  sound: { fill: toneFill.tomato, stroke: toneDeep.tomato },
  heart: { fill: toneFill.rose, stroke: toneDeep.rose },
};

/** Full-strength role papers (labels on these are 30px bold: paper.white on all but focus, which takes ink). */
export const candy: Record<Role, string> = { action: tone.pond, success: tone.leaf, focus: tone.marigold, sound: tone.tomato, heart: tone.rose };

// ---------- compat names on the new palette ----------
export const surface = {
  paper: paper.cream, card: paper.white, line: paper.line, lineSoft: "#EADFCB", placeholder: "#EADFCB", glow: toneTint.marigold,
} as const;
/** Kid-screen background. Was a sky blue; now the cream page, so fades never flash. */
export const sky = paper.cream;
export const gold = { fill: tone.marigold, stroke: toneDeep.marigold } as const;
export const heart = tone.rose;
export const dim = "rgba(43,33,24,0.55)";
/** Paper colors for confetti and decorations. */
export const party = [tone.tomato, tone.marigold, tone.leaf, tone.pond, tone.plum, tone.rose] as const;

export type GameId = "hearIt" | "trace" | "build" | "pictureMatch" | "bubbles";
export const gameRole: Record<GameId, Role> = {
  hearIt: "sound", trace: "action", build: "focus", pictureMatch: "success", bubbles: "action",
};

/** Kid surfaces use cut paths from src/art/paper.ts; these radii only remain for old screens and grown-ups. */
export const radius = { card: 14, tile: 12, button: 12, chip: 8, pill: 999, adult: 8 } as const;
export const border = { rest: 2, meaningful: 3, correct: 6 } as const;
export const space = { xs: 8, sm: 16, md: 24, lg: 32, xl: 48 } as const;

export const size = {
  homeButton: 88, gameChip: 72, speaker: 120, continue: 150, pip: 180,
  stopDone: 88, stopCurrent: 128, kidTarget: 72, grownTarget: 44,
  kidButtonLg: 156, kidButtonMd: 120, kidIconMin: 40,
} as const;

// ---------- type ----------
// display: Grandstander, for kid titles, button labels and Pip's bubble. Never for letters being taught.
// read: Andika (single-storey a and g), for everything a child is learning to read. Ligatures off.
// adult: Atkinson Hyperlegible, for the grown-up area.
export const font = {
  ui: "Grandstander_700Bold", uiBold: "Grandstander_800ExtraBold",
  read: "Andika_400Regular", readBold: "Andika_700Bold",
  display: "Grandstander_700Bold", displayHeavy: "Grandstander_800ExtraBold",
  adult: "AtkinsonHyperlegible_400Regular", adultBold: "AtkinsonHyperlegible_700Bold",
} as const;

/** Scale 1 is 1366x820. */
export const readingSize = { hero: 240, letterCard: 150, tile: 96, word: 72, sentence: 64, bubble: 26 } as const;
export const typeScale = { displayTitle: 56, buttonLabel: 30, pipBubble: 26, nickname: 22, adult: { s: 15, m: 17, l: 22, xl: 32 } } as const;

/** Spread onto every Text that shows letters or words being taught (turns Andika's "fi" ligature off). */
export const readText = { fontVariant: ["no-common-ligatures", "no-contextual"] } as const;

/** Stacked paper: the same shape again, offset, flat, no blur. `card` is the compat style for plain Views. */
export const paperShadow = { dx: 3, dy: 4, color: paper.shadow } as const;
export const shadow = {
  card: { shadowColor: paper.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 4 } },
  tileLip: 4,
} as const;

/** Lighten (amt > 0) or darken (amt < 0) a #RRGGBB color. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const ch = (v: number) => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  const [r, g, b] = [ch((n >> 16) & 255), ch((n >> 8) & 255), ch(n & 255)];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** WCAG 2 contrast ratio between two #RRGGBB colors. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.replace("#", ""), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
