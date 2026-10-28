import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View, type ViewStyle, useWindowDimensions } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { say, sfx } from "../lib/audio/audio";
import { TIERS } from "../lib/progression/xp";
import { useSettings } from "../store/settings";
import { border, font, gold, ink, radius, role, type Role, shadow, size, surface } from "../theme/tokens";

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Uniform scale so 1366x768 layouts fit Chromebooks, iPads and Fire tablets. */
export function useScale() {
  const { width, height } = useWindowDimensions();
  return Math.max(0.55, Math.min(width / 1366, height / 820, 1.15));
}

// ---------- layout ----------
export function Screen({ children, glow, style }: { children: ReactNode; glow?: boolean; style?: ViewStyle }) {
  const { width } = useWindowDimensions();
  return (
    <View style={[styles.screen, style]}>
      {glow && <View pointerEvents="none" style={[styles.glow, { width: width * 0.7, height: width * 0.7, borderRadius: width, left: width * 0.2 }]} />}
      {children}
    </View>
  );
}

export function TopBar({ left, center, onSpeak }: { left?: ReactNode; center?: ReactNode; onSpeak?: () => void }) {
  const s = useScale();
  return (
    <View style={[styles.topBar, { paddingHorizontal: 40 * s, paddingTop: 28 * s }]}>
      <View style={styles.row}>{left}</View>
      <View style={styles.row}>{center}</View>
      {onSpeak ? <SpeakerButton onPress={onSpeak} /> : <View />}
    </View>
  );
}

// ---------- buttons ----------
export function Squish({ onPress, children, style, disabled, label }: { onPress?: () => void; children: ReactNode; style?: ViewStyle | ViewStyle[]; disabled?: boolean; label?: string }) {
  const sc = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(sc, { toValue: v, useNativeDriver: false, damping: 12, stiffness: 300 }).start();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPressIn={() => to(0.94)} onPressOut={() => to(1)}
      onPress={() => { sfx("tap"); onPress?.(); }}
    >
      <Animated.View style={[style, { transform: [{ scale: sc }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function SpeakerButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = size.speaker * s;
  return (
    <Squish label="Hear it again" onPress={onPress} style={[styles.circle, { width: d, height: d, backgroundColor: role.action.fill, borderColor: role.action.stroke, borderWidth: 5 * s }]}>
      <MaterialCommunityIcons name="volume-high" size={56 * s} color={role.action.stroke} />
    </Squish>
  );
}

export function IconSquare({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  const s = useScale();
  return (
    <Squish label={label} onPress={onPress} style={[styles.card, { width: size.homeButton * s, height: size.homeButton * s, borderRadius: 26 * s, alignItems: "center", justifyContent: "center" }]}>
      <MaterialCommunityIcons name={icon} size={44 * s} color={ink.base} />
    </Squish>
  );
}

export function GameChip({ icon, r }: { icon: IconName; r: Role }) {
  const s = useScale();
  const d = size.gameChip * s;
  return (
    <View style={[styles.circle, { width: d, height: d, backgroundColor: role[r].fill, marginLeft: 16 * s }]}>
      <MaterialCommunityIcons name={icon} size={38 * s} color={role[r].stroke} />
    </View>
  );
}

export function ContinueButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = size.continue * s;
  const pop = usePop();
  return (
    <Animated.View style={{ position: "absolute", right: 40 * s, bottom: 40 * s, transform: [{ scale: pop }] }}>
      <Squish label="Next" onPress={onPress} style={[styles.circle, { width: d, height: d, backgroundColor: role.success.fill, borderColor: role.success.stroke, borderWidth: 5 * s }]}>
        <MaterialCommunityIcons name="arrow-right" size={72 * s} color={role.success.stroke} />
      </Squish>
    </Animated.View>
  );
}

export function BigButton({ label, icon, r = "action", onPress, quiet, disabled }: { label: string; icon?: IconName; r?: Role; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const s = useScale();
  const c = role[r];
  return (
    <Squish
      label={label} onPress={onPress} disabled={disabled}
      style={[styles.bigButton, {
        minHeight: 84 * s, paddingHorizontal: 32 * s, borderRadius: radius.button * s, opacity: disabled ? 0.45 : 1,
        backgroundColor: quiet ? surface.card : c.fill, borderColor: quiet ? surface.line : c.stroke, borderWidth: (quiet ? 2 : 4) * s,
      }]}
    >
      {icon && <MaterialCommunityIcons name={icon} size={36 * s} color={quiet ? ink.base : c.stroke} style={{ marginRight: 14 * s }} />}
      <Text style={{ fontFamily: font.uiBold, fontSize: 30 * s, color: quiet ? ink.base : c.stroke }}>{label}</Text>
    </Squish>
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
          borderStyle: i > current ? "dashed" : "solid", backgroundColor: i < current ? role.success.fill : "transparent",
        }]}>
          {i < current && <MaterialCommunityIcons name="check" size={20 * s} color={role.success.stroke} />}
        </View>
      ))}
    </View>
  );
}

