import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { GrownUpGate } from "../src/components/Gate";
import { AvatarBadge, PawRow, Pip, RoundButton, Squish, TopBar, Screen, inked, styles, tierShortName, useScale } from "../src/components/kit";
import { say, stopAll } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { LINES } from "../src/content/lines";
import { daysFor, schoolDaysThisWeek, useEvents } from "../src/store/events";
import { useActive } from "../src/store/profiles";
import { useSettings } from "../src/store/settings";
import { paper } from "../src/theme/tokens";

export default function Home() {
  const p = useActive();
  const sessions = useEvents((e) => e.sessions);
  const s = useScale();
  const { width } = useWindowDimensions();
  const calm = useSettings((st) => st.calmMode);
  const [gate, setGate] = useState(false);
  const pulse = useState(() => new Animated.Value(1))[0];

  const lessonN = p?.currentLesson ?? 1;
  const tier = tierForLesson(lessonN);
  const next = TIERS[tier.level] ?? null;
  const stopsLeft = tier.endingLesson - lessonN + 1;
  const line = next ? `${LINES.homeHello} ${LINES.moreToFriend}` : `${LINES.homeHello} ${LINES.superReader}`;
  const speech = next ? [LINES.homeHello, LINES.moreToFriend] : [LINES.homeHello, LINES.superReader];

  useEffect(() => { if (p) say(...speech); }, [line, p]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const weekDays = schoolDaysThisWeek(daysFor(p, { sessions }));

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
        onSpeak={() => say(...speech)}
      />
      {/* the road: each stop is a lesson; the bouncing paw is today */}
      <View style={{ position: "absolute", left: 40 * s, right: 40 * s, top: 150 * s, height: mapH }}>
        <Svg width={mapW} height={mapH} style={{ position: "absolute" }}>
          {/* a drawn branch: ink outline under bark, then leaves between stops */}
          <Path d={pathD} stroke={paper.ink} strokeWidth={34 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={pathD} stroke="#B98A57" strokeWidth={26 * s} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={pathD} stroke="#8A6034" strokeWidth={3 * s} strokeDasharray={`${22 * s} ${30 * s}`} strokeLinecap="round" fill="none" transform={`translate(0 ${-5 * s})`} />
          {Array.from({ length: n - 1 }, (_, i) => {
            const a1 = pos(i); const a2 = pos(i + 1);
            const mx = (a1.x + a2.x) / 2; const my = (a1.y + a2.y) / 2;
            const up = i % 2 === 0;
            return (
              <G key={i} transform={`translate(${mx} ${my + (up ? -18 : 18) * s}) rotate(${up ? -35 : 145}) scale(${s})`}>
                <Path d="M0 0 Q14 -16 34 0 Q14 16 0 0 Z" fill={i % 3 === 0 ? paper.leaf : paper.teal} stroke={paper.ink} strokeWidth={3} strokeLinejoin="round" />
                <Path d="M2 0 L28 0" stroke={paper.ink} strokeWidth={2} />
              </G>
            );
          })}
        </Svg>
        {stops.map((l, i) => {
          const pt = pos(i);
          const done = p.completed.includes(l);
          const cur = l === lessonN;
          const d = (cur ? 124 : 78) * s;
          const node = done ? (
            <View style={[styles.circle, inked(paper.leaf, 5 * s), { width: d, height: d }]}>
              <MaterialCommunityIcons name="star" size={d * 0.62} color={paper.ink} />
            </View>
          ) : cur ? (
            <View style={[styles.circle, inked(paper.mustard, 6 * s), { width: d, height: d }]}>
              <Svg width={d * 0.62} height={d * 0.74} viewBox="0 0 50 60">
                <Path d="M25 3 Q46 6 46 36 Q46 57 25 57 Q4 57 4 36 Q4 6 25 3 Z" fill={paper.cream} stroke={paper.ink} strokeWidth={3.5} />
                <Circle cx={18} cy={26} r={4} fill={paper.sky} /><Circle cx={32} cy={40} r={5} fill={paper.blush} /><Circle cx={30} cy={18} r={3} fill={paper.leaf} />
              </Svg>
            </View>
          ) : (
            <View style={[styles.circle, { width: d, height: d, backgroundColor: paper.card, borderWidth: 3, borderStyle: "dashed", borderColor: paper.inkFaint }]}>
              <MaterialCommunityIcons name="lock" size={d * 0.38} color={paper.inkFaint} />
            </View>
          );
          return (
            <Animated.View key={l} style={{ position: "absolute", left: pt.x - d / 2, top: pt.y - d / 2,
              transform: cur ? [{ rotate: pulse.interpolate({ inputRange: [1, 1.12], outputRange: ["-8deg", "8deg"] }) }] : [] }}>
              {done || cur
                ? <Squish label={cur ? "Play" : "Play again"} onPress={() => { stopAll(); router.push(`/lesson/${l}`); }}>{node}</Squish>
                : <Squish label="Not yet" onPress={() => say(LINES.notYet)}>{node}</Squish>}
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
        <RoundButton icon="sticker-emoji" label="Stickers" r="sound" d={110} onPress={() => router.push("/sounds")} />
        <RoundButton icon="play" label="Play!" r="success" d={190} hint={3500} onPress={() => router.push(`/lesson/${lessonN}`)} />
      </View>
      {/* grown-ups: small and quiet so kids don't go there */}
      <Pressable accessibilityRole="button" accessibilityLabel="Grown-ups" onPress={() => setGate(true)}
        style={[styles.circle, { position: "absolute", left: 470 * s, bottom: 18 * s, width: 44, height: 44, borderWidth: 2, borderColor: paper.line }]}>
        <MaterialCommunityIcons name="lock-outline" size={22} color={paper.inkFaint} />
      </Pressable>
      <Pip line={line} mood="waving" speak={() => say(...speech)} />
      <GrownUpGate visible={gate} onCancel={() => setGate(false)} onPass={() => { setGate(false); router.push("/grownups"); }} />
    </Screen>
  );
}
