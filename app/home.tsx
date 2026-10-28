import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { GrownUpGate } from "../src/components/Gate";
import { AvatarBadge, PawRow, Pip, Squish, StarRow, TopBar, Screen, styles, tierShortName, useScale, type IconName } from "../src/components/kit";
import { say } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useActive } from "../src/store/profiles";
import { useSettings } from "../src/store/settings";
import { font, ink, role, surface, type Role } from "../src/theme/tokens";

const ACTIVITIES: { key: string; label: string; icon: IconName; r: Role; star: "hearIt" | "trace" | "bubbles" }[] = [
  { key: "hear", label: "Hear It", icon: "ear-hearing", r: "sound", star: "hearIt" },
  { key: "trace", label: "Trace It", icon: "pencil", r: "action", star: "trace" },
  { key: "build", label: "Build It", icon: "puzzle", r: "focus", star: "trace" },
  { key: "bubbles", label: "Word Bubbles", icon: "chat-processing", r: "success", star: "bubbles" },
];

export default function Home() {
  const p = useActive();
  const s = useScale();
  const { width } = useWindowDimensions();
  const calm = useSettings((st) => st.calmMode);
  const [gate, setGate] = useState(false);
  const pulse = useState(() => new Animated.Value(1))[0];

  const lessonN = p?.currentLesson ?? 1;
  const tier = tierForLesson(lessonN);
  const next = TIERS[tier.level] ?? null;
  const stopsLeft = tier.endingLesson - lessonN + 1;
  const line = next
    ? `Hi, friend! Tap the big paw to play. ${stopsLeft} more ${stopsLeft === 1 ? "stop" : "stops"} to meet ${tierShortName(next.level)}!`
    : "Hi, friend! Tap the big paw to play. You're a Champion reader!";

  useEffect(() => { if (p) say(line); }, [line, p]);
  useEffect(() => {
    if (calm) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.08, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [calm, pulse]);

  if (!p) return <Redirect href="/" />;

  const stars = p.stars[lessonN] ?? [];
  const weekDays = p.daysPlayed.filter((d) => Date.now() - new Date(d).getTime() < 7 * 864e5).length;

  // Path: a window of up to 6 stops ending at the next friend.
  const first = Math.max(tier.startingLesson, Math.min(lessonN - 2, tier.endingLesson - 5));
  const stops = Array.from({ length: Math.min(6, tier.endingLesson - first + 1) }, (_, i) => first + i);
  const mapW = Math.max(520, width - 560 * s);
  const mapH = 420 * s;
  const n = stops.length + 1;
  const pos = (i: number) => ({ x: (mapW * (i + 0.6)) / (n + 0.2), y: mapH * (0.5 + 0.22 * Math.sin(i * 1.3 + 0.6)) });
  const pathD = Array.from({ length: n }, (_, i) => pos(i)).map((pt, i) => `${i ? "L" : "M"}${pt.x},${pt.y}`).join(" ");

  return (
    <Screen>
      <TopBar
        left={<View style={{ marginLeft: 420 * s }}><StarRow filled={stars.length} /></View>}
        center={<Squish label="Grown-ups" onPress={() => setGate(true)} style={[styles.pill, styles.row, { paddingHorizontal: 22 * s, paddingVertical: 12 * s, gap: 8 * s }]}>
          <MaterialCommunityIcons name="account-circle-outline" size={26 * s} color={ink.base} />
          <Text style={{ fontFamily: font.ui, fontSize: 20 * s, color: ink.base }}>Grown-ups</Text>
        </Squish>}
        onSpeak={() => say(line)}
      />
      {/* left column */}
      <View style={{ position: "absolute", left: 40 * s, top: 24 * s, width: 340 * s, gap: 14 * s }}>
        <AvatarBadge level={tier.level} size={230 * s} bob />
        <Text style={{ fontFamily: font.uiBold, fontSize: 44 * s, color: ink.base }}>{tierShortName(tier.level)}</Text>
        <PawRow filled={weekDays} />
        <Squish label="My Zoo" onPress={() => router.push("/zoo")} style={[styles.card, styles.row, { alignSelf: "flex-start", gap: 10 * s, paddingHorizontal: 24 * s, paddingVertical: 14 * s, borderRadius: 24 * s }]}>
          <MaterialCommunityIcons name="binoculars" size={34 * s} color={role.success.stroke} />
          <Text style={{ fontFamily: font.uiBold, fontSize: 26 * s, color: ink.base }}>My Zoo</Text>
        </Squish>
      </View>
      {/* path map */}
      <View style={{ position: "absolute", left: 420 * s, right: 40 * s, top: 140 * s, height: mapH, borderRadius: 40 * s, backgroundColor: tier.themeColor + "1F", borderWidth: 2, borderColor: tier.themeColor + "40", overflow: "hidden" }}>
        <Svg width={mapW} height={mapH} style={{ position: "absolute" }}>
          <Path d={pathD} stroke={tier.themeColor} strokeOpacity={0.55} strokeWidth={14 * s} strokeDasharray={`2 ${22 * s}`} strokeLinecap="round" fill="none" />
        </Svg>
        {stops.map((l, i) => {
          const pt = pos(i);
          const done = p.completed.includes(l);
          const cur = l === lessonN;
          const d = (cur ? 120 : 84) * s;
          const node = (
            <View style={[styles.circle, { width: d, height: d, borderWidth: 5 * s, borderStyle: done || cur ? "solid" : "dashed",
              borderColor: done ? role.success.stroke : cur ? tier.themeColor : surface.line,
              backgroundColor: done ? role.success.fill : surface.card }]}>
              <MaterialCommunityIcons name={done ? "check" : cur ? "paw" : "circle-small"} size={d * 0.5} color={done ? role.success.stroke : cur ? tier.themeColor : surface.line} />
            </View>
          );
          return (
            <Animated.View key={l} style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2, transform: cur ? [{ scale: pulse }] : [] }}>
              {done || cur ? <Squish label={`Lesson stop ${i + 1}`} onPress={() => router.push(`/lesson/${l}`)}>{node}</Squish> : node}
            </Animated.View>
          );
        })}
        {(() => {
          const pt = pos(n - 1);
          const d = 150 * s;
          return <View style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2 }}>{next ? <AvatarBadge level={next.level} size={d} silhouette /> : <Text style={{ fontSize: d * 0.6 }}>🏆</Text>}</View>;
        })()}
      </View>
      {/* activity cards */}
      <View style={[styles.row, { position: "absolute", left: 480 * s, right: 40 * s, bottom: 28 * s, gap: 18 * s }]}>
        {ACTIVITIES.map((a) => (
          <Squish key={a.key} label={a.label} onPress={() => router.push(`/lesson/${lessonN}`)} style={[styles.card, { flex: 1, borderRadius: 28 * s, padding: 14 * s, minWidth: 150 * s }]}>
            <View style={[styles.circle, { height: 110 * s, borderRadius: 22 * s, backgroundColor: role[a.r].fill }]}>
              <MaterialCommunityIcons name={a.icon} size={60 * s} color={role[a.r].stroke} />
              {stars.includes(a.star) && <View style={{ position: "absolute", top: 6 * s, right: 6 * s }}><MaterialCommunityIcons name="check-circle" size={36 * s} color={role.success.stroke} /></View>}
            </View>
            <View style={[styles.row, { gap: 8 * s, marginTop: 10 * s }]}>
              <View style={{ width: 14 * s, height: 14 * s, borderRadius: 7 * s, backgroundColor: role[a.r].stroke }} />
              <Text style={{ fontFamily: font.uiBold, fontSize: 21 * s, color: ink.base }}>{a.label}</Text>
            </View>
          </Squish>
        ))}
      </View>
      <Pip line={line} mood="waving" />
      <GrownUpGate visible={gate} onCancel={() => setGate(false)} onPass={() => { setGate(false); router.push("/grownups"); }} />
    </Screen>
  );
}
