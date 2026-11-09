import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AvatarBadge, BigButton, Pip, Screen, Squish, TopBar, styles, tierShortName, useScale } from "../src/components/kit";
import { phonemeText, say, sfx } from "../src/lib/audio/audio";
import { picture } from "../src/lib/curriculum/data";
import { STATIONS, placementFrom } from "../src/lib/progression/placement";
import { tierForLesson, xpAtLessonStart } from "../src/lib/progression/xp";
import { logLevelChange } from "../src/store/events";
import { useActive, useProfiles } from "../src/store/profiles";
import { font, ink, role, surface } from "../src/theme/tokens";

export default function Placement() {
  const p = useActive();
  const s = useScale();
  const [warm, setWarm] = useState(true);
  const [station, setStation] = useState(0);
  const [item, setItem] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [placed, setPlaced] = useState<number | null>(null);
  const cur = STATIONS[station]?.items[item];
  const prompt = cur ? (cur.kind === "sound" ? `Tap the letter that says ${phonemeText(cur.phoneme)}.` : `Tap ${cur.answer}.`) : "";
  const line = warm ? "Let's go on a reading adventure! First, tap the big star." : placed !== null ? "Great job! I found the perfect spot for you!" : prompt;

  useEffect(() => { say(line); }, [line]);
  if (!p) return <Redirect href="/" />;

  const answer = (o: string) => {
    if (!cur) return;
    sfx("tap");
    const c = correct + (o === cur.answer ? 1 : 0);
    if (item < 2) { setCorrect(c); setItem(item + 1); return; }
    const nr = [...results, c >= 2];
    const lessonAt = placementFrom(nr);
    if (lessonAt !== null) {
      setPlaced(lessonAt);
      sfx("levelUp");
      logLevelChange(p.id, p.currentLesson, lessonAt, "diagnostic", "Reading check");
      useProfiles.getState().update(p.id, () => ({
        placementLesson: lessonAt, currentLesson: lessonAt, xp: xpAtLessonStart(lessonAt),
        completed: Array.from({ length: lessonAt - 1 }, (_, i) => i + 1),
      }));
    } else { setResults(nr); setStation(station + 1); setItem(0); setCorrect(0); }
  };

  return (
    <Screen>
      <TopBar onSpeak={() => say(line)} left={<View style={[styles.row, { gap: 6 * s }]}>
        {STATIONS.map((_, k) => <MaterialCommunityIcons key={k} name={k < station || placed !== null ? "paw" : "paw-outline"} size={36 * s} color={k < station || placed !== null ? role.sound.stroke : k === station ? role.action.stroke : surface.line} />)}
      </View>} />
      <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 30 * s, paddingRight: 40 * s }}>
        {warm ? (
          <Squish label="Big star" onPress={() => { sfx("star"); setWarm(false); }} style={[styles.card, { width: 300 * s, height: 300 * s, borderRadius: 40 * s, alignItems: "center", justifyContent: "center" }]}>
            <MaterialCommunityIcons name="star" size={220 * s} color="#ECB443" />
          </Squish>
        ) : placed !== null ? (
          <View style={{ gap: 26 * s }}>
            <AvatarBadge level={tierForLesson(placed).level} size={260 * s} bob />
            <Text style={{ fontFamily: font.uiBold, fontSize: 48 * s, color: ink.base }}>You start with {tierShortName(tierForLesson(placed).level)}!</Text>
            <BigButton label="Start playing" icon="play" r="success" onPress={() => router.replace("/home")} />
          </View>
        ) : cur && (
          <View style={[styles.row, { flexWrap: "wrap", gap: 28 * s }]}>
            {cur.options.map((o) => (
              <Pressable key={o} accessibilityRole="button" accessibilityLabel={o} onPress={() => answer(o)}
                style={[styles.card, { width: 230 * s, height: 260 * s, borderRadius: 30 * s, alignItems: "center", justifyContent: "center" }]}>
                {cur.kind === "word" && picture(o) && <Text style={{ fontSize: 100 * s }}>{picture(o)}</Text>}
                <Text style={{ fontFamily: font.read, fontSize: (cur.kind === "sound" ? 150 : 52) * s, color: ink.base }}>{o}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      {!warm && placed === null && (
        <View style={{ position: "absolute", right: 40 * s, bottom: 40 * s }}>
          <BigButton label="Start from the beginning" quiet onPress={() => { useProfiles.getState().update(p.id, () => ({ placementLesson: 1 })); router.replace("/home"); }} />
        </View>
      )}
      <Pip line={line} mood={placed !== null ? "cheering" : "listening"} />
    </Screen>
  );
}
