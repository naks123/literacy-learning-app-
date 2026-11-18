// Scenery: torn-paper land, one static paper sun, bushes, trees, flowers, clouds. Nothing here moves.
// Land is built the way a collage artist builds it: a sheet of painted paper, torn along the top so
// a thin white core shows on the tear, with a few brush strokes of a lighter and a darker shade laid
// along its contour (texture from paint, never from a gradient), and small cut grass tufts.
import { memo } from "react";
import Svg, { G } from "react-native-svg";
import { Cut, Stacked } from "../cut";
import { brushStroke, contourStrokes, crestAlong, cutBlob, cutPoly, cutStrip, hillCrest, landPath, rng, type Pt } from "../paper";
import { paper, shade, tone, toneDeep, toneTint } from "../../theme/tokens";

export interface LandLayer {
  /** The torn crest, left to right (from crestAlong or hillCrest). */
  crest: Pt[];
  /** The same tear traced a little higher with other fibres (the white core). Optional. */
  rim?: Pt[];
  fill: string;
  seed: string;
  /** Rows of painted contour strokes (0 for none). */
  strokes?: number;
  /** Grass tufts along the crest (count). */
  tufts?: number;
  tuftColor?: string;
}

/** One torn layer of land: white core on the tear, the painted sheet, its brushwork and tufts. */
export function Land({ layer, bottom, s = 1 }: { layer: LandLayer; bottom: number; s?: number }) {
  const { crest, rim, fill, seed, strokes = 3, tufts = 0, tuftColor } = layer;
  const strokesD = strokes > 0 ? contourStrokes(crest, seed, { rows: strokes, gap: 30 * s, first: 18 * s, width: 7 * s, perRow: 3 }) : [];
  return (
    <G>
      {rim && <Cut d={landPath(rim, bottom)} fill={paper.white} />}
      <Cut d={landPath(crest, bottom)} fill={fill} />
      {strokesD.map((d, i) => <Cut key={i} d={d} fill={shade(fill, i % 2 ? -0.07 : 0.14)} />)}
      {tufts > 0 && <Tufts crest={crest} n={tufts} seed={`${seed}-tufts`} color={tuftColor ?? shade(fill, -0.18)} s={s} />}
    </G>
  );
}

/** Small cut grass tufts (three blades each) standing on a crest. */
export function Tufts({ crest, n, seed, color, s = 1 }: { crest: Pt[]; n: number; seed: string; color: string; s?: number }) {
  const r = rng(seed);
  const out = Array.from({ length: n }, (_, i) => {
    const k = Math.floor(((i + 0.2 + r() * 0.6) / n) * (crest.length - 1));
    const [x, y] = crest[k];
    const h = (9 + r() * 8) * s, w = (4 + r() * 2) * s;
    const blades: Pt[] = [];
    for (let b = -1; b <= 1; b++) {
      const bx = x + b * w * 1.1;
      blades.push([bx - w * 0.5, y + 3 * s], [bx + b * w * 0.7, y - h * (b === 0 ? 1 : 0.7)], [bx + w * 0.5, y + 3 * s]);
    }
    return <Cut key={i} d={cutPoly(blades, `${seed}-${i}`, { jitter: 0.4, round: 0.8 })} fill={color} />;
  });
  return <>{out}</>;
}

/** A designed crest y = f(x) with its white-core rim, ready for <Land>. */
export function designedLayer(w: number, f: (x: number) => number, seed: string, fill: string, more: Partial<LandLayer> = {}, s = 1): LandLayer {
  return {
    crest: crestAlong(w, f, seed),
    rim: crestAlong(w, f, seed, { fine: `${seed}-rim`, lift: 2.6 * s }),
    fill, seed, ...more,
  };
}

