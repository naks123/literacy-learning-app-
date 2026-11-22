// Small paper props the kid screens share: a push pin, cork flecks, a kraft tag for quiet
// grown-up controls, a torn title strip and a wooden signpost. All flat paper, no motion.
import { memo } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import Svg, { G } from "react-native-svg";
import { Cut, Ink, Stacked } from "../../art/cut";
import { KidIcon, type KidIconName } from "../../art/icons";
import { cutBlob, cutPoly, cutStrip, rng, type Pt, type Seed } from "../../art/paper";
import { say, sfx } from "../../lib/audio/audio";
import { font, ink, paper, shade, tone, toneDeep, toneTint } from "../../theme/tokens";
import { PaperSheet, usePressValue } from "./PaperSheet";
import { useScale } from "./scale";

/** A round paper push pin (a perfect circle is allowed), with a lighter paper dot on top. */
export function Pin({ d, color = tone.tomato, seed = "pin" }: { d: number; color?: string; seed?: Seed }) {
  return (
    <Svg width={d + 3} height={d + 4} viewBox="0 0 27 28" pointerEvents="none">
      <Stacked offset={[2, 2.6]}>
        <Cut d={cutBlob(12, 12, 11, 11, `${seed}`, { n: 9, wob: 0.03 })} fill={color} />
      </Stacked>
      <Cut d={cutBlob(9.5, 9.5, 3.6, 3.2, `${seed}-hi`, { n: 6 })} fill={toneTint.tomato} opacity={0.95} />
    </Svg>
  );
}

/** Cork: a scatter of darker and lighter flecks over the sand board, drawn once. */
export const CorkFlecks = memo(function CorkFlecks({ w, h, seed = "cork" }: { w: number; h: number; seed?: string }) {
  const r = rng(seed);
  const n = Math.round((w * h) / 5200);
  const bits = Array.from({ length: n }, (_, i) => {
    const x = r() * w, y = r() * h, rr = 1.2 + r() * 2.6;
    const c = r() < 0.6 ? toneDeep.sand : toneTint.sand;
    return <Cut key={i} d={cutBlob(x, y, rr * (0.8 + r() * 0.6), rr, `${seed}${i}`, { n: 6, wob: 0.12 })} fill={c} opacity={0.55} />;
  });
  return <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">{bits}</Svg>;
});

/** A wooden frame around the cork board: four kraft-brown strips. */
export const BoardFrame = memo(function BoardFrame({ w, h, t }: { w: number; h: number; t: number }) {
  const wood = toneDeep.sand;
  const edge = (pts: Pt[], s: string) => <Cut d={cutPoly(pts, s, { jitter: 0.8, round: 1.5 })} fill={wood} />;
  return (
    <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
      {edge([[0, 0], [w, 0], [w - t, t], [t, t]], "fr-t")}
      {edge([[w, 0], [w, h], [w - t, h - t], [w - t, t]], "fr-r")}
      {edge([[0, h], [w, h], [w - t, h - t], [t, h - t]], "fr-b")}
      {edge([[0, 0], [t, t], [t, h - t], [0, h]], "fr-l")}
      <G opacity={0.5}>
        <Cut d={cutPoly([[t * 0.5, t * 0.35], [w - t * 0.5, t * 0.35], [w - t * 0.5, t * 0.48], [t * 0.5, t * 0.48]], "fr-grain", { jitter: 0.4, round: 0.5 })} fill={paper.shadow} />
      </G>
    </Svg>
  );
});

/**
 * A quiet kraft tag for grown-up controls (Add a reader, Grown-ups): a punched tag on a string,
 * small on purpose so children do not mistake it for a game.
 */
export function PaperTag({ label, icon, onPress, seed, tilt = -3 }: { label: string; icon: KidIconName; onPress: () => void; seed: string; tilt?: number }) {
  const s = useScale();
  const p = usePressValue();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { sfx("tap"); onPress(); }}
      onPressIn={p.onPressIn} onPressOut={p.onPressOut} hitSlop={8}>
      <PaperSheet seed={seed} fill={paper.kraft} tilt={tilt} pressed={p.v}
        contentStyle={{ flexDirection: "row", alignItems: "center", gap: 10 * s, paddingLeft: 30 * s, paddingRight: 20 * s, minHeight: Math.max(64, 66 * s) }}
        decor={(_, h) => <Cut d={cutBlob(14 * s, h / 2, 5 * s, 5 * s, `${seed}-hole`, { n: 7 })} fill={tone.sand} />}>
        <KidIcon name={icon} size={Math.max(30, 32 * s)} color={ink.soft} />
        <Text style={{ fontFamily: font.display, fontSize: Math.max(16, 20 * s), color: ink.base }}>{label}</Text>
      </PaperSheet>
    </Pressable>
  );
}

