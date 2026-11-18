// Cut-paper geometry. Every kid surface and every illustration is built from these paths,
// so the whole app shares one scissor hand: slightly irregular, deterministic per seed.
// Pure functions only (no React), so they are unit-tested in tests/paper.test.ts.

export type Seed = string | number;
export type Pt = [number, number];

/** A 32-bit hash of a seed (FNV-1a for strings, an integer mix for numbers). */
export function seedNum(seed: Seed): number {
  if (typeof seed === "number") {
    let x = Math.floor(seed * 1000003) ^ 0x9e3779b9;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return (x ^ (x >>> 16)) >>> 0;
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** Deterministic random numbers in [0, 1) (mulberry32). */
export function rng(seed: Seed): () => number {
  let a = seedNum(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();
const P = ([x, y]: Pt) => `${f(x)} ${f(y)}`;
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export interface CutRect { d: string; corners: Pt[]; radii: number[]; points: Pt[] }

/**
 * A slightly irregular quadrilateral with scissor-rounded corners (radius 6 to 14 px) and a faint
 * facet halfway along each edge. All points stay inside [0, w] x [0, h]; each corner is pulled in by
 * at most `roughness` of the side, so the outline always spans at least 97.6% of w and h.
 */
export function cutRectGeometry(w: number, h: number, seed: Seed, roughness = 0.012): CutRect {
  const r = rng(`rect:${seed}`);
  const jx = w * roughness, jy = h * roughness;
  const corners: Pt[] = [
    [r() * jx, r() * jy], [w - r() * jx, r() * jy], [w - r() * jx, h - r() * jy], [r() * jx, h - r() * jy],
  ];
  const maxR = Math.max(0, Math.min(w, h) / 2 - 1);
  const radii = corners.map(() => Math.min(6 + r() * 8, maxR));
  const along = (i: number, j: number, rad: number): Pt => {
    const a = corners[i], b = corners[j];
    const L = dist(a, b) || 1;
    return lerp(a, b, Math.min(rad / L, 0.5));
  };
  const starts = corners.map((_, i) => along(i, (i + 3) % 4, radii[i])); // arriving at corner i
  const ends = corners.map((_, i) => along(i, (i + 1) % 4, radii[i])); // leaving corner i
  const points: Pt[] = [];
  let d = `M${P(ends[0])}`;
  points.push(ends[0]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const a = ends[i], b = starts[j];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const L = Math.hypot(ex, ey) || 1;
    // inward normal for a clockwise outline in y-down screen space
    const nx = -ey / L, ny = ex / L;
    const t = 0.38 + r() * 0.24;
    const inset = r() * Math.min(jx, jy) * 0.9;
    const mid: Pt = [a[0] + ex * t + nx * inset, a[1] + ey * t + ny * inset];
    d += ` L${P(mid)} L${P(b)} Q${P(corners[j])} ${P(ends[j])}`;
    points.push(mid, b, corners[j], ends[j]);
  }
  return { d: `${d} Z`, corners, radii, points };
}

/** The path string of cutRectGeometry. */
export function cutRect(w: number, h: number, seed: Seed, roughness = 0.012): string {
  return cutRectGeometry(w, h, seed, roughness).d;
}

/** Closed smooth path through points (Catmull-Rom as cubic Beziers). `tension` 1 is the classic curve. */
export function smoothClosed(pts: Pt[], tension = 1): string {
  const n = pts.length;
  let d = `M${P(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const k = tension / 6;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return `${d} Z`;
}

/** An open smooth path through points. */
export function smoothOpen(pts: Pt[], tension = 1): string {
  const n = pts.length;
  let d = `M${P(pts[0])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
    const k = tension / 6;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d;
}

/**
 * A hand-cut oval: n points around the ellipse, each nudged a little in angle and radius, joined by a
 * slightly flattened curve so the snips show. `wob` is the radius wobble as a fraction (0.04 is subtle).
 */
export function cutBlob(cx: number, cy: number, rx: number, ry: number, seed: Seed, opts: { n?: number; wob?: number; rot?: number; hole?: boolean } = {}): string {
  const { n = 11, wob = 0.045, rot = 0, hole = false } = opts;
  const r = rng(`blob:${seed}`);
  const start = r() * Math.PI * 2;
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * Math.PI * 2 + (r() - 0.5) * (Math.PI / n) * 0.6;
    const k = 1 + (r() - 0.5) * 2 * wob;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    const c = Math.cos(rot), s = Math.sin(rot);
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  // `hole` winds the other way, so under the nonzero rule it cuts a hole in the shape it sits on.
  return smoothClosed(hole ? pts.reverse() : pts, 0.86);
}

/**
 * A freehand cut shape through the given points. Each point is nudged by up to `jitter` units and
 * corners are snipped round by `round`. Use `smooth` for organic shapes (ears, leaves, hills).
 */
export function cutPoly(points: Pt[], seed: Seed, opts: { jitter?: number; round?: number; smooth?: boolean; hole?: boolean } = {}): string {
  const { jitter = 1.2, round = 2.5, smooth = false, hole = false } = opts;
  const r = rng(`poly:${seed}`);
  const pts: Pt[] = points.map(([x, y]) => [x + (r() - 0.5) * 2 * jitter, y + (r() - 0.5) * 2 * jitter]);
  if (hole) pts.reverse();
  if (smooth) return smoothClosed(pts, 0.9);
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n], cur = pts[i], next = pts[(i + 1) % n];
    const a = lerp(cur, prev, Math.min(round / (dist(cur, prev) || 1), 0.45));
    const b = lerp(cur, next, Math.min(round / (dist(cur, next) || 1), 0.45));
    d += `${i === 0 ? "M" : " L"}${P(a)} Q${P(cur)} ${P(b)}`;
  }
  return `${d} Z`;
}

/** A thick cut strip along a polyline (a paper ribbon), `w` wide. For handles, legs, straps, stems. */
export function cutStrip(line: Pt[], w: number, seed: Seed, opts: { taper?: number } = {}): string {
  const { taper = 1 } = opts;
  const r = rng(`strip:${seed}`);
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, line.length - 1)];
    const L = dist(a, b) || 1;
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const t = line.length > 1 ? i / (line.length - 1) : 0;
    const half = (w / 2) * (1 - (1 - taper) * t) * (1 + (r() - 0.5) * 0.16);
    left.push([line[i][0] + nx * half, line[i][1] + ny * half]);
    right.push([line[i][0] - nx * half, line[i][1] - ny * half]);
  }
  return smoothClosed([...left, ...right.reverse()], 0.6);
}

