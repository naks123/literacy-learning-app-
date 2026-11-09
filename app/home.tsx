import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";
import { GrownUpGate } from "../src/components/Gate";
import { AvatarBadge, PawRow, Pip, RoundButton, Squish, TopBar, Screen, styles, tierShortName, useScale } from "../src/components/kit";
import { say, stopAll } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useActive } from "../src/store/profiles";
import { useSettings } from "../src/store/settings";
import { candy, shade } from "../src/theme/tokens";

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
    ? `Hi, friend! Tap the big green button to play! ${stopsLeft} more to meet a new friend!`
    : "Hi, friend! Tap the big green button to play! You are a super reader!";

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

  const weekDays = p.daysPlayed.filter((d) => Date.now() - new Date(d).getTime() < 7 * 864e5).length;

  // Path: a window of up to 6 stops ending at the next friend.
  const first = Math.max(tier.startingLesson, Math.min(lessonN - 2, tier.endingLesson - 5));
  const stops = Array.from({ length: Math.min(6, tier.endingLesson - first + 1) }, (_, i) => first + i);
  const mapW = Math.max(520, width - 80 * s);
  const mapH = 330 * s;
  const n = stops.length + 1;
  const pos = (i: number) => ({ x: (mapW * (i + 0.6)) / (n + 0.2), y: mapH * (0.5 + 0.22 * Math.sin(i * 1.3 + 0.6)) });
  const pathD = Array.from({ length: n }, (_, i) => pos(i)).map((pt, i) => `${i ? "L" : "M"}${pt.x},${pt.y}`).join(" ");

  return (
    <Screen>
      <TopBar
        left={<View style={[styles.row, { gap: 16 * s }]}>
          <Squish label={tierShortName(tier.level)} onPress={() => say(`I'm ${tierShortName(tier.level)}! ${next ? `${stopsLeft} more to meet a new friend!` : "We did it!"}`)}>
            <AvatarBadge level={tier.level} size={110 * s} bob />
          </Squish>
          <PawRow filled={weekDays} />
        </View>}
        onSpeak={() => say(line)}
      />
      {/* the road: each stop is a lesson; the bouncing paw is today */}
      <View style={{ position: "absolute", left: 40 * s, right: 40 * s, top: 150 * s, height: mapH }}>
        <Svg width={mapW} height={mapH} style={{ position: "absolute" }}>
          <Path d={pathD} stroke="#C98B4B" strokeWidth={46 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={pathD} stroke="#F2C48D" strokeWidth={36 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={pathD} stroke="#fff" strokeOpacity={0.8} strokeWidth={5 * s} strokeDasharray={`${14 * s} ${18 * s}`} strokeLinecap="round" fill="none" />
        </Svg>
        {stops.map((l, i) => {
          const pt = pos(i);
          const done = p.completed.includes(l);
          const cur = l === lessonN;
          const d = (cur ? 120 : 80) * s;
          const fill = done ? candy.success : cur ? candy.action : "#FFFFFF";
          const node = (
            <View style={[styles.circle, { width: d, height: d, backgroundColor: fill, borderWidth: 4 * s, borderBottomWidth: 9 * s, borderColor: done || cur ? shade(fill, -0.25) : "#E2D4B8" }]}>
              {done ? <MaterialCommunityIcons name="star" size={d * 0.6} color="#FFE066" />
                : cur ? <MaterialCommunityIcons name="paw" size={d * 0.55} color="#fff" />
                : <MaterialCommunityIcons name="lock" size={d * 0.4} color="#D9C9A8" />}
            </View>
          );
          return (
            <Animated.View key={l} style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2, transform: cur ? [{ scale: pulse }] : [] }}>
              {done || cur
                ? <Squish label={cur ? "Play" : "Play again"} onPress={() => { stopAll(); router.push(`/lesson/${l}`); }}>{node}</Squish>
                : <Squish label="Not yet" onPress={() => say("Not yet! Keep playing to get here.")}>{node}</Squish>}
            </Animated.View>
          );
        })}
        {(() => {
          const pt = pos(n - 1);
          const d = 140 * s;
          return (
            <View style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2 }}>
              {next
                ? <Squish label="A new friend" onPress={() => say(`A new friend is waiting here! ${stopsLeft} more to go!`)}><AvatarBadge level={next.level} size={d} silhouette /></Squish>
                : <Text style={{ fontSize: d * 0.6 }}>🏆</Text>}
            </View>
          );
        })()}
      </View>
      {/* one big obvious Play, plus two picture buttons */}
      <View style={[styles.row, { position: "absolute", right: 60 * s, bottom: 30 * s, gap: 34 * s, alignItems: "flex-end" }]}>
        <RoundButton icon="binoculars" label="My Zoo" r="focus" d={110} onPress={() => router.push("/zoo")} />
        <RoundButton icon="trophy" label="My Sounds" r="sound" d={110} onPress={() => router.push("/sounds")} />
        <RoundButton icon="play" label="Play!" r="success" d={190} hint={3500} onPress={() => router.push(`/lesson/${lessonN}`)} />
      </View>
      {/* grown-ups: small and quiet so kids don't go there */}
      <Pressable accessibilityRole="button" accessibilityLabel="Grown-ups" onPress={() => setGate(true)}
        style={[styles.circle, { position: "absolute", left: 470 * s, bottom: 18 * s, width: 44, height: 44, backgroundColor: "#ffffff99" }]}>
        <MaterialCommunityIcons name="lock-outline" size={22} color="#8A8A9A" />
      </Pressable>
      <Pip line={line} mood="waving" />
      <GrownUpGate visible={gate} onCancel={() => setGate(false)} onPass={() => { setGate(false); router.push("/grownups"); }} />
    </Screen>
  );
}