/** Two torn hills filling the bottom `frac` of a w x h area: leaf tint behind, kraft in front. */
export const Hills = memo(function Hills({ w, h, frac = 0.45, seed = "hills", front = paper.kraft, back = toneTint.leaf }: { w: number; h: number; frac?: number; seed?: string; front?: string; back?: string }) {
  const hh = h * frac;
  const backOpts = { crest: 0.02, rise: 0.3, amp: 3 };
  const frontOpts = { crest: 0.36, rise: 0.22, amp: 3 };
  const back_: LandLayer = { crest: hillCrest(w, hh, `${seed}-back`, backOpts), rim: hillCrest(w, hh, `${seed}-back`, { ...backOpts, fine: "rim", lift: 2.6 }), fill: back, seed: `${seed}-back`, strokes: 3, tufts: Math.round(w / 140) };
  const front_: LandLayer = { crest: hillCrest(w, hh, `${seed}-front-sh`, frontOpts), rim: hillCrest(w, hh, `${seed}-front-sh`, { ...frontOpts, fine: "rim", lift: 2.6 }), fill: front, seed: `${seed}-front`, strokes: 2 };
  return (
    <Svg width={w} height={hh} style={{ position: "absolute", left: 0, bottom: 0 }} pointerEvents="none">
      <Land layer={back_} bottom={hh + 20} />
      <G transform="translate(0 4)"><Cut d={landPath(front_.crest, hh + 20)} fill={paper.shadow} /></G>
      <G transform="translate(0 8)"><Land layer={front_} bottom={hh + 20} /></G>
    </Svg>
  );
});

/** A static paper sun: slim cut rays around a two-paper disc with a painted swirl. */
export const PaperSun = memo(function PaperSun({ size }: { size: number }) {
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r1 = 33, r2 = i % 2 ? 50 : 56;
    const w = 0.13;
    const pts: Pt[] = [
      [60 + Math.cos(a - w) * r1, 60 + Math.sin(a - w) * r1],
      [60 + Math.cos(a) * r2, 60 + Math.sin(a) * r2],
      [60 + Math.cos(a + w) * r1, 60 + Math.sin(a + w) * r1],
    ];
    return <Cut key={i} d={cutPoly(pts, `ray${i}`, { jitter: 0.8, round: 1.5 })} fill={i % 2 ? toneTint.marigold : tone.marigold} />;
  });
  const swirl: Pt[] = Array.from({ length: 9 }, (_, i) => {
    const a = -2.4 + i * 0.42, r = 24 - i * 0.6;
    return [60 + Math.cos(a) * r, 60 + Math.sin(a) * r];
  });
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" pointerEvents="none">
      <Stacked>
        {rays}
        <Cut d={cutBlob(60, 60, 36, 36, "sun-disc", { n: 13, wob: 0.025 })} fill={tone.marigold} />
      </Stacked>
      <Cut d={cutBlob(57, 57, 27, 26, "sun-in", { n: 11, wob: 0.03 })} fill={toneTint.marigold} />
      <Cut d={brushStroke(swirl, 5, "sun-swirl")} fill={tone.marigold} />
    </Svg>
  );
});

/** A paper bush: overlapping leaf blobs with two painted strokes. */
export const Bush = memo(function Bush({ size, seed = "bush", dark = toneDeep.leaf, light = tone.leaf }: { size: number; seed?: string; dark?: string; light?: string }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 120 74" pointerEvents="none">
      <Stacked>
        <Cut d={cutBlob(34, 48, 30, 25, `${seed}1`, { n: 10, wob: 0.06 })} fill={dark} />
        <Cut d={cutBlob(86, 50, 29, 23, `${seed}2`, { n: 10, wob: 0.06 })} fill={dark} />
        <Cut d={cutBlob(60, 37, 34, 30, `${seed}3`, { n: 11, wob: 0.06 })} fill={light} />
        <Cut d={cutBlob(25, 58, 20, 15, `${seed}4`, { n: 9, wob: 0.06 })} fill={light} />
        <Cut d={cutBlob(97, 60, 20, 13, `${seed}5`, { n: 9, wob: 0.06 })} fill={light} />
      </Stacked>
      <Cut d={brushStroke([[40, 30], [52, 24], [66, 23], [78, 28]], 5, `${seed}-b1`)} fill={shade(light, 0.2)} />
      <Cut d={brushStroke([[44, 46], [58, 42], [74, 44]], 4, `${seed}-b2`)} fill={shade(light, -0.12)} />
    </Svg>
  );
});

/**
 * A cut-paper tree: a tapering trunk with one branch, and a crown of three overlapping painted
 * blobs. viewBox 120 x 160; `size` is the width.
 */
