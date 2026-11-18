// A one-time pop of a few paper bits out of a card (correct answer). Runs once, then is gone.
import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import Svg from "react-native-svg";
import { Cut } from "../../art/cut";
import { cutPoly, rng, type Seed } from "../../art/paper";
import { party } from "../../theme/tokens";
import { correct as correctMotion } from "../../theme/motion";

export function PaperBurst({ w, h, seed }: { w: number; h: number; seed: Seed }) {
  const v = useRef(new Animated.Value(0)).current;
  const bits = useRef(Array.from({ length: correctMotion.bits }, (_, i) => {
    const r = rng(`${seed}-bit-${i}`);
    const a = -Math.PI / 2 + (i - 2) * 0.55 + (r() - 0.5) * 0.3;
    return {
      a, dist: 40 + r() * 30, c: party[(i + Math.floor(r() * 6)) % party.length], rot: (r() - 0.5) * 140, sz: 10 + r() * 6,
      shape: cutPoly([[0, 0], [10, 1], [9, 7], [1, 8]], `${seed}-${i}`, { jitter: 1, round: 1 }),
    };
  })).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: correctMotion.bitsMs, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [v]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: w / 2, top: h * 0.2 }}>
      {bits.map((b, i) => (
        <Animated.View key={i} style={{
          position: "absolute",
          opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(b.a) * b.dist] }) },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(b.a) * b.dist] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.rot}deg`] }) },
          ],
        }}>
          <Svg width={b.sz} height={b.sz} viewBox="0 0 10 9"><Cut d={b.shape} fill={b.c} /></Svg>
        </Animated.View>
      ))}
    </View>
  );
}