export function StarRow({ filled, total = 3, big }: { filled: number; total?: number; big?: boolean }) {
  const s = useScale();
  return (
    <View style={[styles.row, big ? {} : styles.pill, { gap: 8 * s, paddingHorizontal: big ? 0 : 20 * s, paddingVertical: big ? 0 : 10 * s }]}>
      {Array.from({ length: total }, (_, i) => (
        <MaterialCommunityIcons key={i} name={i < filled ? "star" : "star-outline"} size={(big ? (i === 1 ? 150 : 120) : 50) * s} color={i < filled ? gold.fill : surface.line} />
      ))}
    </View>
  );
}

export function PawRow({ filled, total = 7 }: { filled: number; total?: number }) {
  const s = useScale();
  return (
    <View style={[styles.row, { gap: 6 * s, flexWrap: "wrap" }]}>
      {Array.from({ length: total }, (_, i) => (
        <MaterialCommunityIcons key={i} name={i < filled ? "paw" : "paw-outline"} size={30 * s} color={i < filled ? role.sound.stroke : surface.line} />
      ))}
    </View>
  );
}

// ---------- characters ----------
const TIER_EMOJI = ["👾", "🐰", "🐶", "🐛", "🦝", "🐿️", "🦉", "🐉", "🐆"];
const TIER_PROP = ["🖍️", "👓", "🎧", "🎓", "🔍", "📚", "🎓", "📕", "🥇"];
export const tierShortName = (level: number) => TIERS[level - 1].name.replace(/^The /, "");