/**
 * A torn edge `width` long: a slow wave plus small fibrous teeth. Returns points from x=0 to x=width
 * around y=0 (positive y is down).
 */
export function tornEdge(width: number, seed: Seed, opts: { amp?: number; tooth?: number; step?: number; waves?: number; fine?: Seed } = {}): Pt[] {
  const { amp = 6, tooth = 1.8, step = 9, waves = 2.2, fine } = opts;
  const r = rng(`torn:${seed}`);
  const ph1 = r() * Math.PI * 2, ph2 = r() * Math.PI * 2;
  // `fine` reseeds only the small fibrous teeth: the same tear traced again with other fibres,
  // which is how the white core of the paper shows along a torn edge (see tornRim).
  const rt = fine === undefined ? r : rng(`torn-fine:${fine}`);
  const n = Math.max(2, Math.round(width / step));
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * width;
    const t = i / n;
    const y = Math.sin(t * Math.PI * waves + ph1) * amp * 0.7 + Math.sin(t * Math.PI * waves * 2.3 + ph2) * amp * 0.3 + (rt() - 0.5) * 2 * tooth;
    pts.push([x, y]);
  }
  return pts;
}

/**
 * A sheet `w` x `h` whose top edge is torn (`amp` deep) and whose other three sides are plain.
 * `fine` + `lift` trace the same tear a little higher with other fibres: draw that first in
 * paper.white and the torn edge shows the paper's white core (see tornRim).
 */
