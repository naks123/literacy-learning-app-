import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from "react-native-svg";
import { isSpeaking, say, sfx } from "../lib/audio/audio";
import { TIERS } from "../lib/progression/xp";
import { useSettings } from "../store/settings";
import { candy, drop, font, handCorners, ink, paper, party, type Role, size, tierInk } from "../theme/tokens";

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Uniform scale so 1366x768 layouts fit Chromebooks, iPads and Fire tablets. */
export function useScale() {
  const { width, height } = useWindowDimensions();
  return Math.max(0.55, Math.min(width / 1366, height / 820, 1.15));
}

// ---------- reduced motion: the in-app Calm mode OR the device setting ----------
let osReduce = false;
const osListeners = new Set<(v: boolean) => void>();
void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { osReduce = !!v; osListeners.forEach((f) => f(osReduce)); }).catch(() => undefined);
AccessibilityInfo.addEventListener?.("reduceMotionChanged", (v: boolean) => { osReduce = v; osListeners.forEach((f) => f(v)); });

/** True when motion should be minimal. */
export function useCalm() {
  const calm = useSettings((st) => st.calmMode);
  const [os, setOs] = useState(osReduce);
  useEffect(() => { osListeners.add(setOs); return () => { osListeners.delete(setOs); }; }, []);
  return calm || os;
}

/** A looping 0..1..0 value; still when motion is reduced. */
function useLoop(ms: number, enabled = true) {
  const v = useRef(new Animated.Value(0)).current;
  const calm = useCalm();
  useEffect(() => {
    if (calm || !enabled) { v.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [calm, enabled, ms, v]);
  return v;
}

/** Ink outline + hard offset shadow, the look of every kid control. */
export const inked = (fill: string, y = 5): ViewStyle => ({ backgroundColor: fill, borderColor: paper.ink, borderWidth: 3, ...drop(y) });

// ---------- page ----------
/** Paper with a faint print grain and a few hand-drawn doodles in the margins. */
function PaperPage({ festive }: { festive?: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const spin = useLoop(4000, !!festive);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="grain" width={14} height={14} patternUnits="userSpaceOnUse">
            <Circle cx={3} cy={4} r={1} fill={paper.bgDeep} />
            <Circle cx={10} cy={11} r={0.8} fill={paper.bgDeep} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill={festive ? paper.cream : paper.bg} />
        <Rect x={0} y={0} width={W} height={H} fill="url(#grain)" />
        {/* margin doodles: a squiggle, a star, little dashes */}
        <Path d={`M${W * 0.62} ${H * 0.09} q12 -14 24 0 t24 0 t24 0`} stroke={paper.teal} strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.55} />
        <Path d={`M${W * 0.93} ${H * 0.55} l6 14 l15 2 l-11 10 l3 15 l-13 -8 l-13 8 l3 -15 l-11 -10 l15 -2 z`} stroke={paper.mustard} strokeWidth={3.5} fill="none" strokeLinejoin="round" opacity={0.7} />
        <Path d={`M${W * 0.36} ${H * 0.94} l14 -6 M${W * 0.36 + 26} ${H * 0.92} l14 -6 M${W * 0.36 + 52} ${H * 0.9} l14 -6`} stroke={paper.tomato} strokeWidth={4} strokeLinecap="round" opacity={0.45} />
        <Circle cx={W * 0.05} cy={H * 0.42} r={9} stroke={paper.plum} strokeWidth={3.5} fill="none" opacity={0.55} />
      </Svg>
      {festive && (
        <Animated.View style={{ position: "absolute", left: W * 0.5 - H * 0.45, top: -H * 0.35, width: H * 0.9, height: H * 0.9, opacity: 0.35,
          transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["-6deg", "6deg"] }) }] }}>
          <Svg width={H * 0.9} height={H * 0.9} viewBox="0 0 100 100">
            {Array.from({ length: 16 }, (_, i) => <Path key={i} d="M50 50 L47 0 L53 0 Z" fill={i % 2 ? paper.mustard : paper.blush} transform={`rotate(${i * 22.5} 50 50)`} />)}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

export function Screen({ children, glow, style }: { children: ReactNode; glow?: boolean; style?: ViewStyle }) {
  return (
    <View style={[styles.screen, style]}>
      <PaperPage festive={glow} />
      {children}
    </View>
  );
}

export function TopBar({ left, center, onSpeak }: { left?: ReactNode; center?: ReactNode; onSpeak?: () => void }) {
  const s = useScale();
  return (
    <View style={[styles.topBar, { paddingHorizontal: 36 * s, paddingTop: 24 * s }]}>
      <View style={styles.row}>{left}</View>
      <View style={styles.row}>{center}</View>
      {onSpeak ? <SpeakerButton onPress={onSpeak} /> : <View />}
    </View>
  );
}

// ---------- buttons ----------
/** Every tappable thing presses down into its shadow and springs back. */
export function Squish({ onPress, children, style, disabled, label }: { onPress?: () => void; children: ReactNode; style?: ViewStyle | ViewStyle[]; disabled?: boolean; label?: string }) {
  const press = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.spring(press, { toValue: v, useNativeDriver: false, damping: 14, stiffness: 420 }).start();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPressIn={() => to(1)} onPressOut={() => to(0)} onPress={() => { sfx("tap"); onPress?.(); }}>
      <Animated.View style={[style, { transform: [
        { translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) },
        { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] }) },
      ] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function SpeakerButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = size.speaker * s;
  const talking = useTalking();
  const pulse = useLoop(420, talking);
  return (
    <Squish label="Hear it again" onPress={onPress} style={[styles.circle, inked(paper.mustard, 5 * s), { width: d, height: d }]}>
      <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] }}>
        <MaterialCommunityIcons name="volume-high" size={50 * s} color={paper.ink} />
      </Animated.View>
    </Squish>
  );
}

