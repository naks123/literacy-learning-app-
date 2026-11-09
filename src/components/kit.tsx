import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { isSpeaking, say, sfx } from "../lib/audio/audio";
import { TIERS } from "../lib/progression/xp";
import { useSettings } from "../store/settings";
import { border, candy, font, gold, ink, party, radius, role, type Role, shade, size, surface } from "../theme/tokens";

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Uniform scale so 1366x768 layouts fit Chromebooks, iPads and Fire tablets. */
export function useScale() {
  const { width, height } = useWindowDimensions();
  return Math.max(0.55, Math.min(width / 1366, height / 820, 1.15));
}

/** A looping 0..1..0 value; stays still in calm mode. */
function useLoop(ms: number, enabled = true) {
  const v = useRef(new Animated.Value(0)).current;
  const calm = useSettings((st) => st.calmMode);
  useEffect(() => {
    if (calm || !enabled) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [calm, enabled, ms, v]);
  return v;
}

// ---------- scenery ----------
function Cloud({ w }: { w: number }) {
  return (
    <Svg width={w} height={w * 0.5} viewBox="0 0 200 100">
      <Path d="M30 85 Q5 85 10 62 Q15 42 42 48 Q48 18 82 22 Q108 4 132 28 Q168 22 172 52 Q198 56 190 78 Q186 88 168 85 Z" fill="#FFFFFF" opacity={0.95} />
    </Svg>
  );
}

/** Sky, sun, drifting clouds and rolling hills behind every kid screen. */
function Scenery({ party: festive }: { party?: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const calm = useSettings((st) => st.calmMode);
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm) return;
    const l = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 30000, easing: Easing.linear, useNativeDriver: false }));
    l.start();
    return () => l.stop();
  }, [calm, spin]);
  const clouds = useRef([{ y: 0.06, w: 0.16, ms: 70000, start: 0.15 }, { y: 0.2, w: 0.11, ms: 90000, start: 0.6 }, { y: 0.12, w: 0.09, ms: 110000, start: 0.85 }]
    .map((c) => ({ ...c, v: new Animated.Value(c.start) }))).current;
  useEffect(() => {
    if (calm) return;
    const loops = clouds.map((c) => Animated.loop(Animated.sequence([
      Animated.timing(c.v, { toValue: 1.1, duration: c.ms, easing: Easing.linear, useNativeDriver: false }),
      Animated.timing(c.v, { toValue: -0.2, duration: 0, useNativeDriver: false }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [calm, clouds]);
  const sunD = Math.min(W, H) * 0.22;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={festive ? "#FFD6F0" : "#8FD8FF"} />
            <Stop offset="0.55" stopColor={festive ? "#FFF1C9" : "#D9F2FF"} />
            <Stop offset="1" stopColor="#FFF7DF" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#sky)" />
        <Path d={`M0 ${H * 0.82} Q${W * 0.2} ${H * 0.7} ${W * 0.42} ${H * 0.8} T${W} ${H * 0.76} L${W} ${H} L0 ${H} Z`} fill="#A8E6A1" />
        <Path d={`M0 ${H * 0.9} Q${W * 0.3} ${H * 0.8} ${W * 0.6} ${H * 0.9} T${W} ${H * 0.86} L${W} ${H} L0 ${H} Z`} fill="#7DD87A" />
      </Svg>
      <Animated.View style={{ position: "absolute", right: W * 0.04, top: -sunD * 0.25, width: sunD, height: sunD,
        transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
        <Svg width={sunD} height={sunD} viewBox="0 0 100 100">
          {Array.from({ length: 12 }, (_, i) => <Rect key={i} x={47} y={2} width={6} height={16} rx={3} fill="#FFD23F" transform={`rotate(${i * 30} 50 50)`} />)}
          <Circle cx={50} cy={50} r={28} fill="#FFD23F" />
          <Circle cx={50} cy={50} r={22} fill="#FFE57A" />
        </Svg>
      </Animated.View>
      {clouds.map((c, i) => (
        <Animated.View key={i} style={{ position: "absolute", top: H * c.y, left: c.v.interpolate({ inputRange: [0, 1], outputRange: [0, W] }), opacity: 0.9 }}>
          <Cloud w={W * c.w} />
        </Animated.View>
      ))}
    </View>
  );
}

// ---------- layout ----------
export function Screen({ children, glow, style }: { children: ReactNode; glow?: boolean; style?: ViewStyle }) {
  return (
    <View style={[styles.screen, style]}>
      <Scenery party={glow} />
      {children}
    </View>
  );
}

export function TopBar({ left, center, onSpeak }: { left?: ReactNode; center?: ReactNode; onSpeak?: () => void }) {
  const s = useScale();
  return (
    <View style={[styles.topBar, { paddingHorizontal: 40 * s, paddingTop: 24 * s }]}>
      <View style={styles.row}>{left}</View>
      <View style={styles.row}>{center}</View>
      {onSpeak ? <SpeakerButton onPress={onSpeak} /> : <View />}
    </View>
  );
}

// ---------- buttons ----------
/** Every tappable thing: squashes down onto its "lip" and springs back. */
export function Squish({ onPress, children, style, disabled, label }: { onPress?: () => void; children: ReactNode; style?: ViewStyle | ViewStyle[]; disabled?: boolean; label?: string }) {
  const sc = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(sc, { toValue: v, useNativeDriver: false, damping: 10, stiffness: 320 }).start();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPressIn={() => to(0.92)} onPressOut={() => to(1)}
      onPress={() => { sfx("tap"); onPress?.(); }}
    >
      <Animated.View style={[style, { transform: [{ scale: sc }, { translateY: sc.interpolate({ inputRange: [0.92, 1], outputRange: [4, 0] }) }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Chunky "candy" look: bright fill, white edge, darker lip underneath. */
const candyStyle = (fill: string, lip = 7): ViewStyle => ({
  backgroundColor: fill, borderColor: shade(fill, -0.22), borderWidth: 3, borderBottomWidth: lip,
  shadowColor: shade(fill, -0.4), shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 },
});

export function SpeakerButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = 104 * s;
  const talking = useTalking();
  const pulse = useLoop(500, talking);
  return (
    <Squish label="Hear it again" onPress={onPress} style={[styles.circle, candyStyle(candy.action, 8 * s), { width: d, height: d }]}>
      <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }] }}>
        <MaterialCommunityIcons name="volume-high" size={52 * s} color="#fff" />
      </Animated.View>
    </Squish>
  );
}

export function IconSquare({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  const s = useScale();
  return (
    <Squish label={label} onPress={onPress} style={[candyStyle("#FFFFFF", 7 * s), { borderColor: "#F1DDB8", width: size.homeButton * s, height: size.homeButton * s, borderRadius: 28 * s, alignItems: "center", justifyContent: "center" }]}>
      <MaterialCommunityIcons name={icon} size={46 * s} color={candy.sound} />
    </Squish>
  );
}

export function GameChip({ icon, r }: { icon: IconName; r: Role }) {
  const s = useScale();
  const d = size.gameChip * s;
  const wig = useLoop(900);
  return (
    <Animated.View style={[styles.circle, candyStyle(candy[r], 6 * s), { width: d, height: d, marginLeft: 16 * s,
      transform: [{ rotate: wig.interpolate({ inputRange: [0, 1], outputRange: ["-6deg", "6deg"] }) }] }]}>
      <MaterialCommunityIcons name={icon} size={38 * s} color={r === "focus" ? ink.base : "#fff"} />
    </Animated.View>
  );
}

export function ContinueButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = size.continue * s;
  const pop = usePop();
  const beat = useLoop(650);
  return (
    <Animated.View style={{ position: "absolute", right: 40 * s, bottom: 40 * s, transform: [{ scale: pop }] }}>
      <Animated.View style={{ transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }}>
        <Squish label="Next" onPress={onPress} style={[styles.circle, candyStyle(candy.success, 10 * s), { width: d, height: d }]}>
          <MaterialCommunityIcons name="arrow-right-bold" size={84 * s} color="#fff" />
        </Squish>
      </Animated.View>
      <TapHint delay={5000} size={d * 0.55} at={{ left: -d * 0.25, bottom: -d * 0.3 }} />
    </Animated.View>
  );
}

export function BigButton({ label, icon, r = "action", onPress, quiet, disabled }: { label: string; icon?: IconName; r?: Role; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const s = useScale();
  const fill = quiet ? "#FFFFFF" : candy[r];
  const fg = quiet ? ink.base : r === "focus" ? ink.base : "#FFFFFF";
  return (
    <Squish
      label={label} onPress={onPress} disabled={disabled}
      style={[styles.bigButton, candyStyle(fill, 8 * s), quiet ? { borderColor: "#F1DDB8" } : {}, {
        minHeight: 84 * s, paddingHorizontal: 32 * s, borderRadius: 999, opacity: disabled ? 0.45 : 1,
      }]}
    >
      {icon && <MaterialCommunityIcons name={icon} size={36 * s} color={quiet ? candy[r] : fg} style={{ marginRight: 12 * s }} />}
      <Text style={{ fontFamily: font.uiBold, fontSize: 30 * s, color: fg }}>{label}</Text>
    </Squish>
  );
}

/**
 * A pointing hand that appears after a pause and taps toward the thing to press.
 * Pre-readers can't read "tap here", so this shows them. Place inside a relatively positioned wrapper.
 */
export function TapHint({ delay = 4000, size: d = 70, at = { right: -10, bottom: -40 } }: { delay?: number; size?: number; at?: ViewStyle }) {
  const calm = useSettings((st) => st.calmMode);
  const [show, setShow] = useState(false);
  const tap = useRef(new Animated.Value(0)).current;
  useEffect(() => { const t = setTimeout(() => setShow(true), delay); return () => clearTimeout(t); }, [delay]);
  useEffect(() => {
    if (!show || calm) return;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(tap, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.timing(tap, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.delay(250),
    ]));
    l.start();
    return () => l.stop();
  }, [show, calm, tap]);
  if (!show) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", zIndex: 30 }, at, {
      transform: [{ translateY: tap.interpolate({ inputRange: [0, 1], outputRange: [0, -d * 0.3] }) }, { translateX: tap.interpolate({ inputRange: [0, 1], outputRange: [0, -d * 0.15] }) }] }]}>
      <Text style={{ fontSize: d, transform: [{ rotate: "-20deg" }], textShadowColor: "#0006", textShadowRadius: 6, textShadowOffset: { width: 0, height: 3 } }}>👆</Text>
    </Animated.View>
  );
}

/** Big round picture button. Says its name out loud, so kids who can't read know what it is. */
export function RoundButton({ icon, label, r = "action", onPress, d: dIn = 120, hint, emoji }: { icon?: IconName; emoji?: string; label: string; r?: Role; onPress: () => void; d?: number; hint?: number }) {
  const s = useScale();
  const d = dIn * s;
  const fg = r === "focus" ? ink.base : "#fff";
  return (
    <View style={{ alignItems: "center", gap: 6 * s }}>
      <View>
        <Squish label={label} onPress={() => { say(label); onPress(); }} style={[styles.circle, candyStyle(candy[r], 9 * s), { width: d, height: d }]}>
          {emoji ? <Text style={{ fontSize: d * 0.5 }}>{emoji}</Text> : icon ? <MaterialCommunityIcons name={icon} size={d * 0.55} color={fg} /> : null}
        </Squish>
        {hint !== undefined && <TapHint delay={hint} size={d * 0.55} at={{ right: -d * 0.25, bottom: -d * 0.35 }} />}
      </View>
      <Text style={{ fontFamily: font.uiBold, fontSize: Math.max(18, d * 0.18), color: ink.base, textShadowColor: "#fff", textShadowRadius: 6 }}>{label}</Text>
    </View>
  );
}

// ---------- progress ----------
export function StepDots({ total, current }: { total: number; current: number }) {
  const s = useScale();
  const d = 34 * s;
  return (
    <View style={[styles.row, { marginLeft: 16 * s, gap: 10 * s }]}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.circle, {
          width: d, height: d, borderWidth: 3 * s,
          borderColor: i < current ? role.success.stroke : i === current ? role.action.stroke : surface.line,
          borderStyle: i > current ? "dashed" : "solid", backgroundColor: i < current ? role.success.fill : "#fff",
        }]}>
          {i < current && <MaterialCommunityIcons name="check" size={20 * s} color={role.success.stroke} />}
        </View>
      ))}
    </View>
  );
}

