// Lesson done: the friend stands on a paper podium, 1 to 3 cut-paper stars (the real count) drop
// onto a ribbon one after another, a few paper confetti pieces fall from the top edge once.
// Two big icon buttons: play again and home. Calm mode: everything fades in instead.
import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, { G } from "react-native-svg";
import { Cut } from "../../art/cut";
import { cutPoly, tornEdge, type Pt } from "../../art/paper";
import { BUTTON_SAY } from "../../lib/copy/shell";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";
import { celebration, settle } from "../../theme/motion";
import { Confetti, PaperStar } from "../kit";
import { FriendArt } from "./FriendArt";
import { KidButton } from "./KidButton";
import { useScale } from "./scale";
import { useCalm } from "./useCalm";

function DropStar({ i, d, on }: { i: number; d: number; on: boolean }) {
  const calm = useCalm();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const delay = 250 + i * celebration.starGapMs;
    const a = calm
      ? Animated.timing(v, { toValue: 1, duration: 200, delay, useNativeDriver: false })
      : Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: celebration.starDropMs, easing: Easing.bounce, useNativeDriver: false })]);
    a.start();
    return () => a.stop();
  }, [i, calm, v]);
  return (
    <Animated.View style={{ opacity: on ? v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }) : 1,
      transform: on && !calm ? [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-d * 2.2, 0] }) }] : [] }}>
      <PaperStar d={d} on={on} seed={`done-star-${i}`} />
    </Animated.View>
  );
}

function Podium({ w }: { w: number }) {
  const h = w * 0.36;
  const top: Pt[] = [[w * 0.08, 0], [w * 0.92, 0], [w, h], [0, h]];
  return (
    <Svg width={w + 6} height={h + 6}>
      <G transform="translate(3 4)"><Cut d={cutPoly(top, "podium", { jitter: 1.5, round: 6 })} fill={paper.shadow} /></G>
      <Cut d={cutPoly(top, "podium", { jitter: 1.5, round: 6 })} fill={tone.pond} />
      <Cut d={cutPoly([[w * 0.1, h * 0.12], [w * 0.9, h * 0.12], [w * 0.91, h * 0.32], [w * 0.09, h * 0.32]], "podium-band", { jitter: 1, round: 2 })} fill={toneTint.pond} />
    </Svg>
  );
}

function Ribbon({ w, h }: { w: number; h: number }) {
  const edge = tornEdge(w - 40, "ribbon", { amp: 1.2, tooth: 0.8, step: 14 });
  const d = `M20 ${h * 0.2} ${edge.map(([x, y]) => `L${20 + x} ${h * 0.2 + y}`).join(" ")} L${w - 20} ${h * 0.8} L20 ${h * 0.8} Z`;
  return (
    <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      <Cut d={cutPoly([[0, h * 0.35], [34, h * 0.3], [34, h * 0.95], [0, h], [12, h * 0.67]], "rib-l", { jitter: 1, round: 2 })} fill={toneDeep.tomato} />
      <Cut d={cutPoly([[w, h * 0.35], [w - 34, h * 0.3], [w - 34, h * 0.95], [w, h], [w - 12, h * 0.67]], "rib-r", { jitter: 1, round: 2 })} fill={toneDeep.tomato} />
      <G transform="translate(3 4)"><Cut d={d} fill={paper.shadow} /></G>
      <Cut d={d} fill={tone.tomato} />
    </Svg>
  );
}

export function CelebrationScene({ stars, level, onRestart, onHome }: { stars: 1 | 2 | 3; level: number; onRestart?: () => void; onHome?: () => void }) {
  const s = useScale();
  const n = Math.min(Math.max(Math.round(stars), 1), 3);
  const starD = 110 * s;
  const ribW = starD * 3 + 140 * s;
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18 * s }}>
      <Confetti count={16} quick />
      <View style={{ width: ribW, height: starD * 0.9, justifyContent: "center", alignItems: "center" }}>
        <Ribbon w={ribW} h={starD * 0.55} />
        <View style={{ position: "absolute", top: -starD * 0.32, flexDirection: "row", gap: 14 * s }}>
          {[0, 1, 2].map((i) => <DropStar key={i} i={i} d={starD} on={i < n} />)}
        </View>
      </View>
      <View style={{ alignItems: "center" }}>
        <FriendArt level={level} size={250 * s} />
        <View style={{ marginTop: -30 * s }}><Podium w={300 * s} /></View>
      </View>
      {(onRestart || onHome) && (
        <View style={{ flexDirection: "row", gap: 48 * s, marginTop: 6 * s }}>
          {onRestart && <KidButton icon="restart" tone="pond" label={BUTTON_SAY.restart} onPress={onRestart} size="md" />}
          {onHome && <KidButton icon="home" tone="leaf" label={BUTTON_SAY.home} onPress={onHome} size="lg" />}
        </View>
      )}
    </View>
  );
}