export function IconSquare({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  const s = useScale();
  return (
    <Squish label={label} onPress={onPress} style={[inked(paper.card, 5 * s), handCorners(24 * s), { width: size.homeButton * s, height: size.homeButton * s, alignItems: "center", justifyContent: "center" }]}>
      <MaterialCommunityIcons name={icon} size={46 * s} color={paper.ink} />
    </Squish>
  );
}

export function GameChip({ icon, r }: { icon: IconName; r: Role }) {
  const s = useScale();
  const d = size.gameChip * s;
  const wig = useLoop(1100);
  return (
    <Animated.View style={[styles.circle, inked(candy[r], 4 * s), { width: d, height: d, marginLeft: 16 * s,
      transform: [{ rotate: wig.interpolate({ inputRange: [0, 1], outputRange: ["-5deg", "5deg"] }) }] }]}>
      <MaterialCommunityIcons name={icon} size={36 * s} color={paper.ink} />
    </Animated.View>
  );
}

export function ContinueButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = size.continue * s;
  const pop = usePop();
  const nudge = useLoop(600);
  return (
    <Animated.View style={{ position: "absolute", right: 40 * s, bottom: 40 * s, transform: [{ scale: pop }] }}>
      <Animated.View style={{ transform: [{ translateX: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, 8 * s] }) }] }}>
        <Squish label="Next" onPress={onPress} style={[styles.circle, inked(paper.leaf, 7 * s), { width: d, height: d }]}>
          <MaterialCommunityIcons name="arrow-right-thick" size={80 * s} color={paper.ink} />
        </Squish>
      </Animated.View>
      <TapHint delay={5000} size={d * 0.5} at={{ left: -d * 0.25, bottom: -d * 0.3 }} />
    </Animated.View>
  );
}

export function BigButton({ label, icon, r = "action", onPress, quiet, disabled }: { label: string; icon?: IconName; r?: Role; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const s = useScale();
  return (
    <Squish label={label} onPress={onPress} disabled={disabled}
      style={[styles.bigButton, inked(quiet ? paper.card : candy[r], 6 * s), handCorners(26 * s), { minHeight: 80 * s, paddingHorizontal: 30 * s, opacity: disabled ? 0.45 : 1 }]}>
      {icon && <MaterialCommunityIcons name={icon} size={34 * s} color={paper.ink} style={{ marginRight: 12 * s }} />}
      <Text style={{ fontFamily: font.uiBold, fontSize: 28 * s, color: paper.ink }}>{label}</Text>
    </Squish>
  );
}

/**
 * A pointing hand that appears after a pause and taps toward the thing to press.
 * Pre-readers can't read "tap here", so this shows them. Place inside a positioned wrapper.
 */
export function TapHint({ delay = 4000, size: d = 70, at = { right: -10, bottom: -40 } }: { delay?: number; size?: number; at?: ViewStyle }) {
  const calm = useCalm();
  const [show, setShow] = useState(false);
  const tapV = useRef(new Animated.Value(0)).current;
  useEffect(() => { const t = setTimeout(() => setShow(true), delay); return () => clearTimeout(t); }, [delay]);
  useEffect(() => {
    if (!show || calm) return;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(tapV, { toValue: 1, duration: 340, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.timing(tapV, { toValue: 0, duration: 440, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.delay(260),
    ]));
    l.start();
    return () => l.stop();
  }, [show, calm, tapV]);
  if (!show) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", zIndex: 30 }, at, {
      transform: [{ translateY: tapV.interpolate({ inputRange: [0, 1], outputRange: [0, -d * 0.28] }) }, { translateX: tapV.interpolate({ inputRange: [0, 1], outputRange: [0, -d * 0.14] }) }, { rotate: "-18deg" }] }]}>
      <HandSvg d={d} />
    </Animated.View>
  );
}