export function tornSheet(w: number, h: number, seed: Seed, opts: { amp?: number; tooth?: number; top?: number; fine?: Seed; lift?: number } = {}): string {
  const { amp = 6, tooth = 1.8, top = amp + tooth, fine, lift = 0 } = opts;
  const edge = tornEdge(w + 20, seed, { amp, tooth, fine });
  return `M${P([-10, h + 10])} ${edge.map(([x, y]) => `L${P([x - 10, y + top - lift])}`).join(" ")} L${P([w + 10, h + 10])} Z`;
}

/** The crest of hillPath as points from x = -20 to w + 20. */
export function hillCrest(w: number, h: number, seed: Seed, opts: { crest?: number; rise?: number; amp?: number; tooth?: number; fine?: Seed; lift?: number } = {}): Pt[] {
  const { crest = 0.3, rise = 0.25, amp = 3, tooth = 1.6, fine, lift = 0 } = opts;
  const r = rng(`hill:${seed}`);
  const peak = 0.25 + r() * 0.5;
  return tornEdge(w + 40, seed, { amp, tooth, step: 12, waves: 5, fine }).map(([x, y]) => {
    const t = (x - 20) / w;
    const roll = Math.cos((t - peak) * Math.PI * 1.15);
    return [x - 20, h * crest + h * rise * (1 - Math.max(roll, 0)) + y - lift] as Pt;
  });
}

/** A closed piece of land: the crest points, then straight down to `bottom` and back. */
export function landPath(crest: Pt[], bottom: number): string {
  const a = crest[0], b = crest[crest.length - 1];
  return `M${P([a[0], bottom])} ${crest.map((p) => `L${P(p)}`).join(" ")} L${P([b[0], bottom])} Z`;
}

/** A hill: a rolling torn crest from left to right at height `crest` (fraction of h from the top). */
export function hillPath(w: number, h: number, seed: Seed, opts: { crest?: number; rise?: number; amp?: number; tooth?: number; fine?: Seed; lift?: number } = {}): string {
  return landPath(hillCrest(w, h, seed, opts), h + 20);
}

/**
 * Points along a designed crest y = f(x) for x in [-20, w + 20], torn: a slow wobble plus fibrous
 * teeth. Scenes use this when the hill shape is part of the composition (signposts stand on it).
 */
export function crestAlong(w: number, f: (x: number) => number, seed: Seed, opts: { amp?: number; tooth?: number; step?: number; fine?: Seed; lift?: number } = {}): Pt[] {
  const { amp = 2.6, tooth = 1.5, step = 11, fine, lift = 0 } = opts;
  return tornEdge(w + 40, seed, { amp, tooth, step, waves: Math.max(2, w / 150), fine })
    .map(([x, y]) => [x - 20, f(x - 20) + y - lift] as Pt);
}

/**
 * A brush stroke along a line: a ribbon that swells in the middle and tapers to both ends, with a
 * slightly uneven width. Laid in a lighter or darker shade over a big paper piece it reads as the
 * painted tissue of a Carle collage (texture from paint, never from a gradient).
 */
export function brushStroke(line: Pt[], w: number, seed: Seed): string {
  const r = rng(`brush:${seed}`);
  const n = line.length;
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, n - 1)];
    const L = dist(a, b) || 1;
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const t = n > 1 ? i / (n - 1) : 0.5;
    const half = (w / 2) * Math.pow(Math.sin(Math.PI * Math.min(Math.max(t, 0.05), 0.95)), 0.55) * (0.8 + r() * 0.4);
    left.push([line[i][0] + nx * half, line[i][1] + ny * half]);
    right.push([line[i][0] - nx * half, line[i][1] - ny * half]);
  }
  return smoothClosed([...left, ...right.reverse()], 0.6);
}

/**
 * Painted strokes that follow a crest, row after row below it (a hill's contour brushwork).
 * Returns path strings; callers alternate a lighter and a darker shade of the hill's paper.
 */
