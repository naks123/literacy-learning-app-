// Pieces every game shares: the Talk callback, choice cards, letter tiles, the small listen
// button, and the idle prompt. Built from the existing kit (WS2 owns the look).

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text } from "react-native";
import { DEFAULT_PHONEMES } from "../../lib/curriculum/phonemes";
import { font, ink, role } from "../../theme/tokens";
import { PopIn, useBounce } from "../feedback";
import { CheckBadge, Sparkles, styles, useScale, useWobble, type PipMood } from "../kit";
import { isSpeaking, phonemeItem, type Item, type Line } from "./audio";
import { useCalm } from "./calm";

/** Show a line in Pip's bubble and say `speech` (or the line itself). */
export type Talk = (line: string, mood?: PipMood, speech?: Line[]) => void;

/** What every game gets from the lesson screen. */
export interface GameProps {
  talk: Talk;
  /** Call exactly once per step, when the step is solved: true only if solved on the first try with no help. */
  onResult: (firstTry: boolean) => void;
  onDone: () => void;
  /** Said before the prompt (for example the review warm-up line). */
  lead?: string;
}

/** Split digraphs show as "a‿e" so kids never see an underscore. */
export const displayG = (g: string) => g.replace(/^_/, "").replace(/_/, "‿");

/** A grapheme's own sound, preferring the phoneme the round gives for it. */
export const tileItem = (g: string, phoneme?: string): Item => phonemeItem(phoneme || DEFAULT_PHONEMES[g.toLowerCase()] || `/${g}/`);

export const uniq = <T,>(xs: readonly T[]) => [...new Set(xs)];

/**
 * Mistake scaffolding shared by the choice games (plan: "replay the sounds, then narrow the choices").
 * Miss 1: replay. Miss 2: keep only the answer and one other option. Miss 3: the answer glows.
 */
export function narrowed(options: readonly string[], answers: readonly string[], misses: number, tapped: readonly string[]): Set<string> {
  if (misses < 2) return new Set();
  const wrong = options.filter((o) => !answers.includes(o));
  const keep = wrong.find((o) => !tapped.includes(o));
  return new Set(wrong.filter((o) => o !== keep));
}
/** After the third miss the answer glows. */
export const GLOW_AT = 3;

// ---------- idle prompt (plan A-P2-3) ----------
export const IDLE_REPLAY_MS = 8000;
export const IDLE_PULSE_MS = 20000;
const QUIET_POLL_MS = 400;

/**
 * Re-say the prompt after 8 s without input, then pulse the answer once at 20 s, both counted from
 * when Pip goes quiet.
 * `touch()` restarts the clock on any input. `hinted()` is true once the pulse has shown, so an
 * answer after it is not counted as unaided.
 */
export function useIdlePrompt(replay: () => void, active: boolean, resetKey: unknown) {
  const [pulse, setPulse] = useState(false);
  const replayRef = useRef(replay);
  replayRef.current = replay;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const hinted = useRef(false);
  const pulsed = useRef(false);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const arm = useCallback(() => {
    clear();
    if (!active) { setPulse(false); return; }
    // The clock starts once Pip stops talking, so a long prompt (a whole sentence) is never cut off
    // by its own replay, and a child who is still listening is not "idle".
    const start = () => {
      if (isSpeaking()) { timers.current.push(setTimeout(start, QUIET_POLL_MS)); return; }
      timers.current.push(setTimeout(() => replayRef.current(), IDLE_REPLAY_MS));
      if (!pulsed.current) {
        timers.current.push(setTimeout(() => {
          pulsed.current = true;
          hinted.current = true;
          setPulse(true);
          timers.current.push(setTimeout(() => setPulse(false), 3600));
        }, IDLE_PULSE_MS));
      }
    };
    // One poll first: the tap handler that called touch() usually starts Pip talking right after.
    timers.current.push(setTimeout(start, QUIET_POLL_MS));
  }, [active]);
  useEffect(() => { hinted.current = false; pulsed.current = false; arm(); return clear; }, [arm, resetKey]);
  return { pulse, touch: arm, hinted: () => hinted.current };
}

