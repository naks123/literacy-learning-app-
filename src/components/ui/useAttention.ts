import { useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import { attention } from "../../theme/motion";
import { useCalm } from "./useCalm";

/**
 * Draws the eye to one thing: a 1 to 1.06 scale pulse, at most 3 cycles, then rest at 1.
 * Restarts only when `trigger` changes (a new prompt, or WS5's idle prompt). Never on mount
 * with a null/undefined/false trigger. Calm mode: no scale (use an edge color instead).
 */
export function useAttention(trigger: unknown): Animated.Value {
  const v = useRef(new Animated.Value(1)).current;
  const calm = useCalm();
  useEffect(() => {
    if (calm || trigger === null || trigger === undefined || trigger === false) { v.setValue(1); return; }
    const half = attention.cycleMs / 2;
    const one = Animated.sequence([
      Animated.timing(v, { toValue: attention.scale, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(v, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]);
    // Animated.loop with a fixed count is the only bounded repeat; it always comes to rest.
    const a = Animated.loop(one, { iterations: attention.cycles });
    a.start();
    return () => { a.stop(); v.setValue(1); };
  }, [trigger, calm, v]);
  return v;
}
