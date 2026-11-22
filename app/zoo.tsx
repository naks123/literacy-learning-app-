// My Zoo: a zoo map. A kraft path winds past nine paper enclosures, each a habitat strip in its
// friend's colorway behind a paper fence. Met friends stand in their enclosure; a friend not met
// yet is a silhouette behind a closed gate. Tap a met friend to hear its line (no curriculum
// jargon, A-P1-8). The current friend wears a paper heart tag.
import { TapCue } from "../src/components/cues";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Pressable, View, useWindowDimensions } from "react-native";
import Svg from "react-native-svg";
import { Cut, Stacked } from "../src/art/cut";
import { Bush, Land, PaperFlower, PaperTree, designedLayer } from "../src/art/scenes";
import { ClosedGate, Habitat, mix } from "../src/art/habitats";
import { KidIcon } from "../src/art/icons";
import { brushStroke, cutPoly, cutStrip, tiltFor, tornSheet, type Pt } from "../src/art/paper";
import { Pip, SpeakerButton } from "../src/components/kit";
import { FriendArt, KidButton, PaperScreen, PaperSheet, usePressValue, useScale } from "../src/components/ui";
import { say, sfx } from "../src/lib/audio/audio";
import { BUTTON_SAY, FRIEND_LINES, FRIEND_NAMES, SHELL } from "../src/lib/copy/shell";
import { pipLine } from "../src/lib/copy/pip";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useActive } from "../src/store/profiles";
import { ink, paper, shade, tone, toneDeep, toneTint } from "../src/theme/tokens";

/** Paper fence pickets across the front of an enclosure. `closed` adds a gate with a latch. */
function Fence({ w, h, closed, seed }: { w: number; h: number; closed: boolean; seed: string }) {
  const n = Math.max(6, Math.round(w / 26));
  const pw = w / n;
  const pickets = Array.from({ length: n }, (_, i) => {
    const x = i * pw + pw * 0.14;
    const top = h * (closed ? 0.02 : 0.32) + (i % 2 ? h * 0.05 : 0);
    return <Cut key={i} d={cutPoly([[x, top + pw * 0.3], [x + pw * 0.36, top], [x + pw * 0.72, top + pw * 0.3], [x + pw * 0.72, h], [x, h]], `${seed}-p${i}`, { jitter: 0.5, round: 1.5 })} fill={paper.white} />;
  });
  const railY = closed ? [0.3, 0.7] : [0.5, 0.78];
  return (
    <Svg width={w + 4} height={h + 4} pointerEvents="none">
      <Stacked offset={[2, 2.5]}>
        {pickets}
        {railY.map((y, i) => <Cut key={i} d={cutPoly([[0, h * y], [w, h * (y - 0.03)], [w, h * (y + 0.07)], [0, h * (y + 0.1)]], `${seed}-r${i}`, { jitter: 0.6, round: 1.5 })} fill={toneTint.sand} />)}
        {closed && <Cut d={cutPoly([[w * 0.47, h * 0.36], [w * 0.55, h * 0.36], [w * 0.55, h * 0.56], [w * 0.47, h * 0.56]], `${seed}-latch`, { jitter: 0.4, round: 1.5 })} fill={toneDeep.sand} />}
      </Stacked>
    </Svg>
  );
}

function Enclosure({ level, met, current, w, h }: { level: number; met: boolean; current: boolean; w: number; h: number }) {
  const s = useScale();
  const t = TIERS[level - 1];
  const p = usePressValue();
  const onPress = () => {
    if (met) { sfx("tap"); say(FRIEND_LINES[level]); } else say(SHELL.zooLocked);
  };
  const hab = Math.min(w, h) * 1.08;
  const art = h * (met ? 0.66 : 0.6);
  const tx = p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 3] });
  const ty = p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  const gateColor = mix(shade(t.themeColor, 0.3), paper.kraft, 0.6);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={met ? FRIEND_NAMES[level] : "A friend you have not met yet"}
      onPress={onPress} onPressIn={p.onPressIn} onPressOut={p.onPressOut} style={{ width: w, height: h }}>
      <Animated.View style={{ width: w, height: h, transform: [{ translateX: tx }, { translateY: ty }, { rotate: `${tiltFor(`pen-${level}`, 0.6, 1.4)}deg` }] }}>
        <View pointerEvents="none" style={{ position: "absolute", left: (w - hab) / 2, bottom: -hab * 0.06 }}>
          <Habitat level={level} theme={t.themeColor} met={met} size={hab} />
        </View>
        <View pointerEvents="none" style={{ position: "absolute", left: (w - art) / 2, bottom: h * (met ? 0.06 : 0.2) }}>
          <FriendArt level={level} size={art} silhouette={!met} />
        </View>
        <View pointerEvents="none" style={{ position: "absolute", left: met ? w * 0.04 : w * 0.16, bottom: h * 0.01 }}>
          {met
            ? <Fence w={w * 0.92} h={h * 0.22} closed={false} seed={`fence-${level}`} />
            : <ClosedGate level={level} w={w * 0.68} h={h * 0.46} color={gateColor} />}
        </View>
      </Animated.View>
      {/* The friend's printed name (FRIEND_NAMES) was removed for readability by young users. Tapping
          the friend says the name, and it stays the screen-reader label. */}
      {current && (
        <View pointerEvents="none" style={{ position: "absolute", right: 0, top: h * 0.02 }}>
          <PaperSheet seed={`heart-tag-${level}`} shape="disc" w={56 * s} h={56 * s} fill={tone.rose} tilt={8}
            contentStyle={{ alignItems: "center", justifyContent: "center" }}>
            <KidIcon name="heart" size={Math.max(30, 32 * s)} color={paper.white} />
          </PaperSheet>
        </View>
      )}
    </Pressable>
  );
}