/** Drawn pointing hand (cream glove, ink outline) so it matches the art style. */
function HandSvg({ d }: { d: number }) {
  return (
    <Svg width={d} height={d * 1.15} viewBox="0 0 60 70">
      <Path d="M22 6 Q22 2 26 2 Q30 2 30 6 L30 30 L33 30 Q37 30 37 34 L37 33 Q37 29 41 29 Q45 29 45 33 L45 35 Q45 31 49 31 Q53 31 53 35 L53 50 Q53 66 37 66 L30 66 Q20 66 15 57 L8 44 Q6 40 10 38 Q14 36 17 40 L22 47 Z"
        fill={paper.cream} stroke={paper.ink} strokeWidth={3} strokeLinejoin="round" transform="translate(0,2)" />
      <Path d="M30 32 L30 44 M37 34 L37 44 M45 36 L45 45" stroke={paper.ink} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

/** Big round picture button. Says its name out loud, so kids who can't read know what it is. */
export function RoundButton({ icon, label, r = "action", onPress, d: dIn = 120, hint, fill }: { icon?: IconName; label: string; r?: Role; onPress: () => void; d?: number; hint?: number; fill?: string }) {
  const s = useScale();
  const d = dIn * s;
  return (
    <View style={{ alignItems: "center", gap: 8 * s }}>
      <View>
        <Squish label={label} onPress={() => { say(label); onPress(); }} style={[styles.circle, inked(fill ?? candy[r], Math.max(5, d * 0.05)), { width: d, height: d }]}>
          {icon && <MaterialCommunityIcons name={icon} size={d * 0.52} color={paper.ink} />}
        </Squish>
        {hint !== undefined && <TapHint delay={hint} size={d * 0.5} at={{ right: -d * 0.25, bottom: -d * 0.35 }} />}
      </View>
      <View style={{ backgroundColor: paper.card, paddingHorizontal: 12 * s, paddingVertical: 3 * s, borderRadius: 10 * s, borderWidth: 2, borderColor: paper.ink }}>
        <Text style={{ fontFamily: font.uiBold, fontSize: Math.max(17, d * 0.15), color: paper.ink }}>{label}</Text>
      </View>
    </View>
  );
}

// ---------- progress ----------
function StarShape({ d, on }: { d: number; on: boolean }) {
  return (
    <Svg width={d} height={d} viewBox="0 0 50 50">
      <Path d="M25 3 L31 18 L47 19 L35 30 L39 46 L25 37 L11 46 L15 30 L3 19 L19 18 Z" fill={on ? paper.mustard : paper.card} stroke={on ? paper.ink : paper.line} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}

function PopStar({ on, d, delay }: { on: boolean; d: number; delay: number }) {
  const v = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (!on) return;
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, damping: 6, stiffness: 170, useNativeDriver: false })]).start();
  }, [on, delay, v]);
  return (
    <Animated.View style={{ transform: [{ scale: v }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["-80deg", "0deg"] }) }] }}>
      <StarShape d={d} on={on} />
    </Animated.View>
  );
}

export function StarRow({ filled, total = 3, big }: { filled: number; total?: number; big?: boolean }) {
  const s = useScale();
  return (
    <View style={[styles.row, { gap: 8 * s }]}>
      {Array.from({ length: total }, (_, i) => <PopStar key={i} on={i < filled} d={(big ? (i === 1 ? 150 : 118) : 44) * s} delay={big ? i * 260 : 0} />)}
    </View>
  );
}

/** Days played this week, shown as eggs in a nest (no numbers for kids). */
export function PawRow({ filled, total = 5 }: { filled: number; total?: number }) {
  const s = useScale();
  const vw = 54 * total + 20;
  return (
    <Svg width={vw * s} height={62 * s} viewBox={`0 0 ${vw} 62`}>
      <Path d={`M4 30 Q${vw / 2} 76 ${vw - 4} 30 Z`} fill="#B98A57" stroke={paper.ink} strokeWidth={3} strokeLinejoin="round" />
      {Array.from({ length: total }, (_, i) => {
        const on = i < filled;
        return <Ellipse key={i} cx={37 + i * 54} cy={26} rx={17} ry={21} fill={on ? party[i % party.length] : paper.card} stroke={on ? paper.ink : paper.line} strokeWidth={3} strokeDasharray={on ? undefined : "5 5"} />;
      })}
      <Path d={`M10 36 Q${vw / 2} 58 ${vw - 10} 36`} stroke="#8A6034" strokeWidth={3} fill="none" />
      <Path d={`M18 42 Q${vw / 2} 62 ${vw - 18} 42`} stroke="#8A6034" strokeWidth={3} fill="none" />
    </Svg>
  );
}

