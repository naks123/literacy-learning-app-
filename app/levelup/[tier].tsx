// Level-Up: a paper puppet theater. Two cut-paper curtains part over 700 ms to reveal the new
// friend's silhouette on a stage painted in its colorway. Six paper scraps fly in and land on the
// silhouette (600 ms, once), the friend appears in color, then a notched ribbon with its name drops.
// Calm mode: the curtains fade, no scraps fly, the friend and ribbon fade in. Nothing loops.
// No habitat line (A-P1-8): there is no habitat scene to welcome the child to.
import { TapCue } from "../../src/components/cues";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View, useWindowDimensions } from "react-native";
import Svg, { G } from "react-native-svg";
import { Cut, Stacked } from "../../src/art/cut";
import { brushStroke, cutPoly, cutStrip, rng, tornSheet, type Pt } from "../../src/art/paper";
import { Pip, SpeakerButton } from "../../src/components/kit";
import { FriendArt, KidButton, PaperScreen, useAttention, useCalm, useScale } from "../../src/components/ui";
import { KidIcon } from "../../src/art/icons";
import { say, sfx } from "../../src/lib/audio/audio";
import { BUTTON_SAY, FRIEND_HELLO, FRIEND_NAMES } from "../../src/lib/copy/shell";
import { pipLine } from "../../src/lib/copy/pip";
import { TIERS } from "../../src/lib/progression/xp";
import { celebration, settle, stagger } from "../../src/theme/motion";
import { paper, shade, tone, toneDeep } from "../../src/theme/tokens";

/** One curtain: a tall cut sheet with painted fold strips. */
function Curtain({ w, h, side, seed }: { w: number; h: number; side: "l" | "r"; seed: string }) {
  const folds = 5;
  const body: Pt[] = side === "l"
    ? [[0, 0], [w, 0], [w * 0.97, h * 0.6], [w * 0.9, h], [0, h]]
    : [[0, 0], [w, 0], [w, h], [w * 0.1, h], [w * 0.03, h * 0.6]];
  return (
    <Svg width={w + 6} height={h + 6} pointerEvents="none">
      <Stacked offset={[3, 4]}>
        <Cut d={cutPoly(body, `${seed}-body`, { jitter: 2, round: 6 })} fill={tone.tomato} />
      </Stacked>
      {Array.from({ length: folds }, (_, i) => {
        const x = ((i + 0.6) / (folds + 0.4)) * w;
        const k = side === "l" ? 1 : -1;
        const line: Pt[] = [[x, 6], [x + 2 * k, h * 0.4], [x + 6 * k, h * 0.75], [x + 8 * k, h - 10]];
        return <Cut key={i} d={brushStroke(line, w * 0.07, `${seed}-fold-${i}`)} fill={i % 2 ? toneDeep.tomato : shade(tone.tomato, 0.18)} />;
      })}
    </Svg>
  );
}

/** The scalloped valance across the top of the stage, with a marigold trim strip. */
function Valance({ w, h }: { w: number; h: number }) {
  const n = Math.max(6, Math.round(w / 110));
  const pts: Pt[] = [[0, 0], [w, 0]];
  for (let i = n; i >= 0; i--) {
    const x = (i / n) * w;
    pts.push([x, h * 0.72]);
    if (i > 0) pts.push([x - w / n / 2, h]);
  }
  return (
    <Svg width={w + 6} height={h + 8} pointerEvents="none">
      <Stacked offset={[3, 4]}>
        <Cut d={cutPoly(pts, "valance", { jitter: 1.2, round: 10 })} fill={toneDeep.tomato} />
      </Stacked>
      <Cut d={cutStrip([[0, h * 0.3], [w * 0.5, h * 0.33], [w, h * 0.3]], h * 0.14, "valance-trim")} fill={tone.marigold} />
    </Svg>
  );
}

