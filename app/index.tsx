import { router } from "expo-router";
import { useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, View } from "react-native";
import { GrownUpGate } from "../src/components/Gate";
import { AvatarBadge, BigButton, PipFigure, PurdueStamp, Screen, Squish, TapHint, TopBar, styles, tierShortName, useScale } from "../src/components/kit";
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
    ? "Hi! I'm Pip! Tap your animal to play!"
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
          {profiles.map((p, i) => {
            const t = tierForLesson(p.currentLesson);
            return (
              <View key={p.id}>
              <Squish label={`Play as ${p.nickname}`} onPress={() => { setActive(p.id); router.push(p.placementLesson === null && p.completed.length === 0 ? "/placement" : "/home"); }}
                style={[styles.card, { width: 220 * s, padding: 20 * s, borderRadius: 32 * s, alignItems: "center", gap: 10 * s }]}>
                <AvatarBadge level={t.level} size={130 * s} />
                <Text style={{ fontFamily: font.uiBold, fontSize: 22 * s, color: ink.base, textAlign: "center" }}>{p.nickname}</Text>
                <Text style={{ fontFamily: font.ui, fontSize: 16 * s, color: ink.soft }}>{tierShortName(t.level)}</Text>
              </Squish>
              {i === 0 && <TapHint delay={4000} size={70 * s} at={{ right: -20 * s, bottom: -30 * s }} />}
              </View>
            );
          })}
        </View>
        <View style={[styles.row, { gap: 16 * s, flexWrap: "wrap", justifyContent: "center" }]}>
          {profiles.length === 0 && <BigButton label="Add a reader" icon="account-plus" r="success" onPress={() => setGate("add")} />}
          {profiles.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Add a reader" onPress={() => setGate("add")} style={[styles.row, { gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: "#ffffffaa" }]}>
              <MaterialCommunityIcons name="account-plus-outline" size={18} color={ink.soft} />
              <Text style={{ color: ink.soft, fontSize: 14 }}>Add a reader</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Grown-ups" onPress={() => setGate("grownups")} style={[styles.row, { gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: "#ffffffaa" }]}>
            <MaterialCommunityIcons name="lock-outline" size={18} color={ink.soft} />
            <Text style={{ color: ink.soft, fontSize: 14 }}>Grown-ups</Text>
          </Pressable>
        </View>
      </ScrollView>
      <View style={[styles.row, { justifyContent: "center", gap: 12, paddingBottom: 14, flexWrap: "wrap" }]}>
        <PurdueStamp />
        <Text style={{ color: ink.soft, fontSize: 13 }}>Made with the Boys & Girls Club of the Northern Indiana Corridor</Text>
      </View>
      <GrownUpGate visible={gate !== null} onCancel={() => setGate(null)} onPass={() => { const g = gate; setGate(null); router.push(g === "add" ? "/add-reader" : "/grownups"); }} />
    </Screen>
  );
}