function PopStar({ on, d, delay }: { on: boolean; d: number; delay: number }) {
  const v = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (!on) return;
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, damping: 6, stiffness: 160, useNativeDriver: false })]).start();
  }, [on, delay, v]);
  return (
    <Animated.View style={{ transform: [{ scale: v }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) }] }}>
      <MaterialCommunityIcons name={on ? "star" : "star-outline"} size={d} color={on ? gold.fill : "#E2D4B8"} />
    </Animated.View>
  );
}

export function StarRow({ filled, total = 3, big }: { filled: number; total?: number; big?: boolean }) {
  const s = useScale();
  return (
    <View style={[styles.row, big ? {} : [styles.pill, { borderBottomWidth: 6 }], { gap: 6 * s, paddingHorizontal: big ? 0 : 18 * s, paddingVertical: big ? 0 : 8 * s }]}>
      {Array.from({ length: total }, (_, i) => (
        <PopStar key={i} on={i < filled} d={(big ? (i === 1 ? 160 : 125) : 46) * s} delay={big ? i * 250 : 0} />
      ))}
    </View>
  );
}

export function PawRow({ filled, total = 7 }: { filled: number; total?: number }) {
  const s = useScale();
  return (
    <View style={[styles.row, { gap: 6 * s, flexWrap: "wrap" }]}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.circle, { width: 40 * s, height: 40 * s, backgroundColor: i < filled ? party[i % party.length] : "#ffffffaa" }]}>
          <MaterialCommunityIcons name="paw" size={24 * s} color={i < filled ? "#fff" : "#D8CBB2"} />
        </View>
      ))}
    </View>
  );
}

