// Success feedback shared by every game: one call gives the chime, the green flash and the glow.
// CONTRACT (do not rename): celebrate(), SuccessFlash, PopIn, useBounce.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, type ViewStyle } from "react-native";
import { sfx } from "../lib/audio/audio";
import { useSettings } from "../store/settings";
import { candy } from "../theme/tokens";

export type CelebrateSize = "small" | "big";
const listeners = new Set<(size: CelebrateSize) => void>();

/** Call once when a child gets something right. Plays the cha-ching and flashes every mounted SuccessFlash. */
export function celebrate(size: CelebrateSize = "small"): void {
  sfx("correct");
  listeners.forEach((f) => f(size));
}

/** Subscribe to celebrate() calls. Returns the unsubscribe function. */
export function onCelebrate(f: (size: CelebrateSize) => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

/** Full-screen green wash plus thick edge glow: one gentle pulse (in ~120ms, out ~450ms). Never blocks taps; off in calm mode. */
export function SuccessFlash() {
  const calm = useSettings((st) => st.calmMode);
  const v = useRef(new Animated.Value(0)).current;
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (calm) return;
    let lastAt = 0;
    const off = onCelebrate((size) => {
      // One gentle pulse at a time: quick taps in a row keep the sound but never strobe.
      if (Date.now() - lastAt < 700) return;
      lastAt = Date.now();
      setBig(size === "big");
      v.stopAnimation();
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(v, { toValue: 0, duration: size === "big" ? 600 : 450, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      ]).start();
    });
    return () => { off(); v.stopAnimation(); v.setValue(0); };
  }, [calm, v]);
  if (calm) return null;
  const peak = big ? 0.28 : 0.2;
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, { zIndex: 50, opacity: v }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: candy.success, opacity: peak }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderWidth: big ? 22 : 16, borderColor: candy.success, opacity: big ? 0.75 : 0.6 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { margin: big ? 22 : 16, borderWidth: big ? 14 : 10, borderColor: candy.success, opacity: 0.3 }]} />
    </Animated.View>
  );
}

/** Springs its children in from small to full size when mounted. Calm mode: a plain fade. */
export function PopIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle | ViewStyle[] }) {
  const calm = useSettings((st) => st.calmMode);
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = calm
      ? Animated.timing(v, { toValue: 1, duration: 200, delay, useNativeDriver: false })
      : Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, damping: 8, stiffness: 220, useNativeDriver: false })]);
    a.start();
    return () => a.stop();
  }, [calm, delay, v]);
  const scale = calm ? 1 : v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const opacity = v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: "clamp" });
  return <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** A scale value that does a quick 1 → 1.12 → 1 bounce each time `trigger` changes (not on mount). Still in calm mode. */
export function useBounce(trigger: unknown): Animated.Value {
  const v = useRef(new Animated.Value(1)).current;
  const calm = useSettings((st) => st.calmMode);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (calm) return;
    Animated.sequence([
      Animated.timing(v, { toValue: 1.12, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.spring(v, { toValue: 1, damping: 7, stiffness: 200, useNativeDriver: false }),
    ]).start();
  }, [trigger]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}