/** A notched ribbon banner with the friend's name. */
function Ribbon({ w, h, label, color }: { w: number; h: number; label: string; color: string }) {
  const tail = h * 0.55;
  return (
    <View style={{ width: w, height: h + 6 }}>
      <Svg width={w + 6} height={h + 6} style={{ position: "absolute" }}>
        <Stacked offset={[3, 4]}>
          <Cut d={cutPoly([[0, h * 0.2], [tail * 1.2, h * 0.2], [tail * 1.2, h], [0, h], [tail * 0.45, h * 0.6]], "ribbon-l", { jitter: 0.8, round: 2 })} fill={shade(color, -0.25)} />
          <Cut d={cutPoly([[w, h * 0.2], [w - tail * 1.2, h * 0.2], [w - tail * 1.2, h], [w, h], [w - tail * 0.45, h * 0.6]], "ribbon-r", { jitter: 0.8, round: 2 })} fill={shade(color, -0.25)} />
          <Cut d={cutPoly([[tail * 0.7, 0], [w - tail * 0.7, 0], [w - tail * 0.7, h * 0.8], [tail * 0.7, h * 0.8]], "ribbon-mid", { jitter: 1, round: 3 })} fill={color} />
        </Stacked>
      </Svg>
      {/* The friend's name used to be printed here; removed for readability by young users. Pip says
          the name, and it stays the screen-reader label. A star sits on the ribbon instead. */}
      <View accessible accessibilityLabel={label} style={{ position: "absolute", left: tail * 0.7, right: tail * 0.7, top: 0, height: h * 0.8, alignItems: "center", justifyContent: "center" }}>
        <KidIcon name="star" size={h * 0.6} color={paper.white} />
      </View>
    </View>
  );
}

