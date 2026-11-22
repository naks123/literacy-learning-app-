// A gentle "not that one": a small side-to-side shake and a soft dim, about 320 ms, then back to
// normal. No red, no cross, no buzzer, and the choice stays tappable throughout.
import { type ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, type ViewStyle } from "react-native";
import { ND, cueTiming, useReducedMotion } from "./motion";

export function TryAgainShake({ trigger, children, style }: {
  /** Shakes each time this changes after the first render (a miss counter works well). */
  trigger: unknown;
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
}) {
  const still = useReducedMotion();
  const x = useRef(new Animated.Value(0)).current;
  const dim = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const step = cueTiming.missMs / 5;
    const fade = Animated.sequence([
      Animated.timing(dim, { toValue: 0.55, duration: step, useNativeDriver: ND }),
      Animated.timing(dim, { toValue: 1, duration: cueTiming.missMs - step, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
    ]);
    const a = still ? fade : Animated.parallel([
      fade,
      Animated.sequence([7, -7, 4, -2, 0].map((v) => Animated.timing(x, { toValue: v, duration: step, useNativeDriver: ND }))),
    ]);
    a.start();
    return () => { a.stop(); x.setValue(0); dim.setValue(1); };
  }, [trigger]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Animated.View style={[style, { opacity: dim, transform: [{ translateX: x }] }]}>{children}</Animated.View>;
}
