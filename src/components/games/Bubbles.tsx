// Word Bubbles: build the practice sentence word by word. Each tapped word's own sound is queued
// before Pip's feedback. The end screen has "Read it to me" (a read-along driven by onStart, which
// counts into selfCheck.sentences, never into evidence) and the arrow. There is no "I read it!".

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import { cleanWord, picture } from "../../lib/curriculum/data";
import { shuffle, type SentenceCfg } from "../../lib/progression/lessonPlan";
import { useProfiles } from "../../store/profiles";
import { font, heart, ink, role, surface } from "../../theme/tokens";
import { celebrate, PopIn } from "../feedback";
import { CorrectBurst, CueRow } from "../cues";
import { Confetti, ContinueButton, styles, useScale } from "../kit";
import { sfx, speak, wordItem, type Item } from "./audio";
import { GLOW_AT, ListenButton, Tile, useIdlePrompt, type GameProps } from "./shared";

export function BubblesGame({ cfg, heartWords, seed, talk, onResult, onDone, lead }: GameProps & { cfg: SentenceCfg; heartWords: Set<string>; seed: string }) {
  const s = useScale();
  const pool = useMemo(() => shuffle([...cfg.tokens, ...cfg.distractorTokens], seed), [cfg, seed]);
  const [filled, setFilled] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [karaoke, setKaraoke] = useState(-1);
  const [wob, setWob] = useState<Record<number, number>>({});
  const readCounted = useRef(false);
  const done = filled.length === cfg.tokens.length;
  const words = cfg.tokens.map(cleanWord);
  const pics = [...new Set(words.map((w) => picture(w)).filter(Boolean))].slice(0, 4).join(" ");
  /** Distractor words, out of play from the second miss. */
  const extra = useMemo(() => {
    const need = [...words];
    const out = new Set<number>();
    pool.forEach((t, pi) => { const k = need.indexOf(cleanWord(t)); if (k >= 0) need.splice(k, 1); else out.add(pi); });
    return out;
  }, [pool]); // eslint-disable-line react-hooks/exhaustive-deps

  const upTo = (k: number): Item[] => cfg.tokens.slice(0, k).map((t) => ({ ...wordItem(t), pauseMs: 250 }));
  const prompt = (prefix?: string) => {
    const l = pipLine("sentenceStart");
    talk(l, "listening", [...(prefix ? [prefix] : []), ...upTo(cfg.tokens.length), { text: l }]);
  };
  const idle = useIdlePrompt(() => prompt(pipLine("idleNudge")), !done, seed);
  useEffect(() => { prompt(lead); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Read-along: each word lights as it is spoken. A tap here is the only self-check that counts. */
  const readAlong = () => {
    idle.touch();
    if (!readCounted.current) { readCounted.current = true; useProfiles.getState().recordSelfCheck("sentences"); }
    speak(...cfg.tokens.map((t, k): Item => ({ ...wordItem(t), pauseMs: 150, onStart: () => setKaraoke(k) })), { text: "", pauseMs: 400, onStart: () => setKaraoke(-1) });
  };

  const tap = (pi: number) => {
    if (done || filled.includes(pi) || (misses >= 2 && extra.has(pi))) return;
    idle.touch();
    const said = wordItem(pool[pi]);
    if (cleanWord(pool[pi]) === words[filled.length]) {
      sfx("pop");
      const nf = [...filled, pi];
      setFilled(nf);
      if (nf.length === cfg.tokens.length) {
        celebrate("big");
        onResult(misses === 0 && !idle.hinted());
        useProfiles.getState().log("sentences", `Built a sentence${misses ? " with a little help" : " on the first try"}`);
        const l = pipLine("sentenceDone");
        const end = pipLine("sentenceEnd");
        talk(l, "cheering", [said, { text: l }, { text: end }]);
      } else {
        const l = pipLine("sentenceNext");
        talk(l, "listening", [said, { text: l }]);
      }
      return;
    }
    sfx("tryAgain");
    const m = misses + 1;
    setMisses(m);
    setWob({ ...wob, [pi]: (wob[pi] ?? 0) + 1 });
    const l = pipLine("listenAgain");
    talk(l, "thinking", [said, { text: l }, ...upTo(filled.length + 1)]);
  };

  const nextIdx = pool.findIndex((t, pi) => !filled.includes(pi) && cleanWord(t) === words[filled.length]);
  const H = 96 * s;
  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingRight: 40 * s, gap: 26 * s }}>
      <View style={[styles.card, { height: 170 * s, borderRadius: 32 * s, alignItems: "center", justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 50 * s }]}>
        <Text style={{ fontSize: 100 * s }}>{pics || "📖"}</Text>
      </View>
      <CorrectBurst trigger={done} spread={2.5} style={{ alignSelf: "flex-start" }}>
      <View style={[styles.row, { flexWrap: "wrap", gap: 14 * s }]}>
        {cfg.tokens.map((t, k) => {
          const has = k < filled.length;
          const isNext = k === filled.length;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityLabel={has ? t : `Space ${k + 1}`} onPress={() => has && speak(wordItem(t))}
              style={{ minWidth: 130 * s, height: H, paddingHorizontal: 18 * s, borderRadius: 24 * s, alignItems: "center", justifyContent: "center", borderWidth: 4 * s,
                borderStyle: has || isNext ? "solid" : "dashed",
                borderColor: karaoke === k ? role.success.stroke : has ? role.action.stroke : isNext ? role.focus.stroke : surface.line,
                backgroundColor: karaoke === k ? role.success.fill : has ? role.action.fill : isNext ? role.focus.fill : surface.card }}>
              {has && <PopIn><Text style={{ fontFamily: font.read, fontSize: 60 * s, color: ink.base }}>{t}</Text></PopIn>}
              {has && heartWords.has(cleanWord(t)) && <View style={{ position: "absolute", top: -12 * s, right: -8 * s }}><MaterialCommunityIcons name="heart" size={28 * s} color={heart} /></View>}
            </Pressable>
          );
        })}
      </View>
      </CorrectBurst>
      {!done ? (
        <CueRow outer={{ marginTop: 30 * s }} row={{ flexWrap: "wrap", gap: 16 * s }}>
          {pool.map((t, pi) => (
            <PopIn key={`${seed}-${pi}`} delay={pi * 60}>
              <Tile testID={`word-${pi}`} g={t} used={filled.includes(pi)} faded={misses >= 2 && extra.has(pi)} wiggle={(misses >= GLOW_AT || idle.pulse) && pi === nextIdx}
                wobbleKey={wob[pi] ?? 0} onPress={() => tap(pi)} size={H} />
            </PopIn>
          ))}
        </CueRow>
      ) : (
        <View style={[styles.row, { gap: 16 * s, marginTop: 20 * s }]}>
          <ListenButton testID="read-along" size={110} label="Read it to me" onPress={readAlong} />
        </View>
      )}
      {done && <Confetti count={18} quick />}
      {done && <ContinueButton onPress={onDone} />}
    </View>
  );
}