/** Placeholder avatar badge (swap for assets/avatars/*.png art). */
export function AvatarBadge({ level, size: d, silhouette, bob }: { level: number; size: number; silhouette?: boolean; bob?: boolean }) {
  const t = TIERS[level - 1];
  const y = useRef(new Animated.Value(0)).current;
  const calm = useSettings((st) => st.calmMode);
  useEffect(() => {
    if (!bob || calm) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(y, { toValue: -6, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(y, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [bob, calm, y]);
  return (
    <Animated.View
      accessibilityLabel={silhouette ? "A friend you have not met yet" : t.name}
      style={[styles.circle, {
        width: d, height: d, transform: [{ translateY: y }],
        backgroundColor: silhouette ? "#E3E1EA" : t.themeColor + "33", borderWidth: Math.max(3, d * 0.04), borderColor: silhouette ? surface.line : t.themeColor,
      }]}
    >
      {silhouette ? (
        <MaterialCommunityIcons name="help" size={d * 0.45} color="#B9B5C6" />
      ) : (
        <>
          <Text style={{ fontSize: d * 0.5 }}>{TIER_EMOJI[level - 1]}</Text>
          <Text style={{ position: "absolute", right: d * 0.06, bottom: d * 0.04, fontSize: d * 0.22 }}>{TIER_PROP[level - 1]}</Text>
        </>
      )}
    </Animated.View>
  );
}

export type PipMood = "waving" | "talking" | "cheering" | "listening" | "thinking" | "pointing";

/** Pip the zookeeper: round, sunshine and sky colors, safari hat. Swap for art in assets/pip/. */
export function PipFigure({ mood, d }: { mood: PipMood; d: number }) {
  const happy = mood === "cheering" || mood === "waving";
  return (
    <Svg width={d} height={d} viewBox="0 0 100 100">
      <Ellipse cx={50} cy={92} rx={26} ry={5} fill="#000" opacity={0.07} />
      <Rect x={28} y={56} width={44} height={34} rx={16} fill="#3DB8FF" />
      <Rect x={44} y={58} width={12} height={30} rx={4} fill="#FFD23F" />
      <Circle cx={50} cy={42} r={22} fill="#FFD9B8" />
      <Circle cx={41} cy={40} r={3.2} fill={ink.base} />
      <Circle cx={59} cy={40} r={3.2} fill={ink.base} />
      <Circle cx={36} cy={48} r={3.5} fill="#FF9AA2" opacity={0.7} />
      <Circle cx={64} cy={48} r={3.5} fill="#FF9AA2" opacity={0.7} />
      <Path d={happy ? "M40 48 Q50 58 60 48" : mood === "thinking" ? "M44 51 Q50 49 56 51" : "M42 49 Q50 55 58 49"} stroke={ink.base} strokeWidth={2.5} fill={happy ? "#fff" : "none"} strokeLinecap="round" />
      <Path d="M24 30 Q50 6 76 30 Z" fill="#FFD23F" />
      <Rect x={18} y={28} width={64} height={7} rx={3.5} fill="#E8B400" />
      <Rect x={30} y={24} width={40} height={4} fill="#FF9F1C" />
      <G>
        {mood === "waving" && <Path d="M72 62 L86 44" stroke="#3DB8FF" strokeWidth={8} strokeLinecap="round" />}
        {mood === "cheering" && <><Path d="M30 62 L16 42" stroke="#3DB8FF" strokeWidth={8} strokeLinecap="round" /><Path d="M70 62 L84 42" stroke="#3DB8FF" strokeWidth={8} strokeLinecap="round" /></>}
        {mood === "pointing" && <Path d="M72 64 L94 58" stroke="#3DB8FF" strokeWidth={8} strokeLinecap="round" />}
        {mood === "listening" && <Path d="M70 62 Q80 50 72 40" stroke="#3DB8FF" strokeWidth={8} strokeLinecap="round" fill="none" />}
      </G>
    </Svg>
  );
}

export function Pip({ line, mood = "talking", speak }: { line: string; mood?: PipMood; speak?: () => void }) {
  const s = useScale();
  const replay = speak ?? (() => say(line));
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 24 * s, bottom: 20 * s, width: 420 * s }}>
      <Pressable accessibilityRole="button" accessibilityLabel={line} onPress={replay} style={[styles.card, styles.row, { padding: 22 * s, borderRadius: 28 * s, alignItems: "flex-start" }]}>
        <MaterialCommunityIcons name="volume-medium" size={30 * s} color={role.action.stroke} style={{ marginRight: 10 * s, marginTop: 2 * s }} />
        <Text style={{ flex: 1, fontFamily: font.ui, fontSize: 25 * s, color: ink.base, lineHeight: 32 * s }}>{line}</Text>
      </Pressable>
      <View style={{ marginLeft: 50 * s, width: 0, height: 0, borderLeftWidth: 14 * s, borderRightWidth: 14 * s, borderTopWidth: 16 * s, borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: surface.line }} />
      <PipFigure mood={mood} d={size.pip * s} />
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

export function Sparkles({ d }: { d: number }) {
  const calm = useSettings((st) => st.calmMode);
  const pop = usePop();
  if (calm) return null;
  const spots: [number, number, string][] = [[-0.08, 0.1, gold.fill], [1.0, 0.75, role.sound.stroke], [0.2, 1.02, "#3DB8FF"]];
  return (
    <>
      {spots.map(([x, y, c], i) => (
        <Animated.View key={i} pointerEvents="none" style={{ position: "absolute", left: x * d, top: y * d, transform: [{ scale: pop }] }}>
          <MaterialCommunityIcons name="star-four-points" size={d * 0.13} color={c} />
        </Animated.View>
      ))}
    </>
  );
}

export function CheckBadge({ d }: { d: number }) {
  const pop = usePop();
  return (
    <Animated.View style={[styles.circle, { position: "absolute", top: -d * 0.35, right: -d * 0.35, width: d, height: d, backgroundColor: role.success.fill, borderColor: role.success.stroke, borderWidth: border.meaningful, transform: [{ scale: pop }] }]}>
      <MaterialCommunityIcons name="check" size={d * 0.6} color={role.success.stroke} />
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
  screen: { flex: 1, backgroundColor: surface.paper, overflow: "hidden" },
  glow: { position: "absolute", top: "-10%", backgroundColor: surface.glow, opacity: 0.45 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 5 },
  row: { flexDirection: "row", alignItems: "center" },
  circle: { borderRadius: 999, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: surface.card, borderColor: surface.line, borderWidth: border.rest, ...shadow.card },
  pill: { backgroundColor: surface.card, borderColor: surface.line, borderWidth: border.rest, borderRadius: 999 },
  bigButton: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
