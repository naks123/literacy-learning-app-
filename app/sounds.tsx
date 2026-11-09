import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { AvatarBadge, BigButton, Confetti, IconSquare, Pip, Screen, Squish, TopBar, inked, styles, tierShortName, useScale } from "../src/components/kit";
import { LINES } from "../src/content/lines";
import { phonemeText, say, sfx } from "../src/lib/audio/audio";
import { DEFAULT_PHONEMES } from "../src/lib/curriculum/phonemes";
import { lesson, picture } from "../src/lib/curriculum/data";
import { masteryMap } from "../src/lib/progress/metrics";
import type { MasteryStatus } from "../src/lib/progress/types";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useEvents } from "../src/store/events";
import { useActive } from "../src/store/profiles";
import { font, handCorners, paper, party } from "../src/theme/tokens";

const show = (g: string) => g.replace(/^[-_]/, "").replace(/_/, "‿");
const WEEK = 7 * 864e5;

type Sticker = { key: string; label: string; speak: string; status: MasteryStatus; pic?: string; masteredAt?: number };

/** Kid dashboard: a sticker book that fills in as sounds and words are mastered. No numbers. */
export default function StickerBook() {
  const p = useActive();
  const s = useScale();
  const attempts = useEvents((e) => e.attempts);
  const [brag, setBrag] = useState(false);

  const { sounds, words } = useMemo(() => {
    const mine = attempts.filter((a) => a.studentId === p?.id);
    const gm = masteryMap(mine, "grapheme");
    const wm = masteryMap(mine, "word");
    const lastAt = (t: string) => Math.max(0, ...mine.filter((a) => a.target === t).map((a) => a.at));
    // Sounds taught so far (in curriculum order), each with how it sounds and its mastery.
    const taught = new Map<string, string>();
    for (const n of [...(p?.completed ?? []), p?.currentLesson ?? 1].sort((a, b) => a - b))
      for (const g of lesson(n).targetGraphemes) if (!taught.has(g.toLowerCase())) taught.set(g.toLowerCase(), lesson(n).phoneme);
    const snd: Sticker[] = [...taught].map(([g, ph]) => {
      const st = gm.get(g) ?? "notStarted";
      return { key: g, label: show(g), speak: phonemeText(ph || DEFAULT_PHONEMES[g] || g), status: st, masteredAt: st === "mastered" ? lastAt(g) : undefined };
    }).filter((x) => x.status !== "notStarted" || (p?.completed ?? []).length > 0);
    const wds: Sticker[] = [...wm].filter(([w]) => /^[a-z']+$/.test(w)).map(([w, st]) => ({ key: w, label: w, speak: w, status: st, pic: picture(w), masteredAt: st === "mastered" ? lastAt(w) : undefined }))
      .sort((a, b) => (a.status === b.status ? 0 : a.status === "mastered" ? -1 : 1)).slice(0, 24);
    return { sounds: snd, words: wds };
  }, [attempts, p?.id, p?.completed, p?.currentLesson]);

  const thisWeek = [...sounds, ...words].filter((x) => x.masteredAt && Date.now() - x.masteredAt < WEEK);
  const mastered = [...sounds, ...words].filter((x) => x.status === "mastered");
  const bragLine = thisWeek.length
    ? `${LINES.bragHello} ${thisWeek.slice(0, 6).map((x) => x.speak).join(", ")}!`
    : mastered.length ? `${LINES.bragHello} ${mastered.slice(-4).map((x) => x.speak).join(", ")}!` : LINES.stickersEmpty;
  const line = brag ? bragLine : sounds.length || words.length ? LINES.stickersHello : LINES.stickersEmpty;

  useEffect(() => { say(line); if (brag) sfx("levelUp"); }, [line, brag]);
  if (!p) return <Redirect href="/" />;
  const tier = tierForLesson(p.currentLesson);
  const next = TIERS[tier.level];

  const sticker = (x: Sticker, i: number, big = false) => {
    const on = x.status === "mastered";
    const d = (big ? 150 : 116) * s;
    return (
      <Squish key={x.key} label={x.label} onPress={() => say(x.speak)}
        style={[on ? inked(party[i % party.length], 5) : { backgroundColor: paper.card, borderWidth: 3, borderStyle: "dashed", borderColor: paper.inkFaint }, handCorners(24 * s),
          { minWidth: d, height: d, paddingHorizontal: 12 * s, alignItems: "center", justifyContent: "center", transform: [{ rotate: `${((i * 37) % 9) - 4}deg` }] }]}>
        {x.pic && <Text style={{ fontSize: d * 0.32, opacity: on ? 1 : 0.4 }}>{x.pic}</Text>}
        <Text style={{ fontFamily: font.readBold, fontSize: (x.label.length > 4 ? 30 : x.pic ? 34 : 56) * s * (big ? 1.2 : 1), color: on ? paper.ink : paper.inkFaint }}>{x.label}</Text>
        {on && <View style={{ position: "absolute", right: -2, top: -2, width: 22 * s, height: 22 * s, backgroundColor: paper.bg, borderLeftWidth: 3, borderBottomWidth: 3, borderColor: paper.ink, borderBottomLeftRadius: 10 * s }} />}
      </Squish>
    );
  };

  if (brag) {
    const showList = (thisWeek.length ? thisWeek : mastered.slice(-6)).slice(0, 8);
    return (
      <Screen glow>
        <Confetti count={40} />
        <TopBar onSpeak={() => say(line)} left={<IconSquare icon="arrow-left" label="Back" onPress={() => setBrag(false)} />} />
        <View style={{ flex: 1, alignItems: "center", paddingTop: 6 * s, gap: 20 * s }}>
          <View style={[inked(paper.card, 8), handCorners(30 * s), { width: 820 * s, maxWidth: "92%", padding: 28 * s, alignItems: "center", gap: 18 * s }]}>
            <AvatarBadge level={tier.level} size={130 * s} bob />
            <Text style={{ fontFamily: font.uiBold, fontSize: 44 * s, color: paper.ink, textAlign: "center" }}>Look what I learned!</Text>
            <View style={[styles.row, { flexWrap: "wrap", justifyContent: "center", gap: 16 * s }]}>
              {showList.length ? showList.map((x, i) => sticker(x, i, true)) : <Text style={{ fontFamily: font.ui, fontSize: 28 * s, color: paper.inkSoft }}>My stickers are on the way!</Text>}
            </View>
          </View>
          <View style={[styles.row, { gap: 18 * s }]}>
            <BigButton label="Hear it" icon="volume-high" r="focus" onPress={() => say(bragLine)} />
            {Platform.OS === "web" && <BigButton label="Print" icon="printer" quiet onPress={() => (globalThis as unknown as { print?: () => void }).print?.()} />}
          </View>
        </View>
        <Pip line={line} mood="cheering" />
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar onSpeak={() => say(line)} left={<View style={[styles.row, { gap: 16 * s }]}>
        <IconSquare icon="home-outline" label="Home" onPress={() => router.replace("/home")} />
        <View style={[inked(paper.mustard, 4), handCorners(18 * s), { paddingHorizontal: 18 * s, paddingVertical: 6 * s, transform: [{ rotate: "-2deg" }] }]}>
          <Text style={{ fontFamily: font.uiBold, fontSize: 40 * s, color: paper.ink }}>Sticker Book</Text>
        </View>
      </View>} />
      <ScrollView contentContainerStyle={{ paddingLeft: 470 * s, paddingRight: 40 * s, paddingVertical: 18 * s, gap: 22 * s }}>
        <View style={[styles.row, { gap: 18 * s }]}>
          <AvatarBadge level={tier.level} size={96 * s} bob />
          {next && <>
            <MaterialCommunityIcons name="arrow-right-thick" size={40 * s} color={paper.inkSoft} />
            <Squish label="A new friend" onPress={() => say(LINES.moreToFriend)}><AvatarBadge level={next.level} size={80 * s} silhouette /></Squish>
          </>}
          <Text style={{ fontFamily: font.uiBold, fontSize: 28 * s, color: paper.ink, marginLeft: 8 * s }}>{tierShortName(tier.level)}</Text>
        </View>
        {sounds.length > 0 && <View style={[styles.row, { flexWrap: "wrap", gap: 18 * s }]}>{sounds.map((x, i) => sticker(x, i))}</View>}
        {words.length > 0 && <View style={[styles.row, { flexWrap: "wrap", gap: 18 * s }]}>{words.map((x, i) => sticker(x, i + 3))}</View>}
        {!sounds.length && !words.length && (
          <View style={[styles.row, { gap: 14 * s }]}>
            {[0, 1, 2, 3].map((i) => <View key={i} style={[handCorners(24 * s), { width: 116 * s, height: 116 * s, borderWidth: 3, borderStyle: "dashed", borderColor: paper.inkFaint, transform: [{ rotate: `${i * 3 - 4}deg` }] }]} />)}
          </View>
        )}
        <View style={[styles.row, { gap: 20 * s, flexWrap: "wrap", marginTop: 6 * s }]}>
          <BigButton label="Show my grown-up!" icon="party-popper" r="focus" onPress={() => setBrag(true)} />
          <BigButton label="Play" icon="play" r="success" onPress={() => router.replace(`/lesson/${p.currentLesson}`)} />
        </View>
      </ScrollView>
      <Pip line={line} mood="waving" />
    </Screen>
  );
}
