// Points at the next thing to tap, without words. After a few quiet seconds a chunky arrow bobs
// next to the target and a ring pulses around it, three times, then rests and waits for another
// quiet stretch. Any touch anywhere hides it and restarts the wait. It never takes a tap.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { ink, tone } from "../../theme/tokens";
import { useScale } from "../ui/scale";
import { onActivity } from "./activity";
import { ND, cueTiming, useReducedMotion } from "./motion";

export type CueSide = "above" | "below" | "left" | "right";

/** A thick tomato arrow with an ink outline, pointing down. */
function Arrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Path d="M22 4 H38 V30 H52 L30 56 L8 30 H22 Z" fill={tone.tomato} stroke={ink.base} strokeWidth={4} strokeLinejoin="round" />
    </Svg>
  );
}

const ROTATE: Record<CueSide, string> = { above: "0deg", below: "180deg", left: "-90deg", right: "90deg" };

export function TapCue({ children, active = true, side = "above", round = false, arrow = true, style, delayMs = cueTiming.idleMs }: {
  children: ReactNode;
  /** Off while the target can't be tapped yet (Pip still talking, a card already solved...). */
  active?: boolean;
  side?: CueSide;
  /** A circle ring for round targets, a rounded box otherwise. */
  round?: boolean;
  /** Off for a group of choices: an arrow beside the first card would look like a hint toward it. */
  arrow?: boolean;
  style?: ViewStyle | ViewStyle[];
  delayMs?: number;
}) {
  const s = useScale();
  const still = useReducedMotion();
  const [show, setShow] = useState(false);
  const t = useRef(new Animated.Value(0)).current;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; anim.current?.stop(); };
    if (!active) { clear(); setShow(false); return clear; }
    const wait = (ms: number) => { timers.current.push(setTimeout(play, ms)); };
    const play = () => {
      setShow(true);
      t.setValue(0);
      const shownMs = cueTiming.cycleMs * cueTiming.cycles;
      if (!still) {
        anim.current = Animated.loop(
          Animated.timing(t, { toValue: 1, duration: cueTiming.cycleMs, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
          { iterations: cueTiming.cycles },
        );
        anim.current.start();
      }
      timers.current.push(setTimeout(() => { setShow(false); wait(cueTiming.restMs); }, shownMs));
    };
    const restart = () => { clear(); setShow(false); wait(delayMs); };
    restart();
    const off = onActivity(restart);
    return () => { off(); clear(); };
  }, [active, still, delayMs, t]);

  const a = 64 * s;
  const gap = 6 * s;
  const bob = still ? 0 : t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 12 * s, 0] });
  const ringScale = still ? 1.04 : t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const ringOpacity = still ? 0.9 : t.interpolate({ inputRange: [0, 1], outputRange: [0.95, 0] });
  const place: ViewStyle =
    side === "above" ? { bottom: "100%", left: "50%", marginLeft: -a / 2, marginBottom: gap }
    : side === "below" ? { top: "100%", left: "50%", marginLeft: -a / 2, marginTop: gap }
    : side === "left" ? { right: "100%", top: "50%", marginTop: -a / 2, marginRight: gap }
    : { left: "100%", top: "50%", marginTop: -a / 2, marginLeft: gap };
  // The bob moves toward the target along the arrow's own axis.
  const axis = side === "above" || side === "below" ? "translateY" : "translateX";
  const dir = side === "above" || side === "left" ? 1 : -1;
  const pad = 10 * s;

  return (
    <View style={style}>
      {children}
      {show && (
        <>
          <Animated.View pointerEvents="none" style={{
            position: "absolute", left: -pad, top: -pad, right: -pad, bottom: -pad, zIndex: 20,
            borderRadius: round ? 999 : 30 * s, borderWidth: 6 * s, borderColor: tone.marigold,
            opacity: ringOpacity, transform: [{ scale: ringScale }],
          }} />
          {arrow && <Animated.View pointerEvents="none" style={[{ position: "absolute", zIndex: 21, width: a, height: a }, place, {
            transform: [{ [axis]: typeof bob === "number" ? bob * dir : Animated.multiply(bob, dir) } as never, { rotate: ROTATE[side] }],
          }]}>
            <Arrow size={a} />
          </Animated.View>}
        </>
      )}
    </View>
  );
}

/**
 * A row of choices with one TapCue ring around the whole group and no arrow (never pointing at one
 * card, so the cue can't give the answer away). `outer` is the row's old padding; `row` its old flex/gap styles.
 */
export function CueRow({ active = true, side = "left", outer, row, children }: {
  active?: boolean; side?: CueSide; outer?: ViewStyle; row?: ViewStyle; children: ReactNode;
}) {
  return (
    <View style={[{ alignItems: "flex-start" }, outer]}>
      <TapCue active={active} side={side} arrow={false}>
        <View style={[{ flexDirection: "row", alignItems: "center" }, row]}>{children}</View>
      </TapCue>
    </View>
  );
}