// ---------- characters ----------
const TIER_EMOJI = ["👾", "🐰", "🐶", "🐛", "🦝", "🐿️", "🦉", "🐉", "🐆"];
const TIER_PROP = ["🖍️", "👓", "🎧", "🎓", "🔍", "📚", "🎓", "📕", "🥇"];
export const tierShortName = (level: number) => TIERS[level - 1].name.replace(/^The /, "");

/** Zoo-friend badge: glossy ring, the friend, and a prop. Bobs and wiggles when it's the current friend. */
export function AvatarBadge({ level, size: d, silhouette, bob }: { level: number; size: number; silhouette?: boolean; bob?: boolean }) {
  const t = TIERS[level - 1];
  const v = useLoop(1300, !!bob);
  const c = silhouette ? "#C9C3D6" : t.themeColor;
  return (
    <Animated.View
      accessibilityLabel={silhouette ? "A friend you have not met yet" : t.name}
      style={{ width: d, height: d, transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -d * 0.05] }) },
        { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "4deg"] }) },
      ] }}
    >
      <View style={[styles.circle, { width: d, height: d, backgroundColor: c, borderWidth: d * 0.035, borderColor: shade(c, -0.25), borderBottomWidth: d * 0.07 }]}>
        <View style={[styles.circle, { width: d * 0.84, height: d * 0.84, backgroundColor: silhouette ? "#ECE9F2" : "#FFFFFF", overflow: "hidden" }]}>
          <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: d * 0.36, backgroundColor: silhouette ? "#E0DCE8" : shade(c, 0.55) }} />
          {silhouette
            ? <MaterialCommunityIcons name="help" size={d * 0.45} color="#B9B5C6" />
            : <Text style={{ fontSize: d * 0.48, marginTop: d * 0.02 }}>{TIER_EMOJI[level - 1]}</Text>}
          <View style={{ position: "absolute", top: d * 0.07, left: d * 0.14, width: d * 0.24, height: d * 0.12, borderRadius: d, backgroundColor: "#fff", opacity: 0.7, transform: [{ rotate: "-25deg" }] }} />
        </View>
      </View>
      {!silhouette && (
        <View style={[styles.circle, { position: "absolute", right: -d * 0.02, bottom: d * 0.02, width: d * 0.34, height: d * 0.34, backgroundColor: "#fff", borderWidth: d * 0.025, borderColor: c }]}>
          <Text style={{ fontSize: d * 0.19 }}>{TIER_PROP[level - 1]}</Text>
        </View>
      )}
      {bob && !silhouette && <Sparkles d={d} />}
    </Animated.View>
  );
}

