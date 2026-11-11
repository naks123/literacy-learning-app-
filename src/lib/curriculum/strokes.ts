// Lowercase school-print strokes in a 100x100 box (top line y=20, midline y=45, baseline y=80,
// descender y=98). Each stroke is an ordered point list; direction = order. Uppercase is P1.

export type Pt = [number, number];
export type Stroke = Pt[];

const line = (x0: number, y0: number, x1: number, y1: number): Pt[] => {
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
  return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n] as Pt);
};
/** Arc from a0 to a1 degrees (0 = right, 90 = down). Increasing = clockwise on screen. */
const arc = (cx: number, cy: number, r: number, a0: number, a1: number): Pt[] => {
  const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * Math.PI * r) / 180 / 2));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
};
const poly = (...pts: Pt[]): Pt[] => pts.slice(1).flatMap((p, i) => line(pts[i][0], pts[i][1], p[0], p[1]).slice(i ? 1 : 0));
const join = (...parts: Pt[][]): Pt[] => parts.flat();
const dot = (x: number, y: number): Pt[] => line(x, y - 2, x, y + 2);

export const STROKES: Record<string, Stroke[]> = {
  a: [arc(50, 62.5, 17.5, -30, -390), line(67.5, 45, 67.5, 80)],
  b: [line(32, 20, 32, 80), arc(49.5, 62.5, 17.5, 180, 540)],
  c: [arc(52, 62.5, 17.5, -40, -320)],
  d: [arc(48, 62.5, 17.5, -30, -390), line(65.5, 20, 65.5, 80)],
  e: [join(line(33, 62.5, 67, 62.5), arc(50, 62.5, 17, 0, -310))],
  f: [join(arc(58, 32, 10, -20, -180), line(48, 32, 48, 80)), line(36, 45, 62, 45)],
  g: [arc(48, 62.5, 17.5, -30, -390), join(line(65.5, 45, 65.5, 88), arc(54, 88, 11.5, 0, 160))],
  h: [line(32, 20, 32, 80), join(arc(48, 60, 16, 180, 360), line(64, 60, 64, 80))],
  i: [line(50, 45, 50, 80), dot(50, 31)],
  j: [join(line(56, 45, 56, 88), arc(46, 88, 10, 0, 160)), dot(56, 31)],
  k: [line(35, 20, 35, 80), poly([63, 45], [36, 64], [65, 80])],
  l: [line(50, 20, 50, 80)],
  m: [line(28, 45, 28, 80), join(arc(39, 57, 11, 180, 360), line(50, 57, 50, 80)), join(arc(61, 57, 11, 180, 360), line(72, 57, 72, 80))],
  n: [line(34, 45, 34, 80), join(arc(50, 60, 16, 180, 360), line(66, 60, 66, 80))],
  o: [arc(50, 62.5, 17.5, -90, -450)],
  p: [line(33, 45, 33, 98), arc(50.5, 62.5, 17.5, 180, 540)],
  q: [arc(48, 62.5, 17.5, -30, -390), line(65.5, 45, 65.5, 98)],
  r: [line(38, 45, 38, 80), arc(54, 61, 16, 180, 300)],
  s: [join(arc(50, 54, 9, -20, -270), arc(50, 71.5, 8.5, -90, 160))],
  t: [line(50, 25, 50, 80), line(38, 45, 62, 45)],
  u: [join(line(34, 45, 34, 64), arc(50, 64, 16, 180, 0)), line(66, 45, 66, 80)],
  v: [poly([32, 45], [50, 80], [68, 45])],
  w: [poly([26, 45], [38, 80], [50, 52], [62, 80], [74, 45])],
  x: [line(34, 45, 66, 80), line(66, 45, 34, 80)],
  y: [line(34, 45, 51, 78), line(66, 45, 42, 98)],
  z: [poly([34, 45], [66, 45], [34, 80], [66, 80])],
};

/** Tracing tolerance in box units by age band (Section 7.5, 400px box). Generous: kids are 4 to 7. */
export function toleranceFor(age: number | null): number {
  const px = age === 4 ? 32 : age === 5 ? 28 : age === 7 ? 22 : 24;
  return (px / 400) * 100 + 5;
}

/** How far ahead of the reached point a touch may land, in points (about 2 units each). */
export const LOOK_AHEAD = 14;
/** How far behind the reached point a touch still counts as on the path. */
export const LOOK_BEHIND = 4;
/** A stroke has to begin near its green dot: before any progress, only the first few points count. */
export const START_AHEAD = 3;
/** Share of a stroke that counts as finished. */
export const COMPLETE_AT = 0.8;

const lengthOf = (pts: Pt[]): number => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/** True for tiny strokes (the dots of i and j): a single touch finishes them. */
export function isDot(pts: Pt[]): boolean {
  return lengthOf(pts) < 6;
}

/** Point index at which a stroke counts as finished. */
export function completeIndex(pts: Pt[]): number {
  return isDot(pts) ? 0 : Math.ceil((pts.length - 1) * COMPLETE_AT);
}

/**
 * Advance along a stroke from the reached index for one touch sample. Only points inside a short
 * window around the reached index are candidates, so on a closed letter (o, a, d...) a touch at the
 * start can never jump to the coinciding end. Progress never goes backwards.
 */
export function advance(pts: Pt[], progress: number, u: Pt, tol: number): { progress: number; onPath: boolean; done: boolean } {
  if (!pts.length) return { progress, onPath: false, done: false };
  if (isDot(pts)) {
    const near = pts.some((p) => Math.hypot(p[0] - u[0], p[1] - u[1]) <= tol);
    return { progress: near ? pts.length - 1 : progress, onPath: near, done: near };
  }
  let best = -1;
  let bestD = Infinity;
  const hi = Math.min(pts.length - 1, progress + (progress === 0 ? START_AHEAD : LOOK_AHEAD));
  for (let j = Math.max(0, progress - LOOK_BEHIND); j <= hi; j++) {
    const d = Math.hypot(pts[j][0] - u[0], pts[j][1] - u[1]);
    if (d < bestD) { bestD = d; best = j; }
  }
  if (bestD > tol) return { progress, onPath: false, done: false };
  const np = Math.max(progress, best);
  return { progress: np, onPath: true, done: np >= completeIndex(pts) };
}

/** Smooth SVG path through points using midpoint quadratic curves. */
export function smoothPath(pts: Pt[]): string {
  const f = (n: number) => n.toFixed(1);
  if (!pts.length) return "";
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${f(p[0])},${f(p[1])}`).join(" ");
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const m: Pt = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    d += ` Q${f(pts[i][0])},${f(pts[i][1])} ${f(m[0])},${f(m[1])}`;
  }
  const z = pts[pts.length - 1];
  return `${d} L${f(z[0])},${f(z[1])}`;
}