export const PaperTree = memo(function PaperTree({ size, seed = "tree", crown = tone.leaf, deep = toneDeep.leaf }: { size: number; seed?: string; crown?: string; deep?: string }) {
  const r = rng(seed);
  const lean = (r() - 0.5) * 8;
  const trunk = shade(tone.sand, -0.42);
  return (
    <Svg width={size} height={size * (160 / 120)} viewBox="0 0 120 160" pointerEvents="none">
      <Stacked>
        <Cut d={cutStrip([[60, 158], [59 + lean * 0.3, 120], [60 + lean, 70]], 14, `${seed}-trunk`, { taper: 0.55 })} fill={trunk} />
        <Cut d={cutStrip([[60 + lean * 0.4, 104], [76, 88], [86, 80]], 6, `${seed}-branch`, { taper: 0.5 })} fill={trunk} />
        <Cut d={cutBlob(38 + lean, 62, 30, 26, `${seed}-c1`, { n: 10, wob: 0.07 })} fill={deep} />
        <Cut d={cutBlob(84 + lean, 60, 30, 27, `${seed}-c2`, { n: 10, wob: 0.07 })} fill={deep} />
        <Cut d={cutBlob(60 + lean, 40, 38, 34, `${seed}-c3`, { n: 12, wob: 0.06 })} fill={crown} />
      </Stacked>
      <Cut d={brushStroke([[34 + lean, 40], [48 + lean, 28], [66 + lean, 22], [82 + lean, 28]], 6, `${seed}-p1`)} fill={shade(crown, 0.22)} />
      <Cut d={brushStroke([[36 + lean, 56], [54 + lean, 50], [76 + lean, 52], [90 + lean, 60]], 5, `${seed}-p2`)} fill={shade(crown, -0.1)} />
      <Cut d={brushStroke([[57 + lean * 0.4, 150], [58 + lean * 0.6, 120], [60 + lean * 0.9, 90]], 3, `${seed}-p3`)} fill={shade(trunk, 0.18)} />
    </Svg>
  );
});

/** A small paper flower: a stem, a leaf, five petals and a center. viewBox 40 x 60. */
export const PaperFlower = memo(function PaperFlower({ size, seed = "flower", petal = tone.rose, center = tone.marigold }: { size: number; seed?: string; petal?: string; center?: string }) {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    return <Cut key={i} d={cutBlob(20 + Math.cos(a) * 7, 16 + Math.sin(a) * 7, 6, 5, `${seed}-pt${i}`, { n: 7, wob: 0.08, rot: a })} fill={petal} />;
  });
  return (
    <Svg width={size} height={size * 1.5} viewBox="0 0 40 60" pointerEvents="none">
      <Stacked offset={[1.4, 1.8]}>
        <Cut d={cutStrip([[20, 58], [21, 40], [20, 20]], 2.6, `${seed}-stem`)} fill={toneDeep.leaf} />
        <Cut d={cutPoly([[21, 44], [31, 36], [34, 38], [24, 46]], `${seed}-leaf`, { smooth: true, jitter: 0.4 })} fill={tone.leaf} />
        {petals}
        <Cut d={cutBlob(20, 16, 4, 4, `${seed}-c`, { n: 7 })} fill={center} />
      </Stacked>
    </Svg>
  );
});

/** A flat paper cloud: three overlapping white blobs on a cream sky. Static. */
export const PaperCloud = memo(function PaperCloud({ size, seed = "cloud" }: { size: number; seed?: string }) {
  return (
    <Svg width={size} height={size * 0.5} viewBox="0 0 120 60" pointerEvents="none">
      <Stacked offset={[2, 2.5]} shadowColor={paper.line}>
        <Cut d={cutBlob(36, 38, 26, 16, `${seed}1`, { n: 9, wob: 0.05 })} fill={paper.white} />
        <Cut d={cutBlob(64, 28, 26, 22, `${seed}2`, { n: 10, wob: 0.05 })} fill={paper.white} />
        <Cut d={cutBlob(90, 40, 22, 14, `${seed}3`, { n: 9, wob: 0.05 })} fill={paper.white} />
      </Stacked>
    </Svg>
  );
});