export type PipMood = "waving" | "talking" | "cheering" | "listening" | "thinking" | "pointing";

/** True while the voice is playing (polled; the audio manager has no events). */
function useTalking() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setOn(isSpeaking()), 150);
    return () => clearInterval(t);
  }, []);
  return on;
}

/** Blink, mouth flaps while speaking, arm waves. Frame-based so it works in SVG on every platform. */
function usePipFrames(mood: PipMood) {
  const calm = useSettings((st) => st.calmMode);
  const talking = useTalking();
  const [blink, setBlink] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => { if (!alive) return; setBlink(true); setTimeout(() => alive && setBlink(false), 130); loop(); }, 2200 + Math.random() * 2500);
    };
    loop();
    return () => { alive = false; clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (calm) return;
    const t = setInterval(() => setTick((x) => x + 1), mood === "waving" || mood === "cheering" ? 320 : 150);
    return () => clearInterval(t);
  }, [calm, mood]);
  return { blink, mouthOpen: talking && tick % 2 === 0, armUp: tick % 2 === 0 };
}

/** Pip the zookeeper, drawn as a cheerful kid with a safari hat. Swap for art in assets/pip/. */
export function PipFigure({ mood, d }: { mood: PipMood; d: number }) {
  const { blink, mouthOpen, armUp } = usePipFrames(mood);
  const happy = mood === "cheering" || mood === "waving";
  const shirt = "#2EC4B6";
  const skin = "#FFD1A8";
  const arm = (dPath: string, key: string) => (
    <G key={key}>
      <Path d={dPath} stroke={shirt} strokeWidth={11} strokeLinecap="round" fill="none" />
    </G>
  );
  const hand = (x: number, y: number) => <Circle cx={x} cy={y} r={6.5} fill={skin} />;
  let arms: ReactNode;
  if (mood === "waving") {
    const [hx, hy] = armUp ? [104, 50] : [108, 62];
    arms = <>{arm("M34 92 Q24 104 26 114", "l")}{hand(26, 115)}{arm(`M86 90 Q98 78 ${hx} ${hy + 6}`, "r")}{hand(hx, hy)}</>;
  } else if (mood === "cheering") {
    const lift = armUp ? 0 : 6;
    arms = <>{arm(`M34 90 Q20 76 16 ${58 + lift}`, "l")}{hand(16, 54 + lift)}{arm(`M86 90 Q100 76 104 ${58 + lift}`, "r")}{hand(104, 54 + lift)}</>;
  } else if (mood === "pointing") {
    arms = <>{arm("M34 92 Q24 104 26 114", "l")}{hand(26, 115)}{arm("M86 92 Q100 88 112 82", "r")}{hand(113, 81)}</>;
  } else if (mood === "thinking") {
    arms = <>{arm("M34 92 Q24 104 26 114", "l")}{hand(26, 115)}{arm("M86 94 Q90 80 74 76", "r")}{hand(72, 75)}</>;
  } else if (mood === "listening") {
    arms = <>{arm("M34 92 Q24 104 26 114", "l")}{hand(26, 115)}{arm("M86 90 Q98 74 92 58", "r")}{hand(91, 55)}</>;
  } else {
    arms = <>{arm("M34 92 Q24 104 26 114", "l")}{hand(26, 115)}{arm("M86 92 Q96 104 94 114", "r")}{hand(94, 115)}</>;
  }
  return (
    <Svg width={d} height={d * 1.1} viewBox="0 0 120 132">
      <Ellipse cx={60} cy={127} rx={30} ry={5} fill="#000" opacity={0.12} />
      {/* legs + boots */}
      <Rect x={44} y={108} width={12} height={16} rx={5} fill="#8D6E63" />
      <Rect x={64} y={108} width={12} height={16} rx={5} fill="#8D6E63" />
      <Rect x={40} y={118} width={19} height={9} rx={4.5} fill="#5D4037" />
      <Rect x={61} y={118} width={19} height={9} rx={4.5} fill="#5D4037" />
      {/* body */}
      <Rect x={32} y={80} width={56} height={36} rx={18} fill={shirt} />
      <Rect x={36} y={104} width={48} height={10} rx={5} fill="#F4A259" />
      <Path d="M52 82 L60 92 L68 82" stroke="#fff" strokeWidth={3} fill="none" strokeLinejoin="round" />
      <Circle cx={74} cy={96} r={5} fill="#FFC21A" stroke="#E09A00" strokeWidth={1.5} />
      {arms}
      {/* head */}
      <Circle cx={27} cy={54} r={7} fill={skin} />
      <Circle cx={93} cy={54} r={7} fill={skin} />
      <Circle cx={60} cy={52} r={33} fill={skin} />
      <Path d="M34 36 Q40 26 50 30 Q56 22 64 28 Q74 22 86 34 L86 40 L34 40 Z" fill="#E07A3F" />
      {/* eyes */}
      {blink ? (
        <>
          <Path d="M42 54 Q48 58 54 54" stroke={ink.base} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path d="M66 54 Q72 58 78 54" stroke={ink.base} strokeWidth={3} fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <Ellipse cx={48} cy={53} rx={7} ry={8.5} fill="#fff" />
          <Ellipse cx={72} cy={53} rx={7} ry={8.5} fill="#fff" />
          <Circle cx={mood === "thinking" ? 50 : 49} cy={mood === "thinking" ? 50 : 55} r={4.8} fill={ink.base} />
          <Circle cx={mood === "thinking" ? 74 : 73} cy={mood === "thinking" ? 50 : 55} r={4.8} fill={ink.base} />
          <Circle cx={51} cy={52} r={1.8} fill="#fff" />
          <Circle cx={75} cy={52} r={1.8} fill="#fff" />
        </>
      )}
      <Path d={happy ? "M41 42 Q47 38 53 41" : "M41 43 Q47 41 53 43"} stroke="#9C4F26" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d={happy ? "M67 41 Q73 38 79 42" : "M67 43 Q73 41 79 43"} stroke="#9C4F26" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Ellipse cx={38} cy={65} rx={6} ry={4} fill="#FF8FA3" opacity={0.6} />
      <Ellipse cx={82} cy={65} rx={6} ry={4} fill="#FF8FA3" opacity={0.6} />
      {/* mouth */}
      {mouthOpen ? (
        <G>
          <Ellipse cx={60} cy={70} rx={8} ry={7} fill="#8E2A3B" />
          <Ellipse cx={60} cy={74} rx={5} ry={3} fill="#FF7A8A" />
        </G>
      ) : happy ? (
        <Path d="M49 66 Q60 80 71 66 Z" fill="#8E2A3B" stroke="#8E2A3B" strokeWidth={2} strokeLinejoin="round" />
      ) : mood === "thinking" ? (
        <Path d="M53 70 Q60 67 67 70" stroke={ink.base} strokeWidth={3} fill="none" strokeLinecap="round" />
      ) : (
        <Path d="M51 67 Q60 75 69 67" stroke={ink.base} strokeWidth={3} fill="none" strokeLinecap="round" />
      )}
      {/* safari hat */}
      <Ellipse cx={60} cy={30} rx={42} ry={8} fill="#E8B400" />
      <Path d="M32 30 Q34 6 60 6 Q86 6 88 30 Z" fill="#FFD23F" />
      <Rect x={33} y={22} width={54} height={7} rx={3} fill="#FF4D6D" />
      <Circle cx={78} cy={25.5} r={4} fill="#fff" />
      <Path d="M76 25.5 L78 23 L80 25.5 L78 28 Z" fill="#FF4D6D" />
    </Svg>
  );
}

