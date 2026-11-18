// The nine zoo habitats, one paper prop each, drawn from the friend's own habitat name:
// 1 Crayon Meadow, 2 Bunny Burrow, 3 Puppy Park, 4 Leafy Garden, 5 Detective Den,
// 6 Storybook Tree, 7 Moonlit Library, 8 Crystal Cove, 9 Champion Savanna.
// Every pen is a ground patch in the friend's colorway with its own prop behind the friend, so no
// two enclosures look alike, even before the friend is met (then the same scene is shown muted).
import { memo } from "react";
import Svg, { G } from "react-native-svg";
import { Cut, Stacked } from "./cut";
import { brushStroke, cutBlob, cutPoly, cutStrip, type Pt } from "./paper";
import { paper, shade, tone, toneDeep } from "../theme/tokens";

/** Mix two hex colors (t = 0 gives a, 1 gives b). */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => { const n = parseInt(h.replace("#", "").slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** Paper colors for a habitat: muted toward paper.line when the friend is not met yet. */
export function habitatColors(theme: string, met: boolean) {
  const m = (c: string) => (met ? c : mix(c, paper.line, 0.72));
  return {
    ground: m(shade(theme, 0.66)),
    groundDeep: m(shade(theme, 0.48)),
    main: m(shade(theme, 0.25)),
    light: m(shade(theme, 0.55)),
    deep: m(shade(theme, -0.25)),
    wood: m(shade(tone.sand, -0.4)),
    leaf: m(tone.leaf),
    leafDeep: m(toneDeep.leaf),
    warm: m(tone.marigold),
    rose: m(tone.rose),
    pond: m(tone.pond),
  };
}

type C = ReturnType<typeof habitatColors>;

function Prop({ level, c }: { level: number; c: C }) {
  switch (level) {
    case 1: { // three big crayons standing in the meadow
      const crayon = (x: number, tilt: number, col: string, k: string) => {
        const t = (tilt * Math.PI) / 180, dx = Math.sin(t), dy = -Math.cos(t);
        const b: Pt = [x, 96], top: Pt = [x + dx * 58, 96 + dy * 58], tip: Pt = [x + dx * 74, 96 + dy * 74];
        const nx = -dy * 7, ny = dx * 7;
        return (
          <G key={k}>
            <Cut d={cutPoly([[b[0] - nx, b[1] - ny], [top[0] - nx, top[1] - ny], [top[0] + nx, top[1] + ny], [b[0] + nx, b[1] + ny]], `cr-${k}`, { jitter: 0.5, round: 1.5 })} fill={col} />
            <Cut d={cutPoly([[top[0] - nx, top[1] - ny], [tip[0], tip[1]], [top[0] + nx, top[1] + ny]], `cr-tip-${k}`, { jitter: 0.4, round: 1 })} fill={col} />
            <Cut d={cutPoly([[top[0] - nx * 1.05 - dx * 10, top[1] - ny * 1.05 - dy * 10], [top[0] - nx * 1.05, top[1] - ny * 1.05], [top[0] + nx * 1.05, top[1] + ny * 1.05], [top[0] + nx * 1.05 - dx * 10, top[1] + ny * 1.05 - dy * 10]], `cr-band-${k}`, { jitter: 0.3, round: 0.5 })} fill={paper.white} />
          </G>
        );
      };
      return <>{crayon(22, -14, c.rose, "a")}{crayon(98, 12, c.warm, "b")}{crayon(108, 24, c.main, "c")}</>;
    }
    case 2: // a grassy mound with the burrow's dark round door
      return (
        <>
          <Cut d={cutBlob(60, 92, 56, 40, "burrow-mound", { n: 12, wob: 0.05 })} fill={c.groundDeep} />
          <Cut d={cutBlob(92, 84, 14, 12, "burrow-door", { n: 9, wob: 0.06 })} fill={c.deep} />
          <Cut d={brushStroke([[24, 66], [42, 58], [62, 56]], 5, "burrow-b")} fill={c.light} />
        </>
      );
    case 3: // a kennel with a peaked roof, and a ball
      return (
        <>
          <Cut d={cutPoly([[14, 96], [14, 58], [52, 58], [52, 96]], "kennel-wall", { jitter: 0.6, round: 2 })} fill={c.main} />
          <Cut d={cutPoly([[8, 62], [33, 34], [58, 62]], "kennel-roof", { jitter: 0.6, round: 2 })} fill={c.deep} />
          <Cut d={cutBlob(33, 82, 10, 13, "kennel-door", { n: 9 })} fill={c.groundDeep} />
          <Cut d={cutBlob(102, 90, 8, 8, "kennel-ball", { n: 8 })} fill={c.rose} />
        </>
      );
    case 4: { // three giant garden leaves, one with a bite out of it
      const leaf = (base: Pt, tip: Pt, w: number, col: string, k: string) => {
        const mid: Pt = [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2];
        const L = Math.hypot(tip[0] - base[0], tip[1] - base[1]);
        const nx = -(tip[1] - base[1]) / L * w, ny = (tip[0] - base[0]) / L * w;
        return (
          <G key={k}>
            <Cut d={cutPoly([base, [mid[0] + nx, mid[1] + ny], tip, [mid[0] - nx, mid[1] - ny]], `leaf-${k}`, { smooth: true, jitter: 0.6 })} fill={col} />
            <Cut d={cutStrip([base, mid, tip], 2.2, `leaf-vein-${k}`, { taper: 0.3 })} fill={c.light} />
          </G>
        );
      };
      return <>{leaf([20, 98], [6, 34], 13, c.leafDeep, "a")}{leaf([100, 98], [116, 30], 14, c.leaf, "b")}{leaf([34, 98], [36, 48], 9, c.leaf, "c")}<Cut d={cutBlob(113, 46, 5, 5, "leaf-bite", { n: 7 })} fill={c.ground} /></>;
    }
    case 5: // a rocky den: a dark arch in a boulder, a small lamp stone
      return (
        <>
          <Cut d={cutPoly([[2, 98], [6, 50], [30, 26], [70, 22], [104, 40], [118, 98]], "den-rock", { smooth: true, jitter: 1 })} fill={c.main} />
          <Cut d={cutPoly([[78, 98], [80, 66], [94, 56], [106, 70], [106, 98]], "den-door", { smooth: true, jitter: 0.6 })} fill={c.deep} />
          <Cut d={brushStroke([[16, 52], [36, 36], [60, 32]], 6, "den-b")} fill={c.light} />
        </>
      );
    case 6: // the storybook tree: a wide trunk with a round door, a big crown
      return (
        <>
          <Cut d={cutStrip([[96, 100], [95, 70], [98, 40]], 18, "sb-trunk", { taper: 0.6 })} fill={c.wood} />
          <Cut d={cutBlob(96, 30, 26, 22, "sb-crown-a", { n: 11, wob: 0.07 })} fill={c.leafDeep} />
          <Cut d={cutBlob(80, 22, 22, 18, "sb-crown-b", { n: 10, wob: 0.07 })} fill={c.main} />
          <Cut d={cutBlob(18, 30, 15, 13, "sb-crown-c", { n: 10, wob: 0.07 })} fill={c.light} />
          <Cut d={cutStrip([[18, 100], [18, 60], [18, 40]], 7, "sb-trunk2", { taper: 0.6 })} fill={c.wood} />
        </>
      );
    case 7: // the moonlit library: a crescent moon and a leaning stack of books
      return (
        <>
          <Cut d={`${cutBlob(98, 24, 16, 16, "moon-a", { n: 11, wob: 0.02 })} ${cutBlob(106, 19, 13, 13, "moon-b", { n: 10, wob: 0.02, hole: true })}`} fill={c.warm} />
          <Cut d={cutPoly([[4, 98], [4, 86], [40, 85], [40, 98]], "book-1", { jitter: 0.4, round: 1.5 })} fill={c.deep} />
          <Cut d={cutPoly([[7, 86], [6, 75], [36, 73], [37, 85]], "book-2", { jitter: 0.4, round: 1.5 })} fill={c.rose} />
          <Cut d={cutPoly([[10, 75], [8, 64], [32, 61], [34, 73]], "book-3", { jitter: 0.4, round: 1.5 })} fill={c.main} />
        </>
      );
    case 8: // crystal cove: a cluster of pointed paper crystals
      return (
        <>
          <Cut d={cutPoly([[84, 98], [92, 40], [102, 30], [106, 98]], "cry-a", { jitter: 0.5, round: 1 })} fill={c.main} />
          <Cut d={cutPoly([[100, 98], [110, 58], [118, 52], [118, 98]], "cry-b", { jitter: 0.5, round: 1 })} fill={c.deep} />
          <Cut d={cutPoly([[4, 98], [10, 62], [20, 54], [24, 98]], "cry-c", { jitter: 0.5, round: 1 })} fill={c.light} />
          <Cut d={cutPoly([[92, 46], [100, 34], [101, 66]], "cry-a-hi", { jitter: 0.3, round: 0.6 })} fill={c.light} />
        </>
      );
    case 9: // champion savanna: a flat-topped acacia and tall grass
      return (
        <>
          <Cut d={cutStrip([[96, 100], [94, 64], [86, 40]], 6, "ac-trunk", { taper: 0.6 })} fill={c.wood} />
          <Cut d={cutStrip([[94, 66], [104, 50], [110, 40]], 4, "ac-branch", { taper: 0.6 })} fill={c.wood} />
          <Cut d={cutPoly([[62, 40], [74, 26], [112, 22], [124, 38]], "ac-crown", { smooth: true, jitter: 0.8 })} fill={c.leafDeep} />
          {[8, 18, 28].map((x, i) => <Cut key={i} d={cutPoly([[x - 4, 100], [x + (i - 1) * 3, 56 + i * 6], [x + 4, 100]], `sav-grass-${i}`, { jitter: 0.4, round: 0.8 })} fill={c.main} />)}
        </>
      );
    default:
      return null;
  }
}

/** The pen's ground patch plus its prop, in a 120 x 120 box. */
export const Habitat = memo(function Habitat({ level, theme, met, size }: { level: number; theme: string; met: boolean; size: number }) {
  const c = habitatColors(theme, met);
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Stacked offset={[1.6, 2]}>
        <Cut d={cutBlob(60, 98, 60, 21, `ground-${level}`, { n: 12, wob: 0.05 })} fill={c.ground} />
      </Stacked>
      <Cut d={brushStroke([[16, 102], [40, 98], [66, 100]], 4, `ground-b-${level}`)} fill={c.light} />
      <Stacked offset={[1.6, 2]}><Prop level={level} c={c} /></Stacked>
    </Svg>
  );
});

/**
 * A closed gate between two posts. Each friend's gate top is cut differently (arched, pointed,
 * stepped, flat with finials), so the locked pens are nine different gates, not one repeated box.
 */
export const ClosedGate = memo(function ClosedGate({ level, w, h, color }: { level: number; w: number; h: number; color: string }) {
  const post = shade(color, -0.3), slat = color, rail = shade(color, -0.18);
  const kind = (level - 1) % 4;
  const half = (side: 0 | 1) => {
    const x0 = side === 0 ? w * 0.1 : w * 0.5, x1 = side === 0 ? w * 0.5 : w * 0.9;
    const n = 4;
    return Array.from({ length: n }, (_, i) => {
      const a = x0 + ((x1 - x0) * i) / n + 1.5, b = x0 + ((x1 - x0) * (i + 1)) / n - 1.5;
      const m = (a + b) / 2;
      const t = Math.abs(m / w - 0.5) * 2; // 0 at the middle, 1 at the posts
      const topY = kind === 0 ? h * (0.04 + 0.22 * t * t) : kind === 1 ? h * (0.26 - 0.2 * t) : kind === 2 ? h * (0.1 + (i % 2) * 0.08) : h * 0.16;
      const pts: Pt[] = kind === 3
        ? [[a, h], [a, topY + 6], [m, topY - 6], [b, topY + 6], [b, h]]
        : [[a, h], [a, topY], [b, topY], [b, h]];
      return <Cut key={`${side}-${i}`} d={cutPoly(pts, `gate-${level}-${side}-${i}`, { jitter: 0.5, round: 1.2 })} fill={slat} />;
    });
  };
  return (
    <Svg width={w + 4} height={h + 4} pointerEvents="none">
      <Stacked offset={[2, 2.5]}>
        {half(0)}{half(1)}
        <Cut d={cutPoly([[w * 0.1, h * 0.42], [w * 0.9, h * 0.4], [w * 0.9, h * 0.5], [w * 0.1, h * 0.52]], `gate-${level}-r1`, { jitter: 0.5, round: 1 })} fill={rail} />
        <Cut d={cutPoly([[w * 0.1, h * 0.76], [w * 0.9, h * 0.74], [w * 0.9, h * 0.84], [w * 0.1, h * 0.86]], `gate-${level}-r2`, { jitter: 0.5, round: 1 })} fill={rail} />
        <Cut d={cutPoly([[0, h * 0.08], [w * 0.1, h * 0.06], [w * 0.1, h], [0, h]], `gate-${level}-pl`, { jitter: 0.5, round: 1.5 })} fill={post} />
        <Cut d={cutPoly([[w * 0.9, h * 0.06], [w, h * 0.08], [w, h], [w * 0.9, h]], `gate-${level}-pr`, { jitter: 0.5, round: 1.5 })} fill={post} />
        <Cut d={cutBlob(w * 0.05, h * 0.06, w * 0.06, w * 0.06, `gate-${level}-kl`, { n: 7 })} fill={post} />
        <Cut d={cutBlob(w * 0.95, h * 0.06, w * 0.06, w * 0.06, `gate-${level}-kr`, { n: 7 })} fill={post} />
        <Cut d={cutPoly([[w * 0.46, h * 0.36], [w * 0.54, h * 0.36], [w * 0.54, h * 0.58], [w * 0.46, h * 0.58]], `gate-${level}-latch`, { jitter: 0.4, round: 1.2 })} fill={tone.marigold} />
      </Stacked>
    </Svg>
  );
});