/** A torn strip of paper with a display title on it, pinned at both ends. */
export function TitleStrip({ text, fill = tone.marigold, seed = "title", size: fs, tilt = -2 }: { text: string; fill?: string; seed?: string; size: number; tilt?: number }) {
  return (
    <View style={{ alignSelf: "flex-start" }}>
      <PaperSheet seed={seed} fill={fill} tilt={tilt} roughness={0.03}
        contentStyle={{ paddingHorizontal: fs * 0.55, paddingTop: fs * 0.12, paddingBottom: fs * 0.16 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.displayHeavy, fontSize: fs, color: ink.base, letterSpacing: 0.5 }}>{text}</Text>
      </PaperSheet>
      <View style={{ position: "absolute", left: -fs * 0.1, top: -fs * 0.08 }} pointerEvents="none"><Pin d={fs * 0.36} seed={`${seed}-p1`} color={tone.pond} /></View>
      <View style={{ position: "absolute", right: -fs * 0.12, top: -fs * 0.14 }} pointerEvents="none"><Pin d={fs * 0.36} seed={`${seed}-p2`} color={tone.pond} /></View>
    </View>
  );
}

/** A wooden signpost: a post with an arrow-cut board carrying a kid icon (and a small word for grown-ups). */
export function Signpost({ icon, label, onPress, fill, seed, flip, post = 64 }: { icon: KidIconName; label: string; onPress: () => void; fill: string; seed: string; flip?: boolean; /** post length at scale 1 */ post?: number }) {
  const s = useScale();
  const p = usePressValue();
  const W = 214 * s, H = 100 * s, postH = post * s, M = 6;
  const board: Pt[] = flip
    ? [[W * 0.15, 2], [W - 2, H * 0.05], [W - 3, H - 2], [W * 0.15, H - 4], [2, H * 0.5]]
    : [[2, H * 0.05], [W * 0.85, 2], [W - 2, H * 0.5], [W * 0.85, H - 4], [3, H - 2]];
  const d = cutPoly(board, `${seed}-arrow`, { jitter: 0.8, round: 5 });
  const fg = fill === tone.marigold || fill === tone.sand ? ink.base : paper.white;
  const tx = p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 3] });
  const ty = p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { sfx("tap"); onPress(); }}
      onLongPress={() => say(label)} delayLongPress={600} onPressIn={p.onPressIn} onPressOut={p.onPressOut}
      style={{ width: W + M, height: H + postH }}>
      <Svg width={W + M} height={H + postH} style={{ position: "absolute", left: 0, top: 0 }}>
        <Stacked>
          <Cut d={cutPoly([[W / 2 - 9 * s, H * 0.6], [W / 2 + 9 * s, H * 0.6], [W / 2 + 10 * s, H + postH - 5], [W / 2 - 10 * s, H + postH - 5]], `${seed}-post`, { jitter: 0.6, round: 1.5 })} fill={toneDeep.sand} />
        </Stacked>
        <G transform="translate(3 4)"><Cut d={d} fill={paper.shadow} /></G>
      </Svg>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: [{ translateX: tx }, { translateY: ty }] }}>
        <Svg width={W} height={H} style={{ position: "absolute" }}><Cut d={d} fill={fill} /></Svg>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 * s, paddingRight: flip ? 0 : 22 * s, paddingLeft: flip ? 22 * s : 0 }}>
          <KidIcon name={icon} size={Math.max(44, 54 * s)} color={fg} />
          {/* The word ("My Zoo", "My Sounds") was removed for readability by young users; it stays the
              spoken (tap) and screen-reader label. The icon carries the meaning. */}
        </View>
      </Animated.View>
    </Pressable>
  );
}

/**
 * A paper bunting swagged across the board: a sagging string with cut pennants in the tones.
 * Ink string (a drawn detail), paper flags with the stacked shadow.
 */