/** A 3-cycle pulse to draw the eye, then rest (stand-in for WS2's useAttention). Still in calm mode. */
export function useAttention(on: boolean): Animated.Value {
  const v = useRef(new Animated.Value(1)).current;
  const calm = useCalm();
  useEffect(() => {
    if (!on || calm) { v.setValue(1); return; }
    const one = Animated.sequence([
      Animated.timing(v, { toValue: 1.1, duration: 450, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]);
    const a = Animated.sequence([one, one, one]);
    a.start();
    return () => a.stop();
  }, [on, calm, v]);
  return v;
}

// ---------- shared choice card ----------
export type CardState = "rest" | "correct" | "faded" | "glow" | "picked";

/** A tappable answer card. Faded cards are out of play (narrowed) and ignore taps. */
export function ChoiceCard({ state, onPress, children, w, h, label, wobbleKey, order = 0, attention = false, testID }: {
  state: CardState; onPress: () => void; children: ReactNode; w: number; h: number; label: string; wobbleKey: number; order?: number; attention?: boolean; testID?: string;
}) {
  const [x, wobble] = useWobble();
  const [flash, setFlash] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    wobble(); setFlash(true);
    const t = setTimeout(() => setFlash(false), 700);
    return () => clearTimeout(t);
  }, [wobbleKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const glow = state === "glow" || attention;
  const bc = flash ? role.focus.stroke : state === "correct" ? role.success.stroke : glow || state === "picked" ? role.action.stroke : "#BFD6FF";
  const bounce = useBounce(state === "correct");
  const pulse = useAttention(attention);
  const calm = useCalm();
  const halo = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== "correct") return;
    halo.setValue(0);
    Animated.timing(halo, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [state, halo]);
  return (
    <PopIn delay={order * 70}>
      <Animated.View style={{ transform: [{ translateX: x }, { scale: bounce }, { scale: pulse }], opacity: state === "faded" ? 0.3 : 1 }}>
        {state === "correct" && <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, borderRadius: 34, borderWidth: 10, borderColor: role.success.stroke,
          opacity: halo.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: calm ? 1 : halo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] }} />}
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: state === "faded" }} disabled={state === "faded"} onPress={onPress}
          style={[styles.card, { width: w, height: h, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: state === "rest" && !flash ? 4 : 6, borderBottomWidth: 10, borderColor: bc,
            backgroundColor: state === "correct" ? "#EAFBEA" : glow || state === "picked" ? "#EAF2FF" : "#FFFFFF" }]}>
          {children}
        </Pressable>
        {state === "correct" && <><CheckBadge d={Math.min(w, h) * 0.24} /><Sparkles d={w} /></>}
      </Animated.View>
    </PopIn>
  );
}

/** A small speaker that only plays a sound. It never answers and never records anything. */
export function ListenButton({ onPress, label, size = 64, testID }: { onPress: () => void; label: string; size?: number; testID?: string }) {
  const s = useScale();
  const d = size * s;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={[styles.circle, { width: d, height: d, backgroundColor: role.action.fill, borderWidth: 3, borderBottomWidth: 6, borderColor: role.action.stroke }]}>
      <MaterialCommunityIcons name="volume-high" size={d * 0.55} color={role.action.stroke} />
    </Pressable>
  );
}

/** A letter or word tile. `picked` lifts it (Build It's first tap). */
export function Tile({ g, used, picked, wiggle, faded, wobbleKey, onPress, size: T, testID }: {
  g: string; used: boolean; picked?: boolean; wiggle: boolean; faded?: boolean; wobbleKey: number; onPress: () => void; size: number; testID?: string;
}) {
  const [x, wobble] = useWobble();
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } wobble(); }, [wobbleKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wiggle) return; const t = setInterval(wobble, 1200); wobble(); return () => clearInterval(t); }, [wiggle]); // eslint-disable-line react-hooks/exhaustive-deps
  const off = used || faded;
  return (
    <Animated.View style={{ transform: [{ translateX: x }, { translateY: picked ? -18 : 0 }], opacity: used ? 0.25 : faded ? 0.3 : 1 }}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={g} accessibilityState={{ disabled: !!off, selected: !!picked }} disabled={!!off} onPress={onPress}
        style={[styles.card, { minWidth: T, height: T * 1.05, paddingHorizontal: 12, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: picked ? 6 : 4, borderBottomWidth: 10,
          backgroundColor: picked ? role.action.fill : "#FFF3C4", borderColor: wiggle || picked ? role.action.stroke : "#F2B93B" }]}>
        <Text style={{ fontFamily: font.readBold, fontSize: T * 0.62, color: ink.base }}>{displayG(g)}</Text>
      </Pressable>
    </Animated.View>
  );
}
