// A choice card: a sheet of paper with its own seed, tilt and tone tint.
// The paper tilts; what is printed on it (letters, words, pictures) stays upright.
// States: rest, picked (lifted, tinted), correct (lifts, a leaf check stamp lands, paper bits pop),
// faded, hint (marigold edge). A change of `missKey` plays the miss: two small tilts and a marigold
// edge for 600 ms. Never red, never a screen flash.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg from "react-native-svg";
import { Cut } from "../../art/cut";
import { cutBlob, cutStrip, tiltFor, type Seed } from "../../art/paper";
import { PaperBurst } from "./PaperBurst";
import { paper, tone as tones, toneFill, toneTint, type ToneName } from "../../theme/tokens";
import { correct as correctMotion, miss as missMotion, settle } from "../../theme/motion";
import { PaperPress, PaperSheet } from "./PaperSheet";
import { useScale } from "./scale";
import { useCalm } from "./useCalm";

export type CardState = "rest" | "picked" | "correct" | "faded" | "hint";

export interface PaperCardProps {
  seed: Seed;
  tone?: ToneName;
  state?: CardState;
  onPress?: () => void;
  label: string;
  /** px at scale 1; a number is a square. */
  size?: number | { w: number; h: number };
  children?: ReactNode;
  /** Bump to play the miss motion. */
  missKey?: number;
  /** Turn the paper tilt off (e.g. a long sentence strip). */
  flat?: boolean;
  /** Extra scale (from useAttention). */
  attention?: Animated.Value;
}

/** The leaf-green paper check stamp that lands on a correct card's corner. */
export function CheckStamp({ d, seed = "stamp" }: { d: number; seed?: Seed }) {
  return (
    <Svg width={d} height={d} viewBox="0 0 48 48">
      <Cut d={cutBlob(25.5, 26, 20, 20, seed, { n: 12, wob: 0.035 })} fill={paper.shadow} />
      <Cut d={cutBlob(24, 24, 20, 20, seed, { n: 12, wob: 0.035 })} fill={tones.leaf} />
      <Cut d={cutStrip([[14, 24.5], [21.5, 32], [34.5, 16.5]], 6, `${seed}c`)} fill={paper.white} />
    </Svg>
  );
}

export function PaperCard({ seed, tone = "sand", state = "rest", onPress, label, size = 220, children, missKey = 0, flat, attention }: PaperCardProps) {
  const s = useScale();
  const calm = useCalm();
  const w = (typeof size === "number" ? size : size.w) * s;
  const h = (typeof size === "number" ? size : size.h) * s;
  const tilt = flat ? 0 : tiltFor(seed);

  // miss: tilt twice, marigold edge for 600 ms
  const wob = useRef(new Animated.Value(0)).current;
  const [edge, setEdge] = useState(false);
  const firstMiss = useRef(true);
  useEffect(() => {
    if (firstMiss.current) { firstMiss.current = false; return; }
    setEdge(true);
    const t = setTimeout(() => setEdge(false), missMotion.edgeMs);
    if (!calm) {
      const q = missMotion.ms / 4;
      Animated.sequence([1, -1, 1, 0].map((k) => Animated.timing(wob, { toValue: k, duration: q, easing: Easing.inOut(Easing.sin), useNativeDriver: false }))).start();
    }
    return () => clearTimeout(t);
  }, [missKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // correct: lift and stamp
  const lift = useRef(new Animated.Value(0)).current;
  const stamp = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const target = state === "correct" ? correctMotion.lift : state === "picked" ? 6 : 0;
    Animated.spring(lift, { toValue: calm ? 0 : target, ...settle, useNativeDriver: false }).start();
    if (state === "correct") {
      stamp.setValue(0);
      Animated.timing(stamp, { toValue: 1, duration: correctMotion.stampMs, easing: Easing.out(Easing.back(1.4)), useNativeDriver: false }).start();
    }
  }, [state, calm, lift, stamp]);

  const fill = state === "picked" ? toneTint[tone] : state === "correct" ? toneFill.leaf : tone === "sand" ? paper.white : toneFill[tone];
  const rim = edge || state === "hint" ? tones.marigold : state === "correct" ? tones.leaf : state === "picked" ? tones[tone] : null;
  const sheet = {
    seed, w, h, fill, rim, tilt, lift,
    contentStyle: { alignItems: "center" as const, justifyContent: "center" as const },
  };
  const stampD = Math.max(44, Math.min(w, h) * 0.3);
  return (
    <Animated.View style={{
      opacity: state === "faded" ? 0.4 : 1,
      transform: [
        { rotate: wob.interpolate({ inputRange: [-1, 1], outputRange: [`-${missMotion.tiltDeg}deg`, `${missMotion.tiltDeg}deg`] }) },
        ...(attention ? [{ scale: attention }] : []),
      ],
    }}>
      {onPress
        ? <PaperPress {...sheet} label={label} onPress={onPress} disabled={state === "faded"}>{children}</PaperPress>
        : <PaperSheet {...sheet}>{children}</PaperSheet>}
      {state === "correct" && (
        <>
          <Animated.View pointerEvents="none" style={{ position: "absolute", right: -stampD * 0.3, top: -stampD * 0.3,
            opacity: stamp.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [correctMotion.stampFrom, 1] }) }, { rotate: `${tilt * 3}deg` }] }}>
            <CheckStamp d={stampD} seed={`${seed}-stamp`} />
          </Animated.View>
          {!calm && <PaperBurst w={w} h={h} seed={seed} />}
        </>
      )}
    </Animated.View>
  );
}

/** Scale-aware size helper for callers laying out rows of cards. */
export const cardPx = (n: number, s: number) => n * s;
