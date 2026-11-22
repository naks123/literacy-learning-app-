// The "you got it!" moment: the thing the child got right pops up in scale, a ring of stars bursts
// out of it, and Pip jumps (he listens for celebrate()). About 780 ms in all. It never takes a tap:
// the burst is pointerEvents none, and a new trigger or unmount stops it at once.
import { type ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, View, type ViewStyle } from "react-native";
import { KidIcon } from "../../art/icons";
import { party } from "../../theme/tokens";
import { ND, cueTiming, useReducedMotion } from "./motion";

export function CorrectBurst({ trigger, children, style, spread = 1 }: {
  /** Fires on every change to a truthy value (false/null/undefined = nothing to celebrate). */
  trigger: unknown;
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  /** How far the stars fly, as a multiple of the default 90 px. */
  spread?: number;
}) {
  const still = useReducedMotion();
  const pop = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const on = !!trigger;
  useEffect(() => {
    if (!on) { burst.setValue(0); pop.setValue(1); return; }
    if (still) { burst.setValue(0); return; }
    pop.setValue(1);
    burst.setValue(0);
    const a = Animated.parallel([
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.15, duration: cueTiming.popMs / 2, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
        Animated.spring(pop, { toValue: 1, damping: 10, stiffness: 260, useNativeDriver: ND }),
      ]),
      Animated.timing(burst, { toValue: 1, duration: cueTiming.correctMs, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
    ]);
    a.start();
    return () => a.stop();
  }, [trigger, still]); // eslint-disable-line react-hooks/exhaustive-deps

  const dist = 90 * spread;
  return (
    <Animated.View style={[style, { transform: [{ scale: pop }] }]}>
      {children}
      {on && !still && (
        <View pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%", width: 0, height: 0, zIndex: 30 }}>
          {Array.from({ length: cueTiming.stars }, (_, i) => {
            const ang = (i / cueTiming.stars) * Math.PI * 2 - Math.PI / 2;
            return (
              <Animated.View key={i} style={{
                position: "absolute", left: -14, top: -14,
                opacity: burst.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(ang) * dist] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(ang) * dist] }) },
                  { scale: burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.1, 0.7] }) },
                ],
              }}>
                <KidIcon name="star" size={28} color={party[i % party.length]} />
              </Animated.View>
            );
          })}
        </View>
      )}
    </Animated.View>
  );
}
