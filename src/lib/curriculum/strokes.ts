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

/** Tracing tolerance in box units by age band (Section 7.5, 400px box). */
export function toleranceFor(age: number | null): number {
  const px = age === 4 ? 28 : age === 5 ? 24 : age === 7 ? 18 : 20;
  return (px / 400) * 100 + 4;
}
