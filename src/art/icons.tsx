// Kid icon set: cut-paper glyphs, one color, on a 48 x 48 grid. Kid screens use these instead of
// MaterialCommunityIcons (which stay in the grown-up area). Draw at 40 px or larger.
import { useMemo } from "react";
import Svg from "react-native-svg";
import { Cut } from "./cut";
import { cutBlob, cutPoly, cutStrip, smoothClosed, type Pt } from "./paper";
import { paper } from "../theme/tokens";

export type KidIconName =
  | "play" | "home" | "speaker" | "next" | "restart" | "hint" | "eraser" | "check" | "heart" | "star"
  | "paw" | "zoo" | "sounds" | "slideHand" | "turnSideways" | "mouth" | "party" | "plus" | "key" | "back";

export const KID_ICONS: KidIconName[] = [
  "play", "home", "speaker", "next", "restart", "hint", "eraser", "check", "heart", "star",
  "paw", "zoo", "sounds", "slideHand", "turnSideways", "mouth", "party", "plus", "key", "back",
];

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 10): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
const rect = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const join = (...ds: string[]) => ds.join(" ");

/** Path data per icon: [d, evenOdd]. Built once; the cut wobble is seeded by the icon name. */
function glyph(name: KidIconName): [string, boolean] {
  const s = name;
  switch (name) {
    case "play": return [cutPoly([[15, 9], [39, 24], [15, 39]], s, { jitter: 0.6, round: 4 }), false];
    case "next": return [cutPoly([[7, 19.5], [25, 19.5], [25, 10], [41, 24], [25, 38], [25, 28.5], [7, 28.5]], s, { jitter: 0.6, round: 2 }), false];
    case "back": return [cutPoly([[41, 19.5], [23, 19.5], [23, 10], [7, 24], [23, 38], [23, 28.5], [41, 28.5]], s, { jitter: 0.6, round: 2 }), false];
    case "home": return [join(
      cutPoly([[24, 6], [43, 22], [37.5, 22], [37.5, 41], [10.5, 41], [10.5, 22], [5, 22]], s, { jitter: 0.6, round: 2 }),
      cutPoly(rect(19.5, 28, 9, 13.5), `${s}d`, { jitter: 0.3, round: 1.5 }),
    ), true];
    case "speaker": return [join(
      cutPoly([[6, 18], [15, 18], [26, 8], [26, 40], [15, 30], [6, 30]], s, { jitter: 0.5, round: 2 }),
      cutStrip(arc(26, 24, 8, -45, 45, 6), 3.6, `${s}a`),
      cutStrip(arc(26, 24, 15, -50, 50, 8), 3.6, `${s}b`),
    ), false];
    case "restart": return [join(
      cutStrip(arc(24, 25, 13, -60, 225, 14), 6, s),
      cutPoly([[30, 4], [39, 15], [26, 17]], `${s}h`, { jitter: 0.4, round: 1.5 }),
    ), false];
    case "hint": return [join(
      cutBlob(24, 19, 12.5, 12.5, s, { n: 12, wob: 0.03 }),
      cutPoly([[17.5, 26], [30.5, 26], [29.5, 36], [18.5, 36]], `${s}n`, { jitter: 0.3, round: 2 }),
      cutPoly(rect(19.5, 38, 9, 4.5), `${s}b`, { jitter: 0.3, round: 1.5 }),
    ), false];
    case "eraser": return [join(
      cutPoly([[8, 30], [26, 10], [40, 22], [22, 42]], s, { jitter: 0.5, round: 3 }),
    ), false];
    case "check": return [cutStrip([[9, 25], [19.5, 35], [40, 12]], 7.5, s), false];
    case "heart": return [smoothClosed([[24, 41], [13, 32], [6.5, 22], [8, 12], [16, 8.5], [24, 15], [32, 8.5], [40, 12], [41.5, 22], [35, 32]], 0.9), false];
    case "star": {
      const pts: Pt[] = Array.from({ length: 10 }, (_, i) => {
        const a = ((-90 + i * 36) * Math.PI) / 180;
        const r = i % 2 ? 8.5 : 19;
        return [24 + Math.cos(a) * r, 25.5 + Math.sin(a) * r];
      });
      return [cutPoly(pts, s, { jitter: 0.5, round: 1.6 }), false];
    }
    case "paw": return [join(
      cutBlob(24, 31, 10, 8.5, s, { n: 9 }),
      cutBlob(11.5, 21, 4.2, 5.2, `${s}1`, { n: 7, rot: -0.4 }),
      cutBlob(19, 13, 4.2, 5.4, `${s}2`, { n: 7, rot: -0.15 }),
      cutBlob(29, 13, 4.2, 5.4, `${s}3`, { n: 7, rot: 0.15 }),
      cutBlob(36.5, 21, 4.2, 5.2, `${s}4`, { n: 7, rot: 0.4 }),
    ), false];
    case "zoo": return [join(
      // a bear's face: ears, head, and the muzzle and eyes cut out
      cutBlob(12, 13, 6, 6, `${s}e1`, { n: 8 }),
      cutBlob(36, 13, 6, 6, `${s}e2`, { n: 8 }),
      cutBlob(24, 26, 16, 14.5, s, { n: 12, wob: 0.03 }),
      cutBlob(18, 22, 2.4, 2.8, `${s}i1`, { n: 6, hole: true }),
      cutBlob(30, 22, 2.4, 2.8, `${s}i2`, { n: 6, hole: true }),
      cutBlob(24, 31.5, 6.5, 5, `${s}m`, { n: 8, hole: true }),
    ), false];
    case "sounds": return [join(
      // an open sticker book
      cutPoly([[4, 12], [16, 9], [23, 12.5], [23, 40], [16, 37], [4, 39]], s, { jitter: 0.4, round: 2 }),
      cutPoly([[25, 12.5], [32, 9], [44, 12], [44, 39], [32, 37], [25, 40]], `${s}r`, { jitter: 0.4, round: 2 }),
    ), false];
    case "slideHand": return [join(
      // a pointing finger
      cutPoly([[21, 5], [27, 5], [27.5, 22], [36, 22.5], [41, 26], [40, 38], [33, 44], [20, 44], [13, 35], [9.5, 27], [13, 25], [20, 30]], s, { jitter: 0.5, round: 2.6 }),
    ), false];
    case "turnSideways": return [join(
      cutPoly(rect(4, 15, 30, 21), s, { jitter: 0.4, round: 3 }),
      cutPoly(rect(8, 19, 22, 13), `${s}s`, { jitter: 0.3, round: 1.5 }),
      cutStrip(arc(30, 16, 11, -150, -40, 8), 3.8, `${s}a`),
      cutPoly([[37, 2], [44, 10], [35, 12.5]], `${s}h`, { jitter: 0.3, round: 1 }),
    ), true];
    case "mouth": return [join(
      smoothClosed([[5, 24], [14, 15.5], [24, 18], [34, 15.5], [43, 24], [34, 34], [24, 36], [14, 34]], 0.9),
      smoothClosed([[11, 24.5], [24, 22], [37, 24.5], [24, 29]], 0.9),
    ), true];
    case "party": return [join(
      cutPoly([[6, 43], [15, 17], [32, 34]], s, { jitter: 0.5, round: 2 }),
      cutBlob(34, 10, 3.4, 3.4, `${s}1`, { n: 6 }),
      cutPoly([[40, 18], [45, 20], [43, 25], [38, 23]], `${s}2`, { jitter: 0.3, round: 1 }),
      cutPoly([[22, 5], [27, 6], [25, 12], [20, 11]], `${s}3`, { jitter: 0.3, round: 1 }),
      cutStrip([[37, 30], [41, 33], [44, 31]], 3, `${s}4`),
    ), false];
    case "plus": return [join(
      cutPoly(rect(20, 7, 8, 34), s, { jitter: 0.5, round: 2 }),
      cutPoly(rect(7, 20, 34, 8), `${s}h`, { jitter: 0.5, round: 2 }),
    ), false];
    case "key": return [join(
      cutBlob(15, 24, 10, 10, s, { n: 10 }),
      cutBlob(15, 24, 4, 4, `${s}h`, { n: 7, hole: true }),
      cutPoly([[23, 21], [43, 21], [43, 27], [40, 27], [40, 32], [35, 32], [35, 27], [23, 27]], `${s}s`, { jitter: 0.4, round: 1 }),
    ), false];
  }
}

/** A kid icon. `color` defaults to paper white, for use on a colored paper disc. */
export function KidIcon({ name, size = 48, color = paper.white }: { name: KidIconName; size?: number; color?: string }) {
  const [d, evenOdd] = useMemo(() => glyph(name), [name]);
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Cut d={d} fill={color} evenOdd={evenOdd} />
    </Svg>
  );
}
