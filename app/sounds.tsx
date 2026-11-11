import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { BigButton, Confetti, IconSquare, Pip, Screen, Squish, TopBar, styles, useScale } from "../src/components/kit";
import { phonemeText, say, sfx } from "../src/lib/audio/audio";
import { HEART_WORDS, lesson, picture } from "../src/lib/curriculum/data";
import { useActive } from "../src/store/profiles";
import { candy, font, ink, party, role, shade } from "../src/theme/tokens";
import { pipLine } from "../src/lib/copy/pip";

const show = (g: string) => g.replace(/^[-_]/, "").replace(/_/, "‿");

/** Kid dashboard: sounds and words they have learned, plus a "show a grown-up" brag mode. */
export default function MySounds() {
  const p = useActive();
  const s = useScale();
  const [brag, setBrag] = useState(false);

  const { sounds, words, hearts } = useMemo(() => {
    const done = [...(p?.completed ?? [])].sort((a, b) => a - b);
    const seen = new Map<string, string>();
    for (const n of done) for (const g of lesson(n).targetGraphemes) if (!seen.has(g)) seen.set(g, lesson(n).phoneme);
    const w = [...new Set(done.flatMap((n) => lesson(n).decodableWords.map((x) => x.toLowerCase())))];
    const withPic = w.filter((x) => picture(x));
    const last = done[done.length - 1] ?? 0;
    return {
      sounds: [...seen.entries()],
      words: [...withPic, ...w.filter((x) => !picture(x))].slice(0, 18),
      hearts: HEART_WORDS.filter((h) => h.lessonIntroduced <= last).map((h) => h.word).slice(-12),
    };
  }, [p?.completed]);

  const bragLine = sounds.length
    ? `I know ${sounds.length} ${sounds.length === 1 ? "sound" : "sounds"}! I can read ${words.slice(0, 3).join(", ") || "lots of words"}! I played ${p?.daysPlayed.length ?? 0} ${p?.daysPlayed.length === 1 ? "day" : "days"}!`
    : "I am just starting to read! Watch me learn!";
  const [hello] = useState(() => pipLine("soundsHello"));
  const [empty] = useState(() => pipLine("soundsEmpty"));
  const line = brag ? bragLine : sounds.length ? hello : empty;

  useEffect(() => { say(line); if (brag) sfx("levelUp"); }, [line, brag]);
  if (!p) return <Redirect href="/" />;

  const tile = (key: string, big: string, small: string | null, color: string, onPress: () => void) => (
    <Squish key={key} label={big} onPress={onPress}
      style={[styles.card, { minWidth: 118 * s, height: 118 * s, paddingHorizontal: 14 * s, borderRadius: 28 * s, alignItems: "center", justifyContent: "center", borderWidth: 4, borderColor: color, backgroundColor: color + "1A" }]}>
      <Text style={{ fontFamily: font.readBold, fontSize: (big.length > 4 ? 34 : 54) * s, color }}>{big}</Text>
      {small && <Text style={{ fontSize: 26 * s }}>{small}</Text>}
    </Squish>
  );

  return (
    <Screen glow={brag}>
      {brag && <Confetti count={40} />}
      <TopBar onSpeak={() => say(line)} left={<View style={[styles.row, { gap: 16 * s }]}>
        <IconSquare icon="home-outline" label="Home" onPress={() => router.replace("/home")} />
        <MaterialCommunityIcons name="trophy" size={50 * s} color={party[1]} />
        <Text style={{ fontFamily: font.uiBold, fontSize: 52 * s, color: ink.base }}>{brag ? "Look what I learned!" : "My Sounds"}</Text>
      </View>} />
      <ScrollView contentContainerStyle={{ paddingLeft: 480 * s, paddingRight: 40 * s, paddingVertical: 20 * s, gap: 22 * s }}>
        <View style={[styles.row, { gap: 14 * s, flexWrap: "wrap" }]}>
          {([[candy.sound, "volume-high", sounds.length, sounds.length === 1 ? "sound" : "sounds"], [candy.action, "book-open-variant", words.length, words.length === 1 ? "word" : "words"],
            [candy.success, "paw", p.daysPlayed.length, p.daysPlayed.length === 1 ? "day" : "days"]] as const).map(([c, icon, n, label]) => (
            <View key={label} style={[styles.row, { gap: 8 * s, backgroundColor: c, paddingHorizontal: 20 * s, paddingVertical: 10 * s, borderRadius: 999, borderWidth: 3, borderBottomWidth: 7, borderColor: shade(c, -0.22) }]}>
              <MaterialCommunityIcons name={icon} size={30 * s} color="#fff" />
              <Text style={{ fontFamily: font.uiBold, fontSize: 28 * s, color: "#fff" }}>{n} {label}</Text>
            </View>
          ))}
        </View>
        {sounds.length > 0 && <View style={[styles.row, { flexWrap: "wrap", gap: 14 * s }]}>
          {sounds.map(([g, ph], i) => tile(g, show(g), null, party[i % party.length], () => say(phonemeText(ph))))}
        </View>}
        {words.length > 0 && <>
          <Text style={{ fontFamily: font.uiBold, fontSize: 30 * s, color: ink.base }}>Words I can read</Text>
          <View style={[styles.row, { flexWrap: "wrap", gap: 14 * s }]}>
            {words.map((w) => tile(w, w, picture(w) ?? null, role.action.stroke, () => say(w)))}
          </View>
        </>}
        {hearts.length > 0 && <>
          <Text style={{ fontFamily: font.uiBold, fontSize: 30 * s, color: ink.base }}>❤️ Heart words</Text>
          <View style={[styles.row, { flexWrap: "wrap", gap: 14 * s }]}>
            {hearts.map((w) => tile(`h-${w}`, w, null, role.sound.stroke, () => say(w)))}
          </View>
        </>}
        <View style={[styles.row, { gap: 16 * s, flexWrap: "wrap" }]}>
          {brag
            ? <BigButton label="All done" icon="check" r="success" onPress={() => setBrag(false)} />
            : <BigButton label="Show a grown-up!" icon="party-popper" r="focus" onPress={() => setBrag(true)} />}
          <BigButton label="Play" icon="paw" r="success" onPress={() => router.replace(`/lesson/${p.currentLesson}`)} />
        </View>
      </ScrollView>
      <Pip line={line} mood={brag ? "cheering" : "waving"} />
    </Screen>
  );
}