/** Pip in the corner: hops on every new line, sways while idle, talks with a moving mouth. */
export function Pip({ line, mood = "talking", speak }: { line: string; mood?: PipMood; speak?: () => void }) {
  const s = useScale();
  const replay = speak ?? (() => say(line));
  const calm = useSettings((st) => st.calmMode);
  const hop = useRef(new Animated.Value(0)).current;
  const bubble = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (calm) return;
    hop.setValue(0); bubble.setValue(0.6);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(hop, { toValue: mood === "cheering" ? -36 : -18, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.spring(hop, { toValue: 0, damping: 5, stiffness: 220, useNativeDriver: false }),
      ]),
      Animated.spring(bubble, { toValue: 1, damping: 7, stiffness: 200, useNativeDriver: false }),
    ]).start();
  }, [line, mood, calm, hop, bubble]);
  const sway = useLoop(1500);
  const rot = sway.interpolate({ inputRange: [0, 1], outputRange: ["-4deg", "4deg"] });
  const squash = sway.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.03, 1] });
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 20 * s, bottom: 14 * s, width: 430 * s }}>
      {line ? (
        <Animated.View style={{ transform: [{ scale: bubble }], transformOrigin: "bottom left" } as ViewStyle}>
          <Pressable accessibilityRole="button" accessibilityLabel={line} onPress={replay}
            style={[styles.row, { backgroundColor: "#fff", padding: 20 * s, borderRadius: 34 * s, alignItems: "flex-start", borderWidth: 4, borderColor: candy.action, borderBottomWidth: 8,
              shadowColor: "#0B3D91", shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }]}>
            <View style={[styles.circle, { width: 40 * s, height: 40 * s, backgroundColor: candy.action, marginRight: 12 * s }]}>
              <MaterialCommunityIcons name="volume-high" size={24 * s} color="#fff" />
            </View>
            <Text style={{ flex: 1, fontFamily: font.uiBold, fontSize: 25 * s, color: ink.base, lineHeight: 33 * s }}>{line}</Text>
          </Pressable>
          <View style={{ marginLeft: 70 * s, marginTop: -2, width: 0, height: 0, borderLeftWidth: 16 * s, borderRightWidth: 16 * s, borderTopWidth: 20 * s, borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: candy.action }} />
        </Animated.View>
      ) : null}
      <Pressable accessibilityLabel="Pip" onPress={replay} style={{ alignSelf: "flex-start", marginLeft: 10 * s }}>
        <View style={[styles.circle, { position: "absolute", left: 10 * s, bottom: 0, width: 170 * s, height: 52 * s, backgroundColor: "#5CC765", borderBottomWidth: 6 * s, borderColor: "#3FA34D" }]} />
        <Animated.View style={{ transform: [{ translateY: hop }, { rotate: rot }, { scaleY: squash }] }}>
          <PipFigure mood={mood} d={size.pip * s} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

