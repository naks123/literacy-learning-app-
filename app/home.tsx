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
import { candy, font, ink, role, shade, type Role } from "../src/theme/tokens";
import { pipLine } from "../src/lib/copy/pip";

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
  const [hello] = useState(() => pipLine("homeGreeting"));
  const line = next
    ? `${hello} ${stopsLeft} more to meet ${tierShortName(next.level)}!`
    : `${hello} You are a super reader!`;

  useEffect(() => { if (p) say(line); }, [line, p]);
  useEffect(() => {
    if (calm) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.12, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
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
  const mapH = 400 * s;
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
      {/* left column: my zoo friend */}
      <View style={{ position: "absolute", left: 40 * s, top: 24 * s, width: 340 * s, gap: 14 * s, alignItems: "flex-start" }}>
        <View style={[styles.row, { gap: 14 * s }]}>
          <AvatarBadge level={tier.level} size={130 * s} bob />
          <View style={{ gap: 6 * s, flex: 1 }}>
            <Text style={{ fontFamily: font.uiBold, fontSize: 34 * s, color: ink.base }}>{tierShortName(tier.level)}</Text>
          </View>
        </View>
        <PawRow filled={weekDays} />
        <View style={[styles.row, { gap: 10 * s }]}>
          {([["My Zoo", "binoculars", "success", "/zoo"], ["My Sounds", "trophy", "focus", "/sounds"]] as const).map(([label, icon, r, href]) => (
            <Squish key={label} label={label} onPress={() => router.push(href)} style={[styles.row, { gap: 6 * s, paddingHorizontal: 14 * s, paddingVertical: 10 * s, borderRadius: 999,
              backgroundColor: candy[r], borderWidth: 3, borderColor: shade(candy[r], -0.22), borderBottomWidth: 7 * s }]}>
              <MaterialCommunityIcons name={icon} size={30 * s} color={r === "focus" ? ink.base : "#fff"} />
              <Text style={{ fontFamily: font.uiBold, fontSize: 21 * s, color: r === "focus" ? ink.base : "#fff" }}>{label}</Text>
            </Squish>
          ))}
        </View>
      </View>
      {/* path map: a winding road over the hills */}
      <View style={{ position: "absolute", left: 420 * s, right: 40 * s, top: 150 * s, height: mapH }}>
        <Svg width={mapW} height={mapH} style={{ position: "absolute" }}>
          <Path d={pathD} stroke="#C98B4B" strokeWidth={46 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={pathD} stroke="#F2C48D" strokeWidth={36 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={pathD} stroke="#fff" strokeOpacity={0.8} strokeWidth={5 * s} strokeDasharray={`${14 * s} ${18 * s}`} strokeLinecap="round" fill="none" />
        </Svg>
        {stops.map((l, i) => {
          const pt = pos(i);
          const done = p.completed.includes(l);
          const cur = l === lessonN;
          const d = (cur ? 124 : 82) * s;
          const fill = done ? candy.success : cur ? tier.themeColor : "#FFFFFF";
          const node = (
            <View style={[styles.circle, { width: d, height: d, backgroundColor: fill, borderWidth: 4 * s, borderBottomWidth: 9 * s, borderColor: done || cur ? shade(fill, -0.25) : "#E2D4B8" }]}>
              {done ? <MaterialCommunityIcons name="star" size={d * 0.55} color="#FFE066" />
                : cur ? <MaterialCommunityIcons name="paw" size={d * 0.55} color="#fff" />
                : <Text style={{ fontFamily: font.uiBold, fontSize: d * 0.36, color: "#C9B795" }}>{i + 1}</Text>}
            </View>
          );
          return (
            <Animated.View key={l} style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2, transform: cur ? [{ scale: pulse }] : [] }}>
              {cur && <View style={[styles.circle, { position: "absolute", top: -50 * s, left: d / 2 - 52 * s, width: 104 * s, height: 44 * s, backgroundColor: candy.sound, borderBottomWidth: 5 * s, borderColor: shade(candy.sound, -0.25) }]}>
                <Text style={{ fontFamily: font.uiBold, fontSize: 24 * s, color: "#fff" }}>Play!</Text>
              </View>}
              {done || cur ? <Squish label={cur ? "Play" : `Lesson stop ${i + 1}`} onPress={() => router.push(`/lesson/${l}`)}>{node}</Squish> : node}
            </Animated.View>
          );
        })}
        {(() => {
          const pt = pos(n - 1);
          const d = 150 * s;
          return <View style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2 }}>{next ? <AvatarBadge level={next.level} size={d} silhouette /> : <Text style={{ fontSize: d * 0.6 }}>🏆</Text>}</View>;
        })()}
      </View>
      {/* activity tiles */}
      <View style={[styles.row, { position: "absolute", left: 480 * s, right: 40 * s, bottom: 28 * s, gap: 18 * s }]}>
        {ACTIVITIES.map((a) => {
          const c = candy[a.r];
          const fg = a.r === "focus" ? ink.base : "#fff";
          return (
            <Squish key={a.key} label={a.label} onPress={() => router.push(`/lesson/${lessonN}`)}
              style={{ flex: 1, minWidth: 150 * s, borderRadius: 30 * s, padding: 14 * s, alignItems: "center", gap: 6 * s, backgroundColor: c, borderWidth: 3, borderColor: shade(c, -0.22), borderBottomWidth: 9 * s }}>
              <View style={[styles.circle, { width: 96 * s, height: 96 * s, backgroundColor: "#ffffff33" }]}>
                <MaterialCommunityIcons name={a.icon} size={60 * s} color={fg} />
              </View>
              <Text style={{ fontFamily: font.uiBold, fontSize: 22 * s, color: fg }}>{a.label}</Text>
              {stars.includes(a.star) && <View style={{ position: "absolute", top: 8 * s, right: 8 * s }}><MaterialCommunityIcons name="star-circle" size={38 * s} color="#FFE066" /></View>}
            </Squish>
          );
        })}
      </View>
      <Pip line={line} mood="waving" />
      <GrownUpGate visible={gate} onCancel={() => setGate(false)} onPass={() => { setGate(false); router.push("/grownups"); }} />
    </Screen>
  );
}