export function contourStrokes(crest: Pt[], seed: Seed, opts: { rows?: number; gap?: number; first?: number; width?: number; perRow?: number } = {}): string[] {
  const { rows = 4, gap = 26, first = 16, width = 5, perRow = 2 } = opts;
  const r = rng(`contour:${seed}`);
  const n = crest.length;
  const out: string[] = [];
  for (let k = 0; k < rows; k++) {
    const dy = first + k * gap + (r() - 0.5) * gap * 0.3;
    for (let j = 0; j < perRow; j++) {
      const len = Math.max(4, Math.floor(n * (0.1 + r() * 0.22)));
      const i0 = Math.floor(((j + r() * 0.8) / perRow) * (n - len));
      const wob = r() * Math.PI * 2;
      const line: Pt[] = crest.slice(i0, i0 + len).map(([x, y], i) => [x, y + dy + Math.sin(i * 0.5 + wob) * 1.6]);
      out.push(brushStroke(line, width * (0.6 + r() * 0.7), `${seed}-${k}-${j}`));
    }
  }
  return out;
}

/** Painted strokes across a w x h sheet at an angle (degrees), kept `inset` away from its edges. */
export function sheetStrokes(w: number, h: number, seed: Seed, opts: { count?: number; angle?: number; width?: number; inset?: number } = {}): string[] {
  const { count = 6, angle = -8, width = 6, inset = 10 } = opts;
  const r = rng(`sheet-strokes:${seed}`);
  const a = (angle * Math.PI) / 180;
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const len = (0.25 + r() * 0.4) * w;
    const cx = inset + len / 2 * Math.abs(Math.cos(a)) + r() * Math.max(1, w - 2 * inset - len * Math.abs(Math.cos(a)));
    const cy = inset + width + r() * Math.max(1, h - 2 * inset - 2 * width - Math.abs(Math.sin(a)) * len);
    const m = 6;
    const line: Pt[] = Array.from({ length: m + 1 }, (_, k) => {
      const t = k / m - 0.5;
      return [cx + Math.cos(a) * len * t, cy + Math.sin(a) * len * t + Math.sin(k * 1.3 + i) * 1.2];
    });
    out.push(brushStroke(line, width * (0.6 + r() * 0.7), `${seed}-s${i}`));
  }
  return out;
}

/** A small rotation in degrees, ±1.5 to ±3, chosen from the seed. Never apply to taught letters. */
export function tiltFor(seed: Seed, min = 1.5, max = 3): number {
  const r = rng(`tilt:${seed}`);
  const mag = min + r() * (max - min);
  return r() < 0.5 ? -mag : mag;
}

/** Pick deterministically from a list. */
export function pick<T>(list: readonly T[], seed: Seed): T {
  return list[seedNum(seed) % list.length];
}

/**
 * A torn note: three scissor-cut sides and a torn bottom edge, with an optional tail at the
 * bottom-left (a speech note pointing down at Pip). The note fills [0,w] x [0,h - tail].
 */
export function tornNote(w: number, h: number, seed: Seed, opts: { tail?: number; tailX?: number } = {}): string {
  const { tail = 0, tailX = 60 } = opts;
  const r = rng(`note:${seed}`);
  const bh = h - tail;
  const j = () => (r() - 0.5) * 2.4;
  const top: Pt[] = [[2 + j(), 2 + Math.abs(j())], [w * 0.5, 1 + Math.abs(j())], [w - 2 + j(), 2 + Math.abs(j())]];
  const right: Pt[] = [[w - 1 - Math.abs(j()), bh * 0.5]];
  const torn = tornEdge(w - 4, `${seed}-b`, { amp: 2.2, tooth: 1.6, step: 8, waves: 3 }).map(([x, y]) => [w - 2 - x, bh - 4 + y] as Pt);
  const pts: Pt[] = [...top, ...right];
  let d = `M${P(pts[0])}`;
  for (const p of pts.slice(1)) d += ` L${P(p)}`;
  let tailDone = tail <= 0;
  for (const p of torn) {
    if (!tailDone && p[0] < tailX + 8) {
      // the tail: a cut triangle pointing down and to the left
      d += ` L${P([tailX + 8, bh - 3])} L${P([tailX - 12, h - 1])} L${P([tailX - 6, bh - 3])}`;
      tailDone = true;
      continue;
    }
    if (tail > 0 && p[0] > tailX - 6 && p[0] < tailX + 8) continue;
    d += ` L${P(p)}`;
  }
  d += ` L${P([1 + Math.abs(j()), bh * 0.5])} Z`;
  return d;
}
