import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { AvatarBadge, IconSquare, Pip, Screen, Squish, TopBar, styles, tierShortName, useScale } from "../src/components/kit";
import { say, sfx } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useActive } from "../src/store/profiles";
import { font, gold, ink, role, surface } from "../src/theme/tokens";
import { pipLine } from "../src/lib/copy/pip";


export default function Zoo() {
  const p = useActive();
  const s = useScale();
  const [LINE] = useState(() => pipLine("zooHello"));
  useEffect(() => { say(LINE); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <Redirect href="/" />;
  const current = tierForLesson(p.currentLesson).level;

  return (
    <Screen>
      <TopBar onSpeak={() => say(LINE)} left={<View style={[styles.row, { gap: 16 * s }]}>
        <IconSquare icon="home-outline" label="Home" onPress={() => router.back()} />
        <MaterialCommunityIcons name="binoculars" size={50 * s} color={role.success.stroke} />
        <Text style={{ fontFamily: font.uiBold, fontSize: 56 * s, color: ink.base }}>My Zoo</Text>
      </View>} />
      <ScrollView contentContainerStyle={[styles.row, { flexWrap: "wrap", gap: 22 * s, paddingLeft: 480 * s, paddingRight: 40 * s, paddingVertical: 24 * s }]}>
        {TIERS.map((t) => {
          const unlocked = t.level <= current;
          const isCurrent = t.level === current;
          return (
            <Squish key={t.level} label={unlocked ? t.name : "Not met yet"} disabled={!unlocked}
              onPress={() => { sfx("correct"); say(`${t.name} helped you with ${t.literacyStage.toLowerCase()}. They are the ${t.badgeName}!`); }}
              style={[styles.card, { width: 250 * s, alignItems: "center", padding: 18 * s, borderRadius: 32 * s, gap: 10 * s,
                borderStyle: unlocked ? "solid" : "dashed", borderWidth: isCurrent ? 4 : 2, borderColor: isCurrent ? gold.fill : surface.line, backgroundColor: unlocked ? surface.card : "#FFFFFFAA" }]}>
              <AvatarBadge level={t.level} size={170 * s} silhouette={!unlocked} bob={isCurrent} />
              <Text style={{ fontFamily: font.uiBold, fontSize: 26 * s, color: unlocked ? ink.base : "transparent", textAlign: "center" }}>{tierShortName(t.level)}</Text>
              {isCurrent && <View style={{ position: "absolute", right: 14 * s, top: 14 * s }}><MaterialCommunityIcons name="heart-circle" size={40 * s} color={gold.stroke} /></View>}
            </Squish>
          );
        })}
      </ScrollView>
      <Pip line={LINE} mood="waving" />
    </Screen>
  );
}