// ---------- characters ----------
export const tierShortName = (level: number) => TIERS[level - 1].name.replace(/^The /, "");

/** Hand-drawn animal face for each level (no emoji). viewBox 100x100, ink outlines. */
export function AnimalFace({ level, d, sleepy }: { level: number; d: number; sleepy?: boolean }) {
  const c = tierInk[level - 1];
  const O = { stroke: paper.ink, strokeWidth: 3.5, strokeLinejoin: "round" as const };
  const eyes = (y = 54, gap = 11, r = 4) => sleepy
    ? <><Path d={`M${50 - gap - 5} ${y} q5 4 10 0`} {...O} fill="none" strokeLinecap="round" /><Path d={`M${50 + gap - 5} ${y} q5 4 10 0`} {...O} fill="none" strokeLinecap="round" /></>
    : <><Circle cx={50 - gap} cy={y} r={r} fill={paper.ink} /><Circle cx={50 + gap} cy={y} r={r} fill={paper.ink} /><Circle cx={51.5 - gap} cy={y - 1.5} r={1.3} fill="#fff" /><Circle cx={51.5 + gap} cy={y - 1.5} r={1.3} fill="#fff" /></>;
  const cheeks = <><Ellipse cx={31} cy={64} rx={5} ry={3.2} fill={paper.blush} /><Ellipse cx={69} cy={64} rx={5} ry={3.2} fill={paper.blush} /></>;
  const smile = <Path d="M44 66 q3 4 6 0 q3 4 6 0" {...O} strokeWidth={3} fill="none" strokeLinecap="round" />;
  const head = (rx = 30, ry = 28, cy = 58) => <Ellipse cx={50} cy={cy} rx={rx} ry={ry} fill={c} {...O} />;
  let art: ReactNode;
  switch (level) {
    case 1: // Scribbler: a small friendly monster with antennae and a scribble tuft
      art = <>
        <Path d="M38 34 Q32 18 26 14" {...O} fill="none" strokeLinecap="round" /><Circle cx={25} cy={13} r={5} fill={paper.mustard} {...O} />
        <Path d="M62 34 Q68 18 74 14" {...O} fill="none" strokeLinecap="round" /><Circle cx={75} cy={13} r={5} fill={paper.tomato} {...O} />
        {head(31, 29)}
        <Path d="M40 32 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0" stroke={paper.ink} strokeWidth={3} fill="none" strokeLinecap="round" />
        {eyes()}{cheeks}<Path d="M42 66 q8 8 16 0" {...O} fill={paper.card} />
      </>; break;
    case 2: // Bunny
      art = <>
        <Ellipse cx={38} cy={22} rx={8} ry={20} fill={c} {...O} /><Ellipse cx={38} cy={24} rx={3.5} ry={13} fill={paper.card} />
        <Ellipse cx={62} cy={22} rx={8} ry={20} fill={c} {...O} transform="rotate(12 62 22)" /><Ellipse cx={62} cy={24} rx={3.5} ry={13} fill={paper.card} transform="rotate(12 62 24)" />
        {head()}{eyes()}{cheeks}
        <Path d="M47 61 L53 61 L50 65 Z" fill={paper.tomato} {...O} strokeWidth={2.5} />
        <Path d="M50 65 L50 69 M46 69 q4 4 8 0" {...O} strokeWidth={2.5} fill="none" /><Rect x={47.5} y={69} width={5} height={5} fill={paper.card} {...O} strokeWidth={2} />
      </>; break;
    case 3: // Puppy
      art = <>
        {head(29, 27)}
        <Ellipse cx={22} cy={52} rx={9} ry={18} fill="#2A7F74" {...O} transform="rotate(18 22 52)" />
        <Ellipse cx={78} cy={52} rx={9} ry={18} fill="#2A7F74" {...O} transform="rotate(-18 78 52)" />
        <Ellipse cx={50} cy={66} rx={13} ry={9} fill={paper.card} {...O} strokeWidth={2.5} />
        {eyes(52)}<Ellipse cx={50} cy={62} rx={5} ry={3.5} fill={paper.ink} />
        <Path d="M50 65 L50 69 M45 69 q5 5 10 0" {...O} strokeWidth={2.5} fill="none" /><Path d="M48 71 q2 6 4 0" fill={paper.tomato} {...O} strokeWidth={2} />
      </>; break;
    case 4: // Word Caterpillar
      art = <>
        <Circle cx={16} cy={74} r={12} fill={c} {...O} /><Circle cx={84} cy={74} r={12} fill={c} {...O} />
        <Path d="M42 32 Q38 18 32 16" {...O} fill="none" strokeLinecap="round" /><Circle cx={31} cy={15} r={4} fill={paper.ink} />
        <Path d="M58 32 Q62 18 68 16" {...O} fill="none" strokeLinecap="round" /><Circle cx={69} cy={15} r={4} fill={paper.ink} />
        {head(28, 27)}{eyes()}{cheeks}{smile}
      </>; break;
    case 5: // Raccoon
      art = <>
        <Path d="M24 40 L22 18 L42 32 Z" fill={c} {...O} /><Path d="M76 40 L78 18 L58 32 Z" fill={c} {...O} />
        {head()}
        <Path d="M26 52 Q38 42 50 52 Q62 42 74 52 Q66 62 50 58 Q34 62 26 52 Z" fill={paper.ink} />
        <Circle cx={39} cy={53} r={4.5} fill={paper.card} /><Circle cx={61} cy={53} r={4.5} fill={paper.card} />
        <Circle cx={39} cy={53} r={2.5} fill={paper.ink} /><Circle cx={61} cy={53} r={2.5} fill={paper.ink} />
        <Ellipse cx={50} cy={66} rx={4.5} ry={3} fill={paper.ink} />{smile}
      </>; break;
    case 6: // Squirrel with a big tail behind
      art = <>
        <Path d="M74 88 Q98 70 88 40 Q80 20 64 28 Q80 38 76 58 Q72 74 60 84 Z" fill="#D9892B" {...O} />
        <Path d="M30 38 L28 18 L36 24 L44 34 Z" fill={c} {...O} /><Path d="M70 38 L72 18 L64 24 L56 34 Z" fill={c} {...O} />
        {head(28, 27)}{eyes()}{cheeks}
        <Ellipse cx={50} cy={63} rx={4} ry={3} fill={paper.ink} />
        <Rect x={46} y={67} width={8} height={7} rx={1} fill={paper.card} {...O} strokeWidth={2.5} />
      </>; break;
    case 7: // Wise Owl
      art = <>
        <Path d="M24 38 L20 14 L40 30 Z" fill={c} {...O} /><Path d="M76 38 L80 14 L60 30 Z" fill={c} {...O} />
        {head(31, 30)}
        <Circle cx={38} cy={52} r={11} fill={paper.card} {...O} /><Circle cx={62} cy={52} r={11} fill={paper.card} {...O} />
        {sleepy ? <><Path d="M32 53 q6 4 12 0" {...O} fill="none" /><Path d="M56 53 q6 4 12 0" {...O} fill="none" /></>
          : <><Circle cx={39} cy={53} r={5} fill={paper.ink} /><Circle cx={63} cy={53} r={5} fill={paper.ink} /><Circle cx={41} cy={51} r={1.6} fill="#fff" /><Circle cx={65} cy={51} r={1.6} fill="#fff" /></>}
        <Path d="M45 63 L55 63 L50 72 Z" fill={paper.mustard} {...O} strokeWidth={2.5} />
        <Path d="M36 78 q4 -3 8 0 M48 80 q4 -3 8 0 M60 78 q4 -3 8 0" stroke={paper.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      </>; break;
    case 8: // Dragon
      art = <>
        <Path d="M30 36 L24 16 L40 30 Z" fill={paper.mustard} {...O} /><Path d="M70 36 L76 16 L60 30 Z" fill={paper.mustard} {...O} />
        <Path d="M42 30 L46 20 L50 30 L54 20 L58 30" fill={paper.leaf} {...O} />
        {head(31, 28)}{eyes(52)}
        <Ellipse cx={50} cy={67} rx={15} ry={9} fill={paper.blush} {...O} strokeWidth={2.5} />
        <Circle cx={45} cy={65} r={1.8} fill={paper.ink} /><Circle cx={55} cy={65} r={1.8} fill={paper.ink} />
        <Path d="M42 71 q8 5 16 0" {...O} strokeWidth={2.5} fill="none" />
      </>; break;
    default: // Champion Cheetah
      art = <>
        <Circle cx={28} cy={34} r={9} fill={c} {...O} /><Circle cx={72} cy={34} r={9} fill={c} {...O} />
        {head()}
        {[[34, 42], [64, 40], [28, 66], [72, 64], [50, 38], [40, 78], [60, 78]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={2.6} fill={paper.ink} />)}
        {eyes()}
        <Path d="M38 58 Q37 66 41 72 M62 58 Q63 66 59 72" stroke={paper.ink} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Path d="M46 63 L54 63 L50 67 Z" fill={paper.ink} />{smile}
      </>;
  }
  return <Svg width={d} height={d} viewBox="0 0 100 100">{art}</Svg>;
}

/** Level badge: the animal on a round paper plate. Bobs when it's the current friend. */
export function AvatarBadge({ level, size: d, silhouette, bob }: { level: number; size: number; silhouette?: boolean; bob?: boolean }) {
  const t = TIERS[level - 1];
  const v = useLoop(1400, !!bob);
  return (
    <Animated.View accessibilityLabel={silhouette ? "A friend you have not met yet" : t.name}
      style={{ width: d, height: d, transform: [
        { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -d * 0.05] }) },
        { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["-3deg", "3deg"] }) },
      ] }}>
      <View style={[styles.circle, inked(silhouette ? paper.bgDeep : paper.card, Math.max(3, d * 0.04)), { width: d, height: d, overflow: "hidden", borderStyle: silhouette ? "dashed" : "solid" }]}>
        {silhouette
          ? <Text style={{ fontFamily: font.uiBold, fontSize: d * 0.45, color: paper.inkFaint }}>?</Text>
          : <View style={{ marginTop: d * 0.04 }}><AnimalFace level={level} d={d * 0.92} /></View>}
      </View>
    </Animated.View>
  );
}

