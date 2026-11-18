// Lesson intro. Uses WS1's `lesson.intro` when present; until then it is derived from the lesson.
// newSound: "This letter makes this sound:", the sound twice, then the keyword (never inside the
// sound). Other kinds: the kid line. The mouth tip is spoken behind a mouth icon, never printed.

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import { lesson, picture } from "../../lib/curriculum/data";
import { PHONEME_INFO } from "../../lib/curriculum/phonemes";
import { introOf, kidWordsOf, phonemeId, type LessonIntro } from "../../lib/progression/lessonPlan";
import { font, ink, role } from "../../theme/tokens";
import { ContinueButton, styles, useScale } from "../kit";
import { cleanId, phonemeItem, speak, wordItem, type Item } from "./audio";
import { displayG, ListenButton, type Talk } from "./shared";

/** The intro to show: WS1's when the data has it, else derived (no "This is a." article trap). */
export function introFor(n: number): LessonIntro {
  const given = introOf(n);
  if (given) return given;
  const l = lesson(n);
  const id = phonemeId(l.phoneme);
  const show = l.targetGraphemes.map(displayG).join(" ");
  if (l.conceptKind === "grapheme" && l.targetGraphemes.length && id) {
    const g0 = l.targetGraphemes[0].replace(/_/g, "");
    const words = [...l.exampleWords, ...kidWordsOf(l)];
    const starts = (w: string) => w.toLowerCase().startsWith(g0);
    const keyword = words.find((w) => starts(w) && picture(w)) ?? words.find(starts) ?? words.find((w) => picture(w) && w.toLowerCase().includes(g0)) ?? null;
    return { kind: "newSound", show, phonemeIds: [id], keyword, kidLine: "" };
  }
  return { kind: l.conceptKind === "rule" ? "rule" : "review", show, phonemeIds: [], keyword: null, kidLine: "" };
}

/** What Pip says for an intro, as items so sounds play from clips. */
export function introSpeech(intro: LessonIntro, letters: number): { line: string; items: Item[] } {
  if (intro.kind === "newSound" && intro.phonemeIds.length) {
    const line = pipLine(letters > 1 ? "introNewSounds" : "introNewSound");
    const sound = intro.phonemeIds.map((p) => ({ ...phonemeItem(p), pauseMs: 450 }));
    return { line, items: [{ text: line }, ...sound, ...sound, ...(intro.keyword ? [wordItem(intro.keyword)] : [])] };
  }
  const line = intro.kidLine?.trim() || pipLine("lessonIntro");
  return { line, items: [{ text: line }] };
}

export function IntroStep({ n, color, talk, onDone }: { n: number; color: string; talk: Talk; onDone: () => void }) {
  const s = useScale();
  const intro = useMemo(() => introFor(n), [n]);
  const letters = lesson(n).targetGraphemes.length;
  const { line, items } = useMemo(() => introSpeech(intro, letters), [intro, letters]);
  const cue = intro.phonemeIds.length ? PHONEME_INFO[cleanId(intro.phonemeIds[0])]?.mouthCue : undefined;
  useEffect(() => { talk(line, intro.kind === "newSound" ? "pointing" : "waving", items); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const kw = intro.keyword;
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { paddingLeft: 480 * s, paddingTop: 20 * s, gap: 40 * s }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Hear the sound" onPress={() => speak(...items.slice(1))}
          style={[styles.card, { borderRadius: 40 * s, minWidth: 380 * s, height: 380 * s, alignItems: "center", justifyContent: "center", paddingHorizontal: 30 * s }]}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: font.read, fontSize: (intro.show && intro.show.length <= 4 ? 220 : 90) * s, color }}>
            {intro.show || "📖"}
          </Text>
        </Pressable>
        <View style={{ gap: 20 * s, alignItems: "center" }}>
          {kw && picture(kw) && (
            <Pressable accessibilityRole="button" accessibilityLabel="Hear the word" onPress={() => speak(wordItem(kw))}
              style={[styles.card, { width: 180 * s, height: 180 * s, borderRadius: 32 * s, alignItems: "center", justifyContent: "center" }]}>
              <Text style={{ fontSize: 110 * s }}>{picture(kw)}</Text>
            </Pressable>
          )}
          {cue && (
            <Pressable testID="mouth-tip" accessibilityRole="button" accessibilityLabel="Mouth tip"
              onPress={() => { const l = pipLine("introMouth"); talk(l, "talking", [{ text: l }, { text: cue }, ...intro.phonemeIds.map((p) => phonemeItem(p))]); }}
              style={[styles.circle, { width: 110 * s, height: 110 * s, backgroundColor: role.focus.fill, borderWidth: 4, borderBottomWidth: 8, borderColor: role.focus.stroke }]}>
              <MaterialCommunityIcons name="account-voice" size={60 * s} color={ink.base} />
            </Pressable>
          )}
          {!kw && !cue && intro.phonemeIds.length > 0 && <ListenButton label="Hear the sound" size={96} onPress={() => speak(...items.slice(1))} />}
        </View>
      </View>
      <ContinueButton onPress={onDone} />
    </View>
  );
}