/** Paper scraps that fly in and land on the friend. Each is a cut polygon, never a round dot. */
function useScraps(n: number, seed: string, colors: string[]) {
  return useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r() * 0.5;
      const k = 5 + Math.floor(r() * 2);
      const pts: Pt[] = Array.from({ length: k }, (_, j) => {
        const b = (j / k) * Math.PI * 2;
        const rad = 30 + r() * 18;
        return [50 + Math.cos(b) * rad, 50 + Math.sin(b) * rad];
      });
      return {
        d: cutPoly(pts, `${seed}-${i}`, { jitter: 4, round: 3 }),
        color: colors[i % colors.length],
        from: [Math.cos(a), Math.sin(a)] as Pt,
        to: [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5] as Pt,
        spin: (r() - 0.5) * 220,
      };
    });
  }, [n, seed]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function LevelUp() {
  const { tier } = useLocalSearchParams<{ tier: string }>();
  const t = TIERS[Math.min(Math.max(Number(tier) || 2, 1), 9) - 1];
  const s = useScale();
  const { width: W, height: H } = useWindowDimensions();
  const calm = useCalm();
  const [tease] = useState(() => pipLine("levelUpTease"));
  const [cheer] = useState(() => pipLine("levelUpCheer"));
  const hello = `${cheer} ${FRIEND_HELLO[t.level]}`;
  const [phase, setPhase] = useState<"closed" | "open" | "met">("closed");

  const curtain = useRef(new Animated.Value(0)).current; // 0 closed, 1 open
  const pieces = useRef(new Animated.Value(0)).current; // scraps flying in
  const color = useRef(new Animated.Value(0)).current; // silhouette to colored friend
  const ribbon = useRef(new Animated.Value(0)).current; // ribbon drop
  const goAttention = useAttention(phase === "met" ? "go" : null);

  useEffect(() => {
    say(tease);
    const parting = Animated.timing(curtain, { toValue: 1, duration: celebration.curtainMs, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
    const assemble = calm
      ? Animated.timing(color, { toValue: 1, duration: 400, useNativeDriver: false })
      : Animated.parallel([
        Animated.timing(pieces, { toValue: 1, duration: celebration.assembleMs, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
        Animated.sequence([Animated.delay(celebration.assembleMs * 0.6), Animated.timing(color, { toValue: 1, duration: 240, useNativeDriver: false })]),
      ]);
    const drop = calm
      ? Animated.timing(ribbon, { toValue: 1, duration: 300, useNativeDriver: false })
      : Animated.spring(ribbon, { toValue: 1, ...settle, useNativeDriver: false });
    const run = Animated.sequence([Animated.delay(900), parting]);
    run.start(({ finished }) => {
      if (!finished) return;
      setPhase("open");
      sfx("levelUp");
      Animated.sequence([assemble, Animated.delay(stagger), drop]).start(({ finished: f }) => {
        if (!f) return;
        setPhase("met");
        say(hello);
      });
    });
    return () => { run.stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the stage: a window in the middle of the page, framed by the curtains and valance
  const stageW = Math.min(W - 200 * s, 860 * s), stageH = Math.min(H - 150 * s, 560 * s);
  const sx = (W - stageW) / 2 + 60 * s, sy = 40 * s;
  const friend = Math.min(stageH * 0.72, 390 * s);
  const fx = sx + stageW / 2 - friend / 2, fy = sy + stageH * 0.86 - friend;
  const backdrop = shade(t.themeColor, 0.7);
  const scraps = useScraps(6, `lvl-${t.level}`, [shade(t.themeColor, 0.1), tone.marigold, shade(t.themeColor, 0.45), tone.rose, shade(t.themeColor, -0.15), paper.white]);
  const half = stageW / 2 + 30 * s;

  // curtains gather toward the sides (calm: they fade where they hang)
  const leftX = calm ? 0 : curtain.interpolate({ inputRange: [0, 1], outputRange: [0, -half * 0.25] });
  const rightX = calm ? 0 : curtain.interpolate({ inputRange: [0, 1], outputRange: [0, half * 0.25] });
  const curtainOpacity = calm ? curtain.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1;
  const curtainScaleX = calm ? 1 : curtain.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] });

  return (
    <PaperScreen variant="book">
      {/* the stage window: a backdrop in the friend's colorway with painted strokes, a kraft floor */}
      <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <G transform={`translate(${sx + 4} ${sy + 5})`}><Cut d={cutPoly([[0, 0], [stageW, 0], [stageW, stageH], [0, stageH]], "stage-sh", { jitter: 1.5, round: 8 })} fill={paper.shadow} /></G>
        <G transform={`translate(${sx} ${sy})`}>
          <Cut d={cutPoly([[0, 0], [stageW, 0], [stageW, stageH], [0, stageH]], "stage", { jitter: 1.5, round: 8 })} fill={backdrop} />
          {[0.22, 0.4, 0.58].map((fy, i) => (
            <Cut key={i} d={brushStroke([[stageW * 0.12, stageH * fy], [stageW * 0.45, stageH * fy - 8 * s], [stageW * 0.88, stageH * fy + 4 * s]], 12 * s, `stage-paint-${i}`)} fill={shade(backdrop, i % 2 ? -0.06 : 0.14)} />
          ))}
          <G transform={`translate(0 ${stageH * 0.8})`}>
            <Cut d={tornSheet(stageW, stageH * 0.2, "stage-floor", { amp: 3, top: 4 })} fill={paper.kraft} />
          </G>
        </G>
      </Svg>

      {/* the friend: silhouette first, then in color */}
      <View pointerEvents="none" style={{ position: "absolute", left: fx, top: fy }}>
        <Animated.View style={{ opacity: color.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
          <FriendArt level={t.level} size={friend} silhouette />
        </Animated.View>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: color }}>
          <FriendArt level={t.level} size={friend} />
        </Animated.View>
      </View>

      {/* paper scraps flying in to make the friend (not in calm mode) */}
      {!calm && phase !== "closed" && scraps.map((p, i) => {
        const d = 70 * s;
        const cx = fx + friend / 2, cy = fy + friend / 2;
        const far = Math.max(W, H) * 0.6;
        const tx = pieces.interpolate({ inputRange: [0, 1], outputRange: [cx + p.from[0] * far - d / 2, cx + p.to[0] * friend - d / 2] });
        const ty = pieces.interpolate({ inputRange: [0, 1], outputRange: [cy + p.from[1] * far - d / 2, cy + p.to[1] * friend - d / 2] });
        const op = color.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
        const rot = pieces.interpolate({ inputRange: [0, 1], outputRange: [`${p.spin}deg`, "0deg"] });
        return (
          <Animated.View key={i} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: op, transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }] }}>
            <Svg width={d} height={d} viewBox="0 0 100 100"><Stacked offset={[3, 4]}><Cut d={p.d} fill={p.color} /></Stacked></Svg>
          </Animated.View>
        );
      })}

      {/* curtains and valance */}
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: sx - 30 * s, top: sy, opacity: curtainOpacity, transformOrigin: "left", transform: [{ translateX: leftX }, { scaleX: curtainScaleX }] } as never}>
        <Curtain w={half} h={stageH + 20 * s} side="l" seed="curtain-l" />
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: sx + stageW / 2, top: sy, opacity: curtainOpacity, transformOrigin: "right", transform: [{ translateX: rightX }, { scaleX: curtainScaleX }] } as never}>
        <Curtain w={half} h={stageH + 20 * s} side="r" seed="curtain-r" />
      </Animated.View>
      {calm && (
        // calm: the closed curtains fade out while the gathered ones fade in, nothing slides
        <>
          <Animated.View pointerEvents="none" style={{ position: "absolute", left: sx - 30 * s, top: sy, opacity: curtain, transformOrigin: "left", transform: [{ translateX: -half * 0.25 }, { scaleX: 0.3 }] } as never}>
            <Curtain w={half} h={stageH + 20 * s} side="l" seed="curtain-l" />
          </Animated.View>
          <Animated.View pointerEvents="none" style={{ position: "absolute", left: sx + stageW / 2, top: sy, opacity: curtain, transformOrigin: "right", transform: [{ translateX: half * 0.25 }, { scaleX: 0.3 }] } as never}>
            <Curtain w={half} h={stageH + 20 * s} side="r" seed="curtain-r" />
          </Animated.View>
        </>
      )}
      <View pointerEvents="none" style={{ position: "absolute", left: sx - 40 * s, top: sy - 16 * s }}>
        <Valance w={stageW + 80 * s} h={78 * s} />
      </View>

      {/* the ribbon with the friend's name drops in */}
      <Animated.View pointerEvents="none" style={{
        position: "absolute", left: sx + stageW / 2 - 200 * s, top: sy + stageH * 0.84,
        opacity: ribbon.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
        transform: calm ? [] : [{ translateY: ribbon.interpolate({ inputRange: [0, 1], outputRange: [-160 * s, 0] }) }],
      }}>
        <Ribbon w={400 * s} h={88 * s} label={FRIEND_NAMES[t.level]} color={tone.marigold} />
      </Animated.View>

      <View style={{ position: "absolute", right: 40 * s, top: 24 * s, zIndex: 5 }}>
        <SpeakerButton onPress={() => say(phase === "closed" ? tease : hello)} />
      </View>
      {phase === "met" && (
        <View style={{ position: "absolute", right: 48 * s, bottom: 40 * s, zIndex: 5 }}>
          <TapCue round side="left">
            <KidButton icon="next" tone="leaf" label={BUTTON_SAY.next} size="lg" attention={goAttention} onPress={() => router.replace("/home")} />
          </TapCue>
        </View>
      )}
      <Pip line={phase === "met" ? hello : tease} mood={phase === "closed" ? "pointing" : "cheering"} speak={() => say(phase === "closed" ? tease : hello)} />
    </PaperScreen>
  );
}