export type PipMood = "waving" | "talking" | "cheering" | "listening" | "thinking" | "pointing";

/** True while the voice is playing (polled; the audio manager has no events). */
function useTalking() {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setInterval(() => setOn(isSpeaking()), 150); return () => clearInterval(t); }, []);
  return on;
}

/** Blink, beak flaps while speaking, wing flaps. Frame-based so it works in SVG everywhere. */
function usePipFrames(mood: PipMood) {
  const calm = useCalm();
  const talking = useTalking();
  const [blink, setBlink] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => { t = setTimeout(() => { if (!alive) return; setBlink(true); setTimeout(() => alive && setBlink(false), 140); loop(); }, 2200 + Math.random() * 2600); };
    loop();
    return () => { alive = false; clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (calm) return;
    const t = setInterval(() => setTick((x) => x + 1), mood === "waving" || mood === "cheering" ? 300 : 140);
    return () => clearInterval(t);
  }, [calm, mood]);
  return { blink, beakOpen: talking && tick % 2 === 0, flap: tick % 2 === 0 };
}

/** Pip, the ReadNest bird: round, teal, cream belly, little crest. viewBox 120x120. */
export function PipFigure({ mood, d }: { mood: PipMood; d: number }) {
  const { blink, beakOpen, flap } = usePipFrames(mood);
  const O = { stroke: paper.ink, strokeWidth: 3.5, strokeLinejoin: "round" as const };
  const happy = mood === "cheering" || mood === "waving";
  // Wing angles [left, right] around each shoulder.
  const wing = mood === "cheering" ? (flap ? [-70, 70] : [-50, 50])
    : mood === "waving" ? [0, flap ? 75 : 45]
    : mood === "pointing" ? [0, 80]
    : mood === "thinking" ? [0, 120]
    : mood === "listening" ? [0, 95] : [0, 0];
  const eyeY = mood === "thinking" ? 50 : 53;
  const look = mood === "thinking" ? -2 : 1;
  return (
    <Svg width={d} height={d} viewBox="0 0 120 120">
      <Path d="M58 22 Q54 8 62 4 Q60 14 66 18 Q70 8 78 10 Q70 16 70 26" fill={paper.tomato} {...O} />
      <G transform={`rotate(${wing[0]} 30 66)`}><Path d="M32 58 Q10 64 14 88 Q28 86 36 74 Z" fill="#228579" {...O} /></G>
      <G transform={`rotate(${wing[1]} 90 66)`}><Path d="M88 58 Q110 64 106 88 Q92 86 84 74 Z" fill="#228579" {...O} /></G>
      <Ellipse cx={60} cy={66} rx={34} ry={36} fill={paper.teal} {...O} />
      <Ellipse cx={60} cy={78} rx={22} ry={21} fill={paper.cream} {...O} strokeWidth={3} />
      <Path d="M52 74 q4 3 8 0 M60 82 q4 3 8 0 M50 86 q4 3 8 0" stroke="#E2CFA0" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      {blink ? <>
        <Path d={`M40 ${eyeY} q6 5 12 0`} {...O} fill="none" strokeLinecap="round" /><Path d={`M68 ${eyeY} q6 5 12 0`} {...O} fill="none" strokeLinecap="round" />
      </> : <>
        <Circle cx={46} cy={eyeY} r={8} fill="#fff" {...O} strokeWidth={3} /><Circle cx={74} cy={eyeY} r={8} fill="#fff" {...O} strokeWidth={3} />
        <Circle cx={47 + (look < 0 ? 1 : 0)} cy={eyeY + look} r={4.2} fill={paper.ink} />
        <Circle cx={75 + (look < 0 ? 1 : 0)} cy={eyeY + look} r={4.2} fill={paper.ink} />
        <Circle cx={48.5} cy={eyeY - 1.5} r={1.4} fill="#fff" /><Circle cx={76.5} cy={eyeY - 1.5} r={1.4} fill="#fff" />
      </>}
      <Ellipse cx={36} cy={64} rx={5} ry={3.2} fill={paper.blush} /><Ellipse cx={84} cy={64} rx={5} ry={3.2} fill={paper.blush} />
      {beakOpen || happy ? <>
        <Path d="M52 62 L68 62 L60 69 Z" fill={paper.mustard} {...O} strokeWidth={3} />
        <Path d={`M54 ${beakOpen ? 71 : 69} L66 ${beakOpen ? 71 : 69} L60 ${beakOpen ? 77 : 73} Z`} fill="#E09A1E" {...O} strokeWidth={3} />
      </> : <Path d="M52 62 L68 62 L60 72 Z" fill={paper.mustard} {...O} strokeWidth={3} />}
      <Path d="M50 101 L48 110 M48 110 l-5 3 M48 110 l4 3 M70 101 L72 110 M72 110 l-4 3 M72 110 l5 3" stroke={paper.mustard} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

/** Pip in the corner, sitting in a nest: hops on every new line, sways while idle. */
export function Pip({ line, mood = "talking", speak }: { line: string; mood?: PipMood; speak?: () => void }) {
  const s = useScale();
  const replay = speak ?? (() => say(line));
  const calm = useCalm();
  const hop = useRef(new Animated.Value(0)).current;
  const bubble = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (calm) return;
    hop.setValue(0); bubble.setValue(0.7);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(hop, { toValue: mood === "cheering" ? -34 : -16, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.spring(hop, { toValue: 0, damping: 6, stiffness: 240, useNativeDriver: false }),
      ]),
      Animated.spring(bubble, { toValue: 1, damping: 8, stiffness: 220, useNativeDriver: false }),
    ]).start();
  }, [line, mood, calm, hop, bubble]);
  const sway = useLoop(1500);
  const rot = sway.interpolate({ inputRange: [0, 1], outputRange: ["-3deg", "3deg"] });
  const P = size.pip * s;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 22 * s, bottom: 10 * s, width: 420 * s }}>
      {line ? (
        <Animated.View style={{ transform: [{ scale: bubble }], transformOrigin: "bottom left" } as ViewStyle}>
          <Pressable accessibilityRole="button" accessibilityLabel={line} onPress={replay}
            style={[styles.row, inked(paper.card, 5), handCorners(26 * s), { padding: 18 * s, alignItems: "flex-start" }]}>
            <View style={[styles.circle, { width: 38 * s, height: 38 * s, backgroundColor: paper.mustard, borderWidth: 2.5, borderColor: paper.ink, marginRight: 12 * s }]}>
              <MaterialCommunityIcons name="volume-high" size={22 * s} color={paper.ink} />
            </View>
            <Text style={{ flex: 1, fontFamily: font.ui, fontSize: 24 * s, color: paper.ink, lineHeight: 32 * s }}>{line}</Text>
          </Pressable>
          <Svg width={40 * s} height={26 * s} viewBox="0 0 40 26" style={{ marginLeft: 70 * s, marginTop: -3 }}>
            <Path d="M2 0 L38 0 L10 24 Z" fill={paper.card} stroke={paper.ink} strokeWidth={3} strokeLinejoin="round" />
            <Rect x={0} y={0} width={40} height={3} fill={paper.card} />
          </Svg>
        </Animated.View>
      ) : null}
      <Pressable accessibilityLabel="Pip" onPress={replay} style={{ alignSelf: "flex-start", marginLeft: 6 * s, width: P * 1.25, height: P }}>
        <Animated.View style={{ position: "absolute", left: P * 0.12, top: 0, transform: [{ translateY: hop }, { rotate: rot }] }}>
          <PipFigure mood={mood} d={P} />
        </Animated.View>
        <Svg width={P * 1.25} height={P * 0.42} viewBox="0 0 150 50" style={{ position: "absolute", left: 0, bottom: -P * 0.06 }}>
          <Path d="M6 12 Q75 4 144 12 Q140 46 75 48 Q10 46 6 12 Z" fill="#B98A57" stroke={paper.ink} strokeWidth={3.5} strokeLinejoin="round" />
          <Path d="M14 20 Q75 34 136 20 M18 30 Q75 44 132 30 M30 14 L44 26 M60 12 L70 28 M92 12 L84 28 M118 14 L106 26" stroke="#8A6034" strokeWidth={3} fill="none" strokeLinecap="round" />
        </Svg>
      </Pressable>
    </View>
  );
}

