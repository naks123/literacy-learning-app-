import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { GrownUpGate } from "../src/components/Gate";
import { PurdueLogo } from "../src/components/PurdueLogo";
import { AvatarBadge, BigButton, PipFigure, Screen, Squish, TopBar, styles, tierShortName, useScale } from "../src/components/kit";
import { say } from "../src/lib/audio/audio";
import { tierForLesson } from "../src/lib/progression/xp";
import { useProfiles } from "../src/store/profiles";
import { font, ink } from "../src/theme/tokens";

const APP_NAME: string = String(process.env.EXPO_PUBLIC_APP_NAME || "Lit Labs");
const RAINBOW = ["#FF5CAA", "#FF9F1C", "#FFC300", "#3DD66B", "#3DB8FF", "#9B5DE5", "#FF6B6B", "#00D1C1"];

export default function Welcome() {
  const s = useScale();
  const profiles = useProfiles((st) => st.profiles);
  const setActive = useProfiles((st) => st.setActive);
  const [gate, setGate] = useState<null | "add" | "grownups">(null);
  const greeting = profiles.length
    ? "Hi! I'm Pip, the zookeeper. Tap your picture to play!"
    : "Hi! I'm Pip, the zookeeper. Let's find a grown-up to help set up your reader!";
  useEffect(() => { say(greeting); }, [greeting]);

  return (
    <Screen glow>
      <TopBar onSpeak={() => say(greeting)} left={<Text accessibilityRole="header" style={{ flexDirection: "row" }}>
        {APP_NAME.split("").map((c, i) => (
          <Text key={i} style={{ fontFamily: font.uiBold, fontSize: 64 * s, color: c === " " ? ink.base : RAINBOW[i % RAINBOW.length] }}>{c}</Text>
        ))}
      </Text>} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32 * s, gap: 28 * s }}>
        <View style={[styles.row, { gap: 20 * s }]}>
          <PipFigure mood="waving" d={200 * s} />
          <Text style={{ fontFamily: font.uiBold, fontSize: 40 * s, color: ink.base, maxWidth: 520 * s }}>{profiles.length ? "Who's reading today?" : "Welcome to the reading zoo!"}</Text>
        </View>
        <View style={[styles.row, { flexWrap: "wrap", justifyContent: "center", gap: 24 * s }]}>
          {profiles.map((p) => {
            const t = tierForLesson(p.currentLesson);
            return (
              <Squish key={p.id} label={`Play as ${p.nickname}`} onPress={() => { setActive(p.id); router.push(p.placementLesson === null && p.completed.length === 0 ? "/placement" : "/home"); }}
                style={[styles.card, { width: 220 * s, padding: 20 * s, borderRadius: 32 * s, alignItems: "center", gap: 10 * s }]}>
                <AvatarBadge level={t.level} size={130 * s} />
                <Text style={{ fontFamily: font.uiBold, fontSize: 22 * s, color: ink.base, textAlign: "center" }}>{p.nickname}</Text>
                <Text style={{ fontFamily: font.ui, fontSize: 16 * s, color: ink.soft }}>{tierShortName(t.level)}</Text>
              </Squish>
            );
          })}
        </View>
        <View style={[styles.row, { gap: 16 * s, flexWrap: "wrap", justifyContent: "center" }]}>
          <BigButton label="Add a reader" icon="account-plus" r="success" onPress={() => setGate("add")} />
          <BigButton label="Grown-ups" icon="account-supervisor" quiet onPress={() => setGate("grownups")} />
        </View>
      </ScrollView>
      <View style={[styles.row, { justifyContent: "center", gap: 10, paddingBottom: 14, paddingHorizontal: 16, flexWrap: "wrap", opacity: 0.85 }]}>
        <PurdueLogo height={22} />
        <Text style={{ color: ink.soft, fontSize: 13, textAlign: "center", flexShrink: 1 }}>Made with the Boys & Girls Club of the Northern Indiana Corridor</Text>
      </View>
      <GrownUpGate visible={gate !== null} onCancel={() => setGate(null)} onPass={() => { const g = gate; setGate(null); router.push(g === "add" ? "/add-reader" : "/grownups"); }} />
    </Screen>
  );
}