// ---------- motion helpers ----------
export function usePop() {
  const v = useRef(new Animated.Value(0.6)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, damping: 9, stiffness: 180, useNativeDriver: false }).start(); }, [v]);
  return v;
}

export function useWobble(): [Animated.Value, () => void] {
  const x = useRef(new Animated.Value(0)).current;
  const calm = useSettings((st) => st.calmMode);
  const run = () => {
    if (calm) return;
    Animated.sequence([6, -6, 6, -6, 4, 0].map((v) => Animated.timing(x, { toValue: v, duration: 55, useNativeDriver: false }))).start();
  };
  return [x, run];
}

/** Twinkling stars around something special. */
export function Sparkles({ d }: { d: number }) {
  const calm = useSettings((st) => st.calmMode);
  const pop = usePop();
  const tw = useLoop(700);
  if (calm) return null;
  const spots: [number, number, string][] = [[-0.08, 0.05, gold.fill], [0.95, 0.7, party[0]], [0.15, 0.95, party[3]], [0.9, -0.05, party[2]]];
  return (
    <>
      {spots.map(([x, y, c], i) => (
        <Animated.View key={i} pointerEvents="none" style={{ position: "absolute", left: x * d, top: y * d,
          opacity: i % 2 ? tw : tw.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }),
          transform: [{ scale: pop }, { rotate: tw.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] }) }] }}>
          <MaterialCommunityIcons name="star-four-points" size={d * 0.14} color={c} />
        </Animated.View>
      ))}
    </>
  );
}