export const Bunting = memo(function Bunting({ w, sag, flag, seed = "bunting" }: { w: number; sag: number; flag: number; seed?: string }) {
  const r = rng(seed);
  const n = Math.max(3, Math.floor(w / (flag * 1.25)));
  const y = (x: number) => sag * 4 * (x / w) * (1 - x / w) + 4;
  const colors = [tone.tomato, tone.marigold, tone.leaf, tone.pond, tone.rose, tone.plum, tone.teal];
  const flags = Array.from({ length: n }, (_, i) => {
    const x0 = ((i + 0.12) / n) * w, x1 = ((i + 0.88) / n) * w, xm = (x0 + x1) / 2;
    const len = flag * (1.1 + r() * 0.15);
    return <Cut key={i} d={cutPoly([[x0, y(x0)], [x1, y(x1)], [xm + (r() - 0.5) * 4, y(xm) + len]], `${seed}-${i}`, { jitter: 0.6, round: 1.5 })} fill={colors[i % colors.length]} />;
  });
  const str = Array.from({ length: 25 }, (_, i) => { const x = (i / 24) * w; return `${i ? "L" : "M"}${x.toFixed(1)} ${y(x).toFixed(1)}`; }).join(" ");
  return (
    <Svg width={w + 4} height={sag + flag * 1.4 + 10} pointerEvents="none">
      <Ink d={str} stroke w={2} color={ink.soft} />
      <Stacked offset={[2, 2.6]}>{flags}</Stacked>
    </Svg>
  );
});

/** A child's painting pinned to the board: hills, a sun and a tree in loose cut paper on a white sheet. */
export const PinnedPainting = memo(function PinnedPainting({ w, seed = "painting", tilt = 3 }: { w: number; seed?: string; tilt?: number }) {
  const h = w * 0.78;
  return (
    <View style={{ width: w, height: h, transform: [{ rotate: `${tilt}deg` }] }} pointerEvents="none">
      <PaperSheet seed={seed} w={w} h={h} fill={paper.white}>
        <Svg width={w} height={h} viewBox="0 0 120 94" style={{ position: "absolute" }}>
          <Cut d={cutBlob(92, 24, 12, 12, `${seed}-sun`, { n: 9, wob: 0.08 })} fill={tone.marigold} />
          <Cut d={cutPoly([[6, 84], [6, 58], [30, 44], [58, 56], [80, 46], [114, 58], [114, 84]], `${seed}-hill`, { smooth: true, jitter: 1.4 })} fill={tone.leaf} />
          <Cut d={cutPoly([[6, 84], [6, 70], [40, 64], [76, 72], [114, 66], [114, 84]], `${seed}-hill2`, { smooth: true, jitter: 1.4 })} fill={toneTint.leaf} />
          <Cut d={cutStrip([[30, 60], [30, 40]], 4, `${seed}-trunk`)} fill={toneDeep.sand} />
          <Cut d={cutBlob(30, 34, 11, 10, `${seed}-crown`, { n: 9, wob: 0.1 })} fill={toneDeep.leaf} />
          <Cut d={cutBlob(64, 22, 13, 6, `${seed}-cloud`, { n: 9, wob: 0.1 })} fill={toneTint.pond} />
        </Svg>
      </PaperSheet>
      <View style={{ position: "absolute", left: w / 2 - 11, top: -8 }}><Pin d={22} seed={`${seed}-pin`} color={tone.leaf} /></View>
    </View>
  );
});

/** A cut-paper shape pinned to the board (a big heart or a leaf), tilted, with its own pin. */
export const PinnedCutout = memo(function PinnedCutout({ kind, d, seed, tilt = -6, color }: { kind: "heart" | "leaf"; d: number; seed: string; tilt?: number; color: string }) {
  const pts: Pt[] = kind === "heart"
    ? [[60, 104], [16, 62], [10, 36], [24, 18], [46, 18], [60, 34], [74, 18], [96, 18], [110, 36], [104, 62]]
    : [[14, 106], [20, 60], [44, 26], [92, 12], [100, 44], [84, 84], [44, 102]];
  return (
    <View style={{ width: d, height: d, transform: [{ rotate: `${tilt}deg` }] }} pointerEvents="none">
      <Svg width={d} height={d} viewBox="0 0 120 120">
        <Stacked>
          <Cut d={cutPoly(pts, `${seed}-shape`, { smooth: true, jitter: 1 })} fill={color} />
        </Stacked>
        {kind === "leaf" && <Cut d={cutStrip([[18, 102], [50, 62], [90, 18]], 3, `${seed}-vein`, { taper: 0.3 })} fill={shade(color, 0.35)} />}
      </Svg>
      <View style={{ position: "absolute", left: d / 2 - 11, top: d * 0.14 }}><Pin d={22} seed={`${seed}-pin`} color={tone.pond} /></View>
    </View>
  );
});
