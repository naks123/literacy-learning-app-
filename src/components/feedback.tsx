// Success feedback shared by every game.
// CONTRACT (do not rename): celebrate(), SuccessFlash, PopIn, useBounce, onCelebrate.
// The full-screen green wash is gone (A-P2-1): celebrate() plays the chime and tells listeners
// (the card's check stamp). SuccessFlash stays exported for compatibility and renders nothing.
import { type ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, type ViewStyle } from "react-native";
import { sfx } from "../lib/audio/audio";
import { appear } from "../theme/motion";
import { useCalm } from "./ui/useCalm";

export type CelebrateSize = "small" | "big";
const listeners = new Set<(size: CelebrateSize) => void>();

/** Call once when a child gets something right: the chime, plus a broadcast to the card stamp. */
export function celebrate(size: CelebrateSize = "small"): void {
  sfx("correct");
  listeners.forEach((f) => f(size));
}

/** Subscribe to celebrate() calls. Returns the unsubscribe function. */
export function onCelebrate(f: (size: CelebrateSize) => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

/** @deprecated The full-screen flash is deleted. Kept so old imports compile; renders nothing. */
export function SuccessFlash(): null {
  return null;
}

/** Brings its children in once: a 160 ms fade and an 8 px rise. Calm mode: the fade only. */
export function PopIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle | ViewStyle[] }) {
  const calm = useCalm();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: appear.ms, delay, easing: Easing.out(Easing.quad), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [delay, v]);
  const rise = calm ? 0 : v.interpolate({ inputRange: [0, 1], outputRange: [appear.rise, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: rise }] }]}>{children}</Animated.View>;
}

/** A scale value that does a quick 1 to 1.08 to 1 bounce each time `trigger` changes (not on mount). Still in calm mode. */
export function useBounce(trigger: unknown): Animated.Value {
  const v = useRef(new Animated.Value(1)).current;
  const calm = useCalm();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (calm) return;
    Animated.sequence([
      Animated.timing(v, { toValue: 1.08, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.spring(v, { toValue: 1, damping: 14, stiffness: 180, useNativeDriver: false }),
    ]).start();
  }, [trigger]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}