/** Confetti burst for big wins. Skipped in calm mode. */
export function Confetti({ count = 28 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const calm = useSettings((st) => st.calmMode);
  const bits = useRef(Array.from({ length: count }, (_, i) => ({
    v: new Animated.Value(0), x: Math.random(), drift: (Math.random() - 0.5) * 160, spin: 180 + Math.random() * 540,
    c: party[i % party.length], w: 10 + Math.random() * 10, delay: Math.random() * 400, round: i % 3 === 0,
  }))).current;
  useEffect(() => {
    if (calm) return;
    Animated.parallel(bits.map((b) => Animated.timing(b.v, { toValue: 1, duration: 1800 + Math.random() * 900, delay: b.delay, easing: Easing.out(Easing.quad), useNativeDriver: false }))).start();
  }, [bits, calm]);
  if (calm) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 20 }]}>
      {bits.map((b, i) => (
        <Animated.View key={i} style={{
          position: "absolute", left: b.x * width, top: -30, width: b.w, height: b.round ? b.w : b.w * 0.5, borderRadius: b.round ? b.w : 2, backgroundColor: b.c,
          opacity: b.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: b.v.interpolate({ inputRange: [0, 1], outputRange: [0, height * 0.9] }) },
            { translateX: b.v.interpolate({ inputRange: [0, 1], outputRange: [0, b.drift] }) },
            { rotate: b.v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.spin}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}

export function CheckBadge({ d }: { d: number }) {
  const pop = usePop();
  return (
    <Animated.View style={[styles.circle, candyStyle(candy.success, 4), { position: "absolute", top: -d * 0.35, right: -d * 0.35, width: d, height: d, borderWidth: border.meaningful, transform: [{ scale: pop }] }]}>
      <MaterialCommunityIcons name="check-bold" size={d * 0.6} color="#fff" />
    </Animated.View>
  );
}

export function PurdueStamp() {
  return (
    <View style={[styles.row, { backgroundColor: "#000", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }]}>
      <Text style={{ color: "#CFB991", fontFamily: font.uiBold, fontSize: 13 }}>Made by Purdue EPICS</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#D9F2FF", overflow: "hidden" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 5 },
  row: { flexDirection: "row", alignItems: "center" },
  circle: { borderRadius: 999, alignItems: "center", justifyContent: "center" },
  card: {
    backgroundColor: "#FFFFFF", borderColor: "#F1DDB8", borderWidth: border.rest + 1, borderBottomWidth: 7, borderRadius: radius.card,
    shadowColor: "#7A4B00", shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 8 },
  },
  pill: { backgroundColor: "#FFFFFF", borderColor: "#F1DDB8", borderWidth: border.rest + 1, borderRadius: 999 },
  bigButton: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
