import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { AvatarBadge, IconSquare, Pip, Screen, Squish, TopBar, inked, styles, tierShortName, useScale } from "../src/components/kit";
import { LINES } from "../src/content/lines";
import { say, sfx } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useActive } from "../src/store/profiles";
import { font, handCorners, paper } from "../src/theme/tokens";

const LINE = LINES.zooHello;

export default function Zoo() {
  const p = useActive();
  const s = useScale();
  useEffect(() => { say(LINE); }, []);
  if (!p) return <Redirect href="/" />;
  const current = tierForLesson(p.currentLesson).level;

  return (
    <Screen>
      <TopBar onSpeak={() => say(LINE)} left={<View style={[styles.row, { gap: 16 * s }]}>
        <IconSquare icon="home-outline" label="Home" onPress={() => router.back()} />
        <View style={[inked(paper.leaf, 4), handCorners(18 * s), { paddingHorizontal: 18 * s, paddingVertical: 6 * s, transform: [{ rotate: "2deg" }] }]}>
          <Text style={{ fontFamily: font.uiBold, fontSize: 40 * s, color: paper.ink }}>My Zoo</Text>
        </View>
      </View>} />
      <ScrollView contentContainerStyle={[styles.row, { flexWrap: "wrap", gap: 24 * s, paddingLeft: 470 * s, paddingRight: 40 * s, paddingVertical: 24 * s }]}>
        {TIERS.map((t, i) => {
          const unlocked = t.level <= current;
          const isCurrent = t.level === current;
          return (
            <Squish key={t.level} label={unlocked ? t.name : "Not met yet"}
              onPress={() => { if (unlocked) { sfx("correct"); say(`Hi! I'm ${tierShortName(t.level)}!`); } else say(LINES.notYet); }}
              style={[unlocked ? inked(isCurrent ? paper.cream : paper.card, isCurrent ? 7 : 5) : { borderWidth: 3, borderStyle: "dashed", borderColor: paper.inkFaint },
                handCorners(26 * s), { width: 230 * s, alignItems: "center", padding: 16 * s, gap: 10 * s, transform: [{ rotate: `${((i * 29) % 7) - 3}deg` }] }]}>
              <AvatarBadge level={t.level} size={150 * s} silhouette={!unlocked} bob={isCurrent} />
              <Text style={{ fontFamily: font.uiBold, fontSize: 24 * s, color: unlocked ? paper.ink : "transparent", textAlign: "center" }}>{tierShortName(t.level)}</Text>
              {isCurrent && <View style={[styles.circle, inked(paper.tomato, 3), { position: "absolute", right: -12 * s, top: -12 * s, width: 46 * s, height: 46 * s }]}>
                <MaterialCommunityIcons name="heart" size={26 * s} color={paper.ink} />
              </View>}
            </Squish>
          );
        })}
      </ScrollView>
      <Pip line={LINE} mood="waving" />
    </Screen>
  );
}
