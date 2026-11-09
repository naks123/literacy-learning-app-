import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Ellipse, Path } from "react-native-svg";
import { GrownUpGate } from "../src/components/Gate";
import { AvatarBadge, BigButton, PipFigure, PurdueStamp, Screen, Squish, TapHint, TopBar, inked, styles, useScale } from "../src/components/kit";
import { APP_NAME } from "../src/config/app";
import { say } from "../src/lib/audio/audio";
import { tierForLesson } from "../src/lib/progression/xp";
import { useProfiles } from "../src/store/profiles";
import { font, handCorners, paper } from "../src/theme/tokens";

/** Hand-lettered wordmark: each letter sits at its own small angle, with a drawn nest at the end. */
function Wordmark({ s }: { s: number }) {
  const tilt = [-4, 3, -2, 4, -3, 2, -4, 3, -2];
  return (
    <View accessibilityRole="header" accessibilityLabel={APP_NAME} style={[styles.row, { alignItems: "flex-end" }]}>
      {APP_NAME.split("").map((c, i) => (
        <Text key={i} style={{ fontFamily: font.uiBold, fontSize: 58 * s, color: i < 4 ? paper.ink : paper.tomato, transform: [{ rotate: `${tilt[i % tilt.length]}deg` }, { translateY: (i % 2) * -3 * s }] }}>{c}</Text>
      ))}
      <Svg width={62 * s} height={44 * s} viewBox="0 0 62 44" style={{ marginLeft: 6 * s, marginBottom: 8 * s }}>
        <Ellipse cx={22} cy={16} rx={9} ry={11} fill={paper.sky} stroke={paper.ink} strokeWidth={3} />
        <Ellipse cx={38} cy={14} rx={9} ry={11} fill={paper.mustard} stroke={paper.ink} strokeWidth={3} />
        <Path d="M3 18 Q31 12 59 18 Q56 42 31 42 Q6 42 3 18 Z" fill="#B98A57" stroke={paper.ink} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M9 26 Q31 34 53 26 M14 33 Q31 40 48 33" stroke="#8A6034" strokeWidth={2.5} fill="none" />
      </Svg>
    </View>
  );
}

export default function Welcome() {
  const s = useScale();
  const profiles = useProfiles((st) => st.profiles);
  const setActive = useProfiles((st) => st.setActive);
  const [gate, setGate] = useState<null | "add" | "grownups">(null);
  const greeting = profiles.length
    ? "Hi! I'm Pip! Find your animal and tap it!"
    : "Hi! I'm Pip! Ask a grown-up to set up your reading nest.";
  useEffect(() => { say(greeting); }, [greeting]);

  return (
    <Screen>
      <TopBar onSpeak={() => say(greeting)} left={<Wordmark s={s} />} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32 * s, gap: 30 * s }}>
        <View style={[styles.row, { gap: 18 * s }]}>
          <PipFigure mood="waving" d={170 * s} />
          <View style={[inked(paper.card, 5), handCorners(24 * s), { paddingHorizontal: 26 * s, paddingVertical: 16 * s, maxWidth: 520 * s }]}>
            <Text style={{ fontFamily: font.uiBold, fontSize: 38 * s, color: paper.ink }}>{profiles.length ? "Who's reading today?" : "Hello, reader!"}</Text>
          </View>
        </View>
        <View style={[styles.row, { flexWrap: "wrap", justifyContent: "center", gap: 26 * s, maxWidth: 1100 * s }]}>
          {profiles.map((p, i) => {
            const t = tierForLesson(p.currentLesson);
            return (
              <View key={p.id}>
                <Squish label={`Play as ${p.nickname}`} onPress={() => { setActive(p.id); router.push(p.placementLesson === null && p.completed.length === 0 ? "/placement" : "/home"); }}
                  style={[inked(paper.card, 6 * s), handCorners(26 * s), { width: 200 * s, paddingVertical: 18 * s, alignItems: "center", gap: 10 * s, transform: [{ rotate: `${i % 2 ? 1.5 : -1.5}deg` }] }]}>
                  <AvatarBadge level={t.level} size={120 * s} />
                  <View style={{ backgroundColor: paper.mustard, borderWidth: 2.5, borderColor: paper.ink, borderRadius: 10 * s, paddingHorizontal: 14 * s, paddingVertical: 2 * s }}>
                    <Text style={{ fontFamily: font.uiBold, fontSize: 26 * s, color: paper.ink, letterSpacing: 1 }}>{p.code}</Text>
                  </View>
                </Squish>
                {i === 0 && <TapHint delay={4500} size={64 * s} at={{ right: -18 * s, bottom: -26 * s }} />}
              </View>
            );
          })}
        </View>
        <View style={[styles.row, { gap: 14 * s, flexWrap: "wrap", justifyContent: "center" }]}>
          {profiles.length === 0 && <BigButton label="Set up a reader" icon="account-plus" r="success" onPress={() => setGate("add")} />}
          {profiles.length > 0 && <QuietLink icon="account-plus-outline" label="Add a reader" onPress={() => setGate("add")} />}
          <QuietLink icon="lock-outline" label="Grown-ups" onPress={() => setGate("grownups")} />
        </View>
      </ScrollView>
      <View style={[styles.row, { justifyContent: "center", gap: 12, paddingBottom: 14, flexWrap: "wrap" }]}>
        <PurdueStamp />
        <Text style={{ color: paper.inkSoft, fontSize: 13 }}>Made with the Boys & Girls Club of the Northern Indiana Corridor</Text>
      </View>
      <GrownUpGate visible={gate !== null} onCancel={() => setGate(null)} onPass={() => { const g = gate; setGate(null); router.push(g === "add" ? "/add-reader" : "/grownups"); }} />
    </Screen>
  );
}

/** Small, low-key link for grown-up actions so kids aim for their animal instead. */
function QuietLink({ icon, label, onPress }: { icon: "lock-outline" | "account-plus-outline"; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[styles.row, { gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 2, borderColor: paper.line }]}>
      <MaterialCommunityIcons name={icon} size={18} color={paper.inkSoft} />
      <Text style={{ color: paper.inkSoft, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}