// ---------- motion helpers ----------
export function usePop() {
  const v = useRef(new Animated.Value(0.6)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, damping: 9, stiffness: 190, useNativeDriver: false }).start(); }, [v]);
  return v;
}

export function useWobble(): [Animated.Value, () => void] {
  const x = useRef(new Animated.Value(0)).current;
  const calm = useCalm();
  const run = () => {
    if (calm) return;
    Animated.sequence([6, -6, 6, -6, 4, 0].map((v) => Animated.timing(x, { toValue: v, duration: 55, useNativeDriver: false }))).start();
  };
  return [x, run];
}

/** Little drawn stars that twinkle around something special. */
export function Sparkles({ d }: { d: number }) {
  const calm = useCalm();
  const pop = usePop();
  const tw = useLoop(650);
  if (calm) return null;
  const spots: [number, number, string][] = [[-0.1, 0.02, paper.mustard], [0.95, 0.72, paper.tomato], [0.12, 0.96, paper.teal], [0.9, -0.06, paper.plum]];
  return (
    <>
      {spots.map(([x, y, c], i) => (
        <Animated.View key={i} pointerEvents="none" style={{ position: "absolute", left: x * d, top: y * d,
          opacity: i % 2 ? tw : tw.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }),
          transform: [{ scale: pop }, { rotate: tw.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "40deg"] }) }] }}>
          <Svg width={d * 0.15} height={d * 0.15} viewBox="0 0 20 20">
            <Path d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0 Z" fill={c} stroke={paper.ink} strokeWidth={1.5} strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      ))}
    </>
  );
}

