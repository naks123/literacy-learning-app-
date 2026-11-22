// Hear It: sound rounds (which letter makes this sound?) and blend rounds (oral blending: the
// separate sounds only, then "What word?"). One round per lesson step.
//
// Blend rule: the whole word is never said before the child answers. It is said once, after the
// right answer. Listen buttons on text cards play an option on request and never count as answers.

import { useMemo, useState, useEffect } from "react";
import { Text, View } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import { picture } from "../../lib/curriculum/data";
import { DEFAULT_PHONEMES } from "../../lib/curriculum/phonemes";
import { shuffle, type BlendRoundX, type SoundRoundX } from "../../lib/progression/lessonPlan";
import { font, ink, readingSize, role, surface } from "../../theme/tokens";
import { celebrate } from "../feedback";
import { ContinueButton, styles, useScale } from "../kit";
import { CueRow } from "../cues";
import { phonemeItem, sfx, slowSounds, soundsOnly, speak, wordItem, type Item } from "./audio";
import { ChoiceCard, GLOW_AT, ListenButton, displayG, narrowed, uniq, useIdlePrompt, type CardState, type GameProps } from "./shared";

// ---------- sound round ----------
export function SoundRoundGame({ round, seed, talk, onResult, onDone, lead }: GameProps & { round: SoundRoundX; seed: string }) {
  const s = useScale();
  const answers = useMemo(() => uniq([round.correct, ...(round.alsoCorrect ?? [])]), [round]);
  const options = useMemo(() => shuffle(uniq([...answers, ...round.distractors]), seed), [answers, round, seed]);
  const many = answers.length > 1;
  const [found, setFound] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [tapped, setTapped] = useState<string[]>([]);
  const [wob, setWob] = useState<Record<string, number>>({});
  const solved = found.length === answers.length;
  const out = narrowed(options, answers, misses, tapped);

  const prompt = (prefix?: string) => {
    const line = pipLine(many ? "soundPromptAll" : "soundPrompt");
    talk(line, "listening", [...(prefix ? [prefix] : []), phonemeItem(round.phoneme), { text: line }]);
  };
  const idle = useIdlePrompt(() => prompt(pipLine("idleNudge")), !solved, seed);
  useEffect(() => { prompt(lead); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const optionSound = (o: string): Item => phonemeItem(answers.includes(o) ? round.phoneme : DEFAULT_PHONEMES[o] ?? `/${o}/`);

  const tap = (o: string) => {
    if (solved || found.includes(o) || out.has(o)) return;
    idle.touch();
    if (answers.includes(o)) {
      const nf = [...found, o];
      setFound(nf);
      if (nf.length === answers.length) {
        celebrate();
        onResult(misses === 0 && !idle.hinted());
        const praise = pipLine("praise");
        talk(praise, "cheering", [optionSound(o), praise]);
      } else {
        const l = pipLine("findAnother");
        talk(l, "cheering", [optionSound(o), l]);
      }
      return;
    }
    sfx("tryAgain");
    setWob({ ...wob, [o]: (wob[o] ?? 0) + 1 });
    setTapped([...tapped, o]);
    setMisses(misses + 1);
    // The tapped letter's own sound first, then the target sound again.
    const l = pipLine("listenAgain");
    talk(l, "thinking", [optionSound(o), { text: l }, phonemeItem(round.phoneme)]);
  };

  const w = 220 * s;
  return (
    <View style={{ flex: 1 }}>
      <CueRow active={!solved} outer={{ paddingLeft: 480 * s, paddingRight: 40 * s, paddingTop: 40 * s }} row={{ flexWrap: "wrap", gap: 32 * s }}>
        {options.map((o, k) => {
          const state: CardState = found.includes(o) ? "correct" : solved || out.has(o) ? "faded" : misses >= GLOW_AT && answers.includes(o) ? "glow" : "rest";
          return (
            <ChoiceCard key={`${seed}-${o}`} testID={`option-${o}`} order={k} label={displayG(o)} state={state} w={w} h={w * 1.15} wobbleKey={wob[o] ?? 0}
              attention={idle.pulse && answers.includes(o) && !found.includes(o)} onPress={() => tap(o)}>
              <Text style={{ fontFamily: font.read, fontSize: readingSize.letterCard * s, color: ink.base }}>{displayG(o)}</Text>
            </ChoiceCard>
          );
        })}
      </CueRow>
      {solved && <ContinueButton onPress={onDone} />}
    </View>
  );
}

// ---------- blend round ----------
/** Picture cards when every option has a picture (never mixed), otherwise text cards with listen buttons. */
export const blendUsesPictures = (options: readonly string[]) => options.length > 0 && options.every((o) => !!picture(o));

export function BlendRoundGame({ round, phonemes, seed, talk, onResult, onDone, lead }: GameProps & { round: BlendRoundX; phonemes: string[]; seed: string }) {
  const s = useScale();
  const target = round.target.toLowerCase();
  const options = useMemo(() => shuffle(uniq([target, ...round.distractors.map((d) => d.toLowerCase())]), seed), [target, round, seed]);
  const pics = blendUsesPictures(options);
  const [solved, setSolved] = useState(false);
  const [misses, setMisses] = useState(0);
  const [tapped, setTapped] = useState<string[]>([]);
  const [lit, setLit] = useState(-1);
  const [firstHint, setFirstHint] = useState(false);
  const [wob, setWob] = useState<Record<string, number>>({});
  const out = narrowed(options, [target], misses, tapped);

  /** The sounds only, lighting each sound dot as it plays. Never the word. */
  const sounds = (slow: boolean): Item[] => (slow ? slowSounds(phonemes) : soundsOnly(phonemes)).map((it, k) => ({ ...it, onStart: () => setLit(k) }));
  const prompt = (prefix?: string) => {
    const line = pipLine("blendPrompt");
    talk(line, "listening", [...(prefix ? [prefix] : []), ...sounds(false), { text: line, onStart: () => setLit(-1) }]);
  };
  const idle = useIdlePrompt(() => prompt(pipLine("idleNudge")), !solved, seed);
  useEffect(() => { prompt(lead); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (o: string) => {
    if (solved || out.has(o)) return;
    idle.touch();
    if (o === target) {
      celebrate();
      setSolved(true);
      setFirstHint(false);
      onResult(misses === 0 && !idle.hinted());
      const praise = pipLine("praise");
      // Now, and only now, the whole word.
      talk(praise, "cheering", [{ text: praise }, wordItem(round.target)]);
      return;
    }
    sfx("tryAgain");
    setWob({ ...wob, [o]: (wob[o] ?? 0) + 1 });
    setTapped([...tapped, o]);
    setMisses(misses + 1);
    setFirstHint(true);
    const l = pipLine("blendSlow");
    talk(l, "thinking", [{ text: l }, ...sounds(true), { text: pipLine("blendPrompt"), onStart: () => setLit(-1) }]);
  };

  const w = 240 * s;
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { gap: 18 * s, paddingLeft: 480 * s, paddingTop: 24 * s }]} accessibilityLabel="The sounds">
        {phonemes.map((_, k) => (
          <View key={k} testID={`sound-dot-${k}`} style={[styles.circle, {
            width: 44 * s, height: 44 * s, borderWidth: 4,
            borderColor: lit === k || (firstHint && k === 0) ? role.focus.stroke : surface.line,
            backgroundColor: lit === k ? role.focus.fill : firstHint && k === 0 ? role.action.fill : surface.card,
          }]} />
        ))}
        <ListenButton testID="replay-sounds" label="Hear the sounds again" onPress={() => { idle.touch(); speak(...sounds(misses > 0)); }} />
      </View>
      <CueRow active={!solved} outer={{ paddingLeft: 480 * s, paddingRight: 40 * s, paddingTop: 24 * s }} row={{ flexWrap: "wrap", gap: 32 * s, alignItems: "flex-start" }}>
        {options.map((o, k) => {
          const state: CardState = solved ? (o === target ? "correct" : "faded") : out.has(o) ? "faded" : misses >= GLOW_AT && o === target ? "glow" : "rest";
          return (
            <View key={`${seed}-${o}`} style={{ alignItems: "center", gap: 10 * s }}>
              <ChoiceCard testID={`option-${o}`} order={k} label={pics ? `Picture ${k + 1}` : o} state={state} w={w} h={w * (pics ? 1.05 : 0.8)} wobbleKey={wob[o] ?? 0}
                attention={idle.pulse && o === target} onPress={() => tap(o)}>
                {pics
                  ? <Text style={{ fontSize: 120 * s }}>{picture(o)}</Text>
                  : <Text style={{ fontFamily: font.read, fontSize: 64 * s, color: ink.base }}>{o}</Text>}
              </ChoiceCard>
              {!pics && !solved && !out.has(o) && (
                <ListenButton testID={`listen-${o}`} label={`Listen to ${o}`} onPress={() => { idle.touch(); speak(wordItem(o)); }} />
              )}
            </View>
          );
        })}
      </CueRow>
      {solved && <ContinueButton onPress={onDone} />}
    </View>
  );
}
