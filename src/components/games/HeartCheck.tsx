// Heart words: taught by their tricky part, then CHECKED (never self-reported).
// Teach: the word with every tricky part marked; Pip says the word and the kid tip.
// Check: "Find said!" among 3 printed cards. Taps on cards make no sound, so the check cannot be
// won by listening. The practice sentence after it is a "Read it to me" speaker, not scored.
// Kids only ever see or hear `kidTip`, never the teacher note or visual cue.

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import type { HeartWord } from "../../types/curriculum";
import { font, heart, ink } from "../../theme/tokens";
import { celebrate } from "../feedback";
import { CueRow } from "../cues";
import { ContinueButton, styles, useScale } from "../kit";
import { phonemeItem, sfx, speak, wordItem, type Item } from "./audio";
import { ChoiceCard, GLOW_AT, ListenButton, narrowed, useIdlePrompt, type CardState, type GameProps } from "./shared";

/**
 * The kid-facing tip as speech. WS1's `kidTip` when present. Before WS1 merges, a plain tip built
 * from the kid-safe `irregularPhoneme` ("o → /ŭ/, f → /v/" to "In of, the o says uh, the f says v").
 */
export function kidTipItems(hw: HeartWord): Item[] {
  const tip = (hw as HeartWord & { kidTip?: string }).kidTip;
  if (tip && tip.trim()) return [{ text: tip.trim() }];
  const pairs = [...hw.irregularPhoneme.matchAll(/([a-z]+)\s*→\s*(\/[^/\s]+\/)/gi)];
  if (!pairs.length) return [];
  const out: Item[] = [{ text: `In ${hw.word},`, pauseMs: 150 }];
  pairs.forEach(([, g, p]) => { out.push({ text: `the ${g} says`, pauseMs: 100 }, { ...phonemeItem(p), pauseMs: 250 }); });
  return out;
}

const inSpans = (hw: HeartWord, i: number) => hw.heartSpans.some(([a, b]) => i >= a && i < b);

export function HeartCheckGame({ hw, choices, teach, currentLesson, color, seed, talk, onResult, onDone, lead }: GameProps & {
  hw: HeartWord; choices: string[]; teach: boolean; currentLesson: number; color: string; seed: string;
}) {
  const s = useScale();
  const [phase, setPhase] = useState<"teach" | "check" | "sentence">(teach ? "teach" : "check");
  const [solved, setSolved] = useState(false);
  const [misses, setMisses] = useState(0);
  const [tapped, setTapped] = useState<string[]>([]);
  const [wob, setWob] = useState<Record<string, number>>({});
  const graduated = typeof hw.becomesDecodableAt === "number" && currentLesson >= hw.becomesDecodableAt;
  const target = hw.word;
  const opts = useMemo(() => choices, [choices]);
  const out = narrowed(opts, [target], misses, tapped);

  const teachNow = (prefix?: string) => {
    const l = pipLine("heartTeach");
    talk(l, "pointing", [...(prefix ? [prefix] : []), { text: l }, wordItem(target), ...(graduated ? [] : kidTipItems(hw))]);
  };
  const askNow = (prefix?: string) => {
    const l = pipLine("heartFind", { word: target });
    talk(l, "listening", [...(prefix ? [prefix] : []), { text: l }]);
  };
  const idle = useIdlePrompt(() => askNow(pipLine("idleNudge")), phase === "check" && !solved, `${seed}-${phase}`);
  useEffect(() => { if (teach) teachNow(lead); else askNow(lead); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (c: string) => {
    if (solved || out.has(c)) return;
    idle.touch();
    if (c === target) {
      celebrate();
      setSolved(true);
      onResult(misses === 0 && !idle.hinted());
      const praise = pipLine("praise");
      talk(praise, "cheering", [{ text: praise }, wordItem(target)]);
      return;
    }
    // No sound for the tapped card: it would give the answer away.
    sfx("tryAgain");
    setWob({ ...wob, [c]: (wob[c] ?? 0) + 1 });
    setTapped([...tapped, c]);
    setMisses(misses + 1);
    const l = pipLine("heartFind", { word: target });
    talk(l, "thinking", [{ text: pipLine("listenAgain") }, { text: l }]);
  };

  const toSentence = () => {
    if (!teach || !hw.practiceSentence) { onDone(); return; }
    setPhase("sentence");
    const l = pipLine("heartSentence");
    talk(l, "pointing", [{ text: l }]);
  };

  // Regular letters are plain ink so the heart part stands out (a pink or red lesson color would blur it).
  const big = (fontSize: number) => (
    <View style={styles.row} accessibilityLabel={`Heart word ${target}`}>
      {target.split("").map((c, i) => (
        <View key={i} style={{ alignItems: "center" }}>
          <MaterialCommunityIcons name="heart" size={fontSize * 0.24} color={!graduated && inSpans(hw, i) ? heart : "transparent"} />
          <Text style={{ fontFamily: font.read, fontSize, lineHeight: fontSize * 1.17, color: !graduated && inSpans(hw, i) ? heart : ink.base }}>{c}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 20 * s, paddingRight: 40 * s, gap: 24 * s }}>
      {phase === "teach" && (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`Hear ${target}`} onPress={() => teachNow()}
            style={[styles.card, { borderRadius: 40 * s, minHeight: 360 * s, alignItems: "center", justifyContent: "center", padding: 30 * s }]}>
            {big(180 * s)}
          </Pressable>
          <ContinueButton onPress={() => { setPhase("check"); askNow(); }} />
        </>
      )}
      {phase === "check" && (
        <>
          <CueRow active={!solved} outer={{ paddingTop: 30 * s }} row={{ flexWrap: "wrap", gap: 28 * s }}>
            {opts.map((c, k) => {
              const state: CardState = solved ? (c === target ? "correct" : "faded") : out.has(c) ? "faded" : misses >= GLOW_AT && c === target ? "glow" : "rest";
              return (
                <ChoiceCard key={`${seed}-${c}`} testID={`option-${c}`} order={k} label={`Card ${k + 1}`} state={state} w={250 * s} h={200 * s} wobbleKey={wob[c] ?? 0}
                  attention={idle.pulse && c === target} onPress={() => pick(c)}>
                  <Text style={{ fontFamily: font.read, fontSize: 72 * s, color: ink.base }}>{c}</Text>
                </ChoiceCard>
              );
            })}
          </CueRow>
          {solved && <ContinueButton onPress={toSentence} />}
        </>
      )}
      {phase === "sentence" && (
        <>
          <View style={[styles.card, { borderRadius: 40 * s, minHeight: 240 * s, alignItems: "center", justifyContent: "center", padding: 30 * s, gap: 20 * s }]}>
            <Text style={{ fontFamily: font.read, fontSize: 60 * s, color: ink.base, textAlign: "center" }}>
              {/* The heart word is marked in the sentence so a pre-reader can find it. */}
              {hw.practiceSentence.split(/(\s+)/).map((t, k) => (
                <Text key={k} style={t.replace(/[^a-z']/gi, "").toLowerCase() === target.toLowerCase() ? { color: heart, textDecorationLine: "underline" } : undefined}>{t}</Text>
              ))}
            </Text>
            <ListenButton testID="read-to-me" size={96} label="Read it to me" onPress={() => speak(hw.practiceSentence)} />
          </View>
          <ContinueButton onPress={onDone} />
        </>
      )}
    </View>
  );
}