/** Paper-scrap confetti for big wins. Skipped when motion is reduced. */
export function Confetti({ count = 28 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const calm = useCalm();
  const bits = useRef(Array.from({ length: count }, (_, i) => ({
    v: new Animated.Value(0), x: Math.random(), drift: (Math.random() - 0.5) * 160, spin: 180 + Math.random() * 540,
    c: party[i % party.length], w: 12 + Math.random() * 10, delay: Math.random() * 400, kind: i % 3,
  }))).current;
  useEffect(() => {
    if (calm) return;
    Animated.parallel(bits.map((b) => Animated.timing(b.v, { toValue: 1, duration: 1700 + Math.random() * 900, delay: b.delay, easing: Easing.out(Easing.quad), useNativeDriver: false }))).start();
  }, [bits, calm]);
  if (calm) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 20 }]}>
      {bits.map((b, i) => (
        <Animated.View key={i} style={{
          position: "absolute", left: b.x * width, top: -30, width: b.w, height: b.kind === 0 ? b.w : b.w * 0.55,
          borderRadius: b.kind === 0 ? b.w : 2, backgroundColor: b.c, borderWidth: 2, borderColor: paper.ink,
          opacity: b.v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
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
    <Animated.View style={[styles.circle, inked(paper.leaf, 3), { position: "absolute", top: -d * 0.35, right: -d * 0.35, width: d, height: d, transform: [{ scale: pop }] }]}>
      <MaterialCommunityIcons name="check-bold" size={d * 0.6} color={paper.ink} />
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
  screen: { flex: 1, backgroundColor: paper.bg, overflow: "hidden" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 5 },
  row: { flexDirection: "row", alignItems: "center" },
  circle: { borderRadius: 999, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: paper.card, borderColor: paper.ink, borderWidth: 3, borderRadius: 28, ...drop(5) },
  pill: { backgroundColor: paper.card, borderColor: paper.ink, borderWidth: 3, borderRadius: 999 },
  bigButton: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
});

export { ink };