export default function Zoo() {
  const p = useActive();
  const s = useScale();
  const { width: W, height: H } = useWindowDimensions();
  const [line] = useState(() => pipLine("zooHello"));
  useEffect(() => { say(line); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <Redirect href="/" />;
  const current = tierForLesson(p.currentLesson).level;

  // Two rows: friends 1-5 left to right, 6-9 right to left, so the path reads as one walk.
  const ew = 214 * s, eh = 226 * s;
  const top1 = 112 * s, top2 = top1 + eh + 62 * s;
  const gap1 = 30 * s, gap2 = 24 * s;
  const left1 = Math.max(110 * s, (W - (5 * ew + 4 * gap1)) / 2);
  const right2 = W - 40 * s;
  // a loose walk, not a grid: each pen sits a little higher or lower along the path
  const bob = [0, 16, -6, 12, -2, 10, -8, 14, 0];
  const spot = (level: number): Pt => level <= 5
    ? [left1 + (level - 1) * (ew + gap1), top1 + bob[level - 1] * s]
    : [right2 - ew - (level - 6) * (ew + gap2), top2 + bob[level - 1] * s];
  const pathY1 = top1 + eh + 22 * s, pathY2 = top2 + eh + 22 * s;
  const r = (pathY2 - pathY1) / 2, cx = W - 40 * s - r, cy = (pathY1 + pathY2) / 2;
  const turn: Pt[] = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * i) / 12;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  const trail: Pt[] = [[-20, pathY1], [W * 0.5, pathY1 + 6 * s], ...turn, [W * 0.55, pathY2 - 4 * s], [right2 - 4 * (ew + gap2) - 30 * s, pathY2]];

  return (
    <PaperScreen variant="book">
      {/* the zoo grounds: a torn sheet of leaf paper, with the kraft path on it */}
      <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Cut d={tornSheet(W, H, "zoo-ground-sh", { amp: 4, top: 112 * s })} fill={paper.shadow} />
        <Land layer={designedLayer(W, () => 118 * s, "zoo-ground", toneTint.leaf, { strokes: 0, tufts: Math.round(W / 70) }, s)} bottom={H + 20} s={s} />
        {[0.3, 0.5, 0.72, 0.9].map((fy, i) => <Cut key={i} d={brushStroke([[W * (0.05 + i * 0.21), H * fy], [W * (0.17 + i * 0.21), H * fy - 6 * s], [W * (0.3 + i * 0.2), H * fy + 2 * s]], 8 * s, `zoo-paint-${i}`)} fill={shade(toneTint.leaf, i % 2 ? -0.06 : 0.12)} />)}
        <Cut d={cutStrip(smoothOpenPts(trail), 50 * s, "zoo-trail-rim")} fill={paper.white} />
        <Cut d={cutStrip(smoothOpenPts(trail), 44 * s, "zoo-trail")} fill={paper.kraft} />
      </Svg>

      <View style={{ position: "absolute", left: 34 * s, top: 22 * s, flexDirection: "row", alignItems: "center", gap: 26 * s, zIndex: 5 }}>
        <KidButton icon="home" tone="leaf" label={BUTTON_SAY.home} size="md" d={Math.max(72, 84 * s)} onPress={() => router.back()} />
        {/* "My Zoo" title removed for readability by young users; the binoculars (same icon as the Home signpost) say where you are. */}
        <PaperSheet seed="zoo-title" shape="disc" w={Math.max(72, 84 * s)} h={Math.max(72, 84 * s)} fill={toneTint.leaf} contentStyle={{ alignItems: "center", justifyContent: "center" }}>
          <KidIcon name="zoo" size={Math.max(44, 52 * s)} color={ink.base} />
        </PaperSheet>
      </View>
      <View style={{ position: "absolute", right: 40 * s, top: 18 * s, zIndex: 5 }}>
        <SpeakerButton onPress={() => say(line)} />
      </View>

      {TIERS.map((t) => {
        const [x, y] = spot(t.level);
        return (
          <View key={t.level} style={{ position: "absolute", left: x, top: y }}>
            {t.level === current
              ? <TapCue side={y < H * 0.4 ? "below" : "above"}><Enclosure level={t.level} met current w={ew} h={eh} /></TapCue>
              : <Enclosure level={t.level} met={t.level <= current} current={false} w={ew} h={eh} />}
          </View>
        );
      })}

      <View pointerEvents="none" style={{ position: "absolute", left: 18 * s, top: top1 + 40 * s }}><PaperTree size={88 * s} seed="zoo-tree-a" /></View>
      {[[0.33, tone.rose], [0.37, tone.marigold], [0.48, tone.plum], [0.95, tone.pond]].map(([fx, c], i) => (
        <View key={i} pointerEvents="none" style={{ position: "absolute", left: W * (fx as number), bottom: (10 + (i % 2) * 14) * s }}>
          <PaperFlower size={46 * s} seed={`zoo-flower-${i}`} petal={c as string} />
        </View>
      ))}
      <View pointerEvents="none" style={{ position: "absolute", right: 330 * s, bottom: 6 * s }}><Bush size={150 * s} seed="zoo-bush-a" /></View>
      <View pointerEvents="none" style={{ position: "absolute", right: 60 * s, bottom: 4 * s }}><Bush size={200 * s} seed="zoo-bush-b" /></View>
      <Pip line={line} mood="waving" />
    </PaperScreen>
  );
}

/** A few in-between points so the cut strip follows a soft curve rather than straight segments. */
function smoothOpenPts(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    for (let k = 0; k < 6; k++) { const t = k / 6; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
