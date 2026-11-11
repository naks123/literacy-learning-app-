import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { phonemeText, say, sfx, soundItOut } from "../lib/audio/audio";
import { cleanWord, picture } from "../lib/curriculum/data";
import { DEFAULT_PHONEMES, PHONEME_INFO } from "../lib/curriculum/phonemes";
import { pipLine } from "../lib/copy/pip";
import { segment } from "../lib/curriculum/segment";
import { useProfiles, type Skill } from "../store/profiles";
import { useSettings } from "../store/settings";
import { font, gold, heart, ink, readingSize, role, surface } from "../theme/tokens";
import type { BlendRound, BuildWord, HeartWord, LessonGame, SoundRound } from "../types/curriculum";
import { celebrate, PopIn, useBounce } from "./feedback";
import { BigButton, CheckBadge, Confetti, ContinueButton, Sparkles, styles, useScale, useWobble, type PipMood } from "./kit";

export type Talk = (line: string, mood?: PipMood, speech?: (string | { text: string; pauseMs?: number })[]) => void;

const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
/** Deterministic Fisher-Yates seeded from a string (same lesson, same order). */
const stableShuffle = <T,>(arr: T[], seed: string) => {
  let x = hash(seed) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  const b = [...arr];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
export const record = (skill: Skill, firstTry: boolean) => useProfiles.getState().recordItem(skill, firstTry);
/** "e → /ŭ/ (expected /ĕ/)" → "e says uh". */
const heartNote = (t: string) => {
  const m = t.match(/^(\S+)\s*→\s*(\/[^/]+\/)/);
  return m ? `${m[1]} says ${phonemeText(m[2])}.` : t.split("(")[0];
};

/** Split digraphs show as "a‿e" so kids never see an underscore. */
const displayG = (g: string) => g.replace(/^_/, "").replace(/_/, "‿");

// ---------- shared choice card ----------
type CardState = "rest" | "correct" | "faded" | "glow";
/** Correct cards bounce and send out a green halo that grows and fades (calm mode: the halo only fades). `order` staggers the entrance. */
function ChoiceCard({ state, onPress, children, w, h, label, wobbleKey, order = 0 }: { state: CardState; onPress: () => void; children: React.ReactNode; w: number; h: number; label: string; wobbleKey: number; order?: number }) {
  const [x, wobble] = useWobble();
  const [flash, setFlash] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    wobble(); setFlash(true);
    const t = setTimeout(() => setFlash(false), 700);
    return () => clearTimeout(t);
  }, [wobbleKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const bc = flash ? role.focus.stroke : state === "correct" ? role.success.stroke : state === "glow" ? role.action.stroke : "#BFD6FF";
  const bounce = useBounce(state === "correct");
  const calm = useSettings((st) => st.calmMode);
  const halo = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== "correct") return;
    halo.setValue(0);
    Animated.timing(halo, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [state, halo]);
  return (
    <PopIn delay={order * 70}>
    <Animated.View style={{ transform: [{ translateX: x }, { scale: bounce }], opacity: state === "faded" ? 0.4 : 1 }}>
      {state === "correct" && <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: w, height: h, borderRadius: 34, borderWidth: 10, borderColor: role.success.stroke,
        opacity: halo.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: calm ? 1 : halo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] }} />}
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        style={[styles.card, { width: w, height: h, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: state === "rest" && !flash ? 4 : 6, borderBottomWidth: 10, borderColor: bc,
          backgroundColor: state === "correct" ? "#EAFBEA" : state === "glow" ? "#EAF2FF" : "#FFFFFF" }]}>
        {children}
      </Pressable>
      {state === "correct" && <><CheckBadge d={Math.min(w, h) * 0.24} /><Sparkles d={w} /></>}
    </Animated.View>
    </PopIn>
  );
}

// ---------- Game 1: Hear It ----------
type Round = { kind: "sound"; r: SoundRound } | { kind: "blend"; r: BlendRound };

export function HearIt({ cfg, talk, onDone }: { cfg: LessonGame; talk: Talk; onDone: () => void }) {
  const s = useScale();
  const rounds: Round[] = useMemo(() => [
    ...cfg.game1Audio.soundRounds.map((r) => ({ kind: "sound" as const, r })),
    ...cfg.game1Audio.blendRounds.map((r) => ({ kind: "blend" as const, r })),
  ], [cfg]);
  const [i, setI] = useState(0);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);
  const [wob, setWob] = useState<Record<string, number>>({});
  const round = rounds[i];

  const options = useMemo(() => round.kind === "sound"
    ? stableShuffle([round.r.correct, ...round.r.distractors], `${cfg.lessonNumber}-${i}`)
    : stableShuffle([round.r.target.toLowerCase(), ...round.r.distractors], `${cfg.lessonNumber}-${i}`), [round, cfg, i]);
  const answer = round.kind === "sound" ? round.r.correct : round.r.target.toLowerCase();

  const prompt = () => {
    if (round.kind === "sound") {
      const p = phonemeText(round.r.phoneme);
      talk(`Listen! ${p}. Tap the one that says ${p}.`, "listening");
    } else {
      const tiles = segment(round.r.target);
      talk(`Listen: ${tiles.map((t) => t.g).join("... ")}... ${round.r.target}! Which picture is ${round.r.target}?`, "listening",
        [...soundItOut(round.r.target, tiles.map((t) => t.p)), `Which one is ${round.r.target}?`]);
    }
  };
  useEffect(() => { setMisses(0); setSolved(false); prompt(); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (o: string) => {
    if (solved) return;
    if (o === answer) {
      celebrate();
      setSolved(true);
      record(round.kind === "sound" ? "letterSounds" : "blending", misses === 0);
      const praise = pipLine("praise");
      talk(round.kind === "sound" ? praise : `${praise} That's ${round.r.target}!`, "cheering");
      if (i === rounds.length - 1) useProfiles.getState().log("letterSounds", `Hear It: ${misses === 0 ? "first try" : "after a little help"} on ${answer}`);
    } else {
      sfx("tryAgain");
      setWob({ ...wob, [o]: (wob[o] ?? 0) + 1 });
      setMisses(misses + 1);
      if (round.kind === "sound") {
        const op = DEFAULT_PHONEMES[o] ?? `/${o}/`;
        talk(`Hmm, that one says ${phonemeText(op)}. Listen again: ${phonemeText(round.r.phoneme)}.`, "thinking");
      } else talk(`${pipLine("listenAgain")} ${round.r.target}.`, "thinking");
    }
  };

  const w = (round.kind === "sound" ? 220 : 240) * s;
  const allPics = round.kind === "blend" && options.every((o) => picture(o));
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { flexWrap: "wrap", gap: 32 * s, paddingLeft: 480 * s, paddingRight: 40 * s, paddingTop: 40 * s }]}>
        {options.map((o, k) => {
          const state: CardState = solved ? (o === answer ? "correct" : "faded") : misses >= 2 && o === answer ? "glow" : "rest";
          return (
            <ChoiceCard key={`${i}-${o}`} order={k} label={o} state={state} w={w} h={round.kind === "sound" ? w * 1.15 : w * 1.1} wobbleKey={wob[o] ?? 0}
              onPress={() => { say(round.kind === "sound" ? phonemeText(o === answer ? round.r.phoneme : DEFAULT_PHONEMES[o] ?? `/${o}/`) : o); tap(o); }}>
              {round.kind === "sound" ? (
                <Text style={{ fontFamily: font.read, fontSize: readingSize.letterCard * s, color: ink.base }}>{displayG(o)}</Text>
              ) : (
                <>
                  {allPics && <Text style={{ fontSize: 110 * s }}>{picture(o)}</Text>}
                  <Text style={{ fontFamily: font.read, fontSize: (allPics ? 40 : 64) * s, color: ink.base }}>{o}</Text>
                  {!allPics && <MaterialCommunityIcons name="volume-high" size={30 * s} color={role.action.stroke} />}
                </>
              )}
            </ChoiceCard>
          );
        })}
      </View>
      {solved && <ContinueButton onPress={() => (i + 1 < rounds.length ? setI(i + 1) : onDone())} />}
    </View>
  );
}

// ---------- Game 2b: Build It ----------
export function BuildIt({ w, talk, onDone }: { w: BuildWord; talk: Talk; onDone: () => void }) {
  const s = useScale();
  const target = w.tiles.map((t) => t.g.toLowerCase());
  const [filled, setFilled] = useState<number[]>([]); // pool indices
  const [misses, setMisses] = useState(0);
  const [hintAt, setHintAt] = useState(-1);
  const [showNext, setShowNext] = useState(false);
  const [wob, setWob] = useState<Record<number, number>>({});
  const doneW = filled.length === target.length;
  const word = w.word;
  const intro = () => { const l = pipLine("buildStart", { word }); talk(l, "listening", [l]); };

  useEffect(() => { setFilled([]); setMisses(0); intro(); }, [word]); // eslint-disable-line react-hooks/exhaustive-deps

  const hint = () => {
    talk(`${word}... ${w.tiles.map((t) => t.g).join("... ")}`, "pointing", soundItOut(word, w.tiles.map((t) => t.p)));
    setShowNext(true);
    w.tiles.forEach((_, k) => setTimeout(() => setHintAt(k), 900 + k * 900));
    setTimeout(() => setHintAt(-1), 900 + w.tiles.length * 900 + 400);
  };

  const tap = (pi: number) => {
    if (doneW || filled.includes(pi)) return;
    const g = w.tilePool[pi];
    say(phonemeText(w.tiles.find((t) => t.g.toLowerCase() === g)?.p ?? DEFAULT_PHONEMES[g] ?? g));
    if (g === target[filled.length]) {
      sfx("pop");
      setShowNext(false);
      const nf = [...filled, pi];
      setFilled(nf);
      if (nf.length === target.length) {
        celebrate("big");
        record("spelling", misses === 0);
        useProfiles.getState().log("spelling", `Built "${word}"${misses ? " after the sound-by-sound hint" : " on the first try"}`);
        const l = pipLine("buildDone", { word });
        talk(`${l} ${w.tiles.map((t) => t.g).join("... ")}. ${word}!`, "cheering", [l, ...soundItOut(word, w.tiles.map((t) => t.p))]);
      }
    } else {
      sfx("tryAgain");
      setWob({ ...wob, [pi]: (wob[pi] ?? 0) + 1 });
      const m = misses + 1;
      setMisses(m);
      if (m === 1) talk(pipLine("buildHint"), "thinking");
      else if (m === 2) hint();
      else talk("Look for the wiggly one!", "pointing");
    }
  };

  const nextIdx = w.tilePool.findIndex((g, pi) => !filled.includes(pi) && g === target[filled.length]);
  const T = 120 * s;
  const pic = picture(word);
  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 10 * s }}>
      <View style={[styles.row, { gap: 16 * s }]}>
        {target.map((g, k) => {
          const pi = filled[k];
          const has = pi !== undefined;
          const isNext = k === filled.length && !doneW;
          const linked = w.tiles[k].linkId !== undefined;
          return (
            <View key={k} style={{ width: T * Math.max(1, g.length * 0.6), height: T * 1.2, borderRadius: 26 * s, alignItems: "center", justifyContent: "center",
              borderWidth: 4 * s, borderStyle: has || isNext ? "solid" : "dashed",
              borderColor: doneW ? role.success.stroke : hintAt === k ? role.action.stroke : isNext ? role.focus.stroke : has ? role.action.stroke : surface.line,
              backgroundColor: doneW ? role.success.fill : hintAt === k ? role.action.fill : isNext ? role.focus.fill : has ? role.action.fill : surface.card }}>
              {has && <PopIn><Text style={{ fontFamily: font.read, fontSize: 84 * s, color: ink.base }}>{w.tilePool[pi]}</Text></PopIn>}
              {linked && <View style={{ position: "absolute", top: -14 * s, width: "60%", height: 10 * s, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderWidth: 3, borderBottomWidth: 0, borderColor: role.focus.stroke }} />}
            </View>
          );
        })}
        <View style={[styles.card, { width: T * 1.6, height: T * 1.2, borderRadius: 26 * s, alignItems: "center", justifyContent: "center", marginLeft: 20 * s, borderColor: doneW ? role.success.stroke : surface.line, borderWidth: doneW ? 4 : 2 }]}>
          {pic ? <Text style={{ fontSize: 90 * s }}>{pic}</Text> : <MaterialCommunityIcons name="volume-high" size={60 * s} color={role.action.stroke} />}
          {doneW && <Sparkles d={T * 1.6} />}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Hint" onPress={hint}
          style={[styles.circle, { width: 84 * s, height: 84 * s, marginLeft: 16 * s, borderWidth: 4, borderColor: misses ? role.focus.stroke : surface.line, backgroundColor: misses ? role.focus.fill : surface.card }]}>
          <MaterialCommunityIcons name="lightbulb-on-outline" size={44 * s} color={misses ? role.focus.stroke : ink.faint} />
        </Pressable>
      </View>
      <View style={[styles.row, { flexWrap: "wrap", gap: 18 * s, position: "absolute", left: 480 * s, bottom: 40 * s, right: 220 * s }]}>
        {w.tilePool.map((g, pi) => (
          <PopIn key={`${word}-${pi}`} delay={pi * 60}><Tile g={g} used={filled.includes(pi)} wiggle={(misses >= 3 || showNext) && pi === nextIdx} wobbleKey={wob[pi] ?? 0} onPress={() => tap(pi)} size={T} /></PopIn>
        ))}
      </View>
      {doneW && <Confetti count={18} quick />}
      {doneW && <ContinueButton onPress={onDone} />}
    </View>
  );
}

function Tile({ g, used, wiggle, wobbleKey, onPress, size: T }: { g: string; used: boolean; wiggle: boolean; wobbleKey: number; onPress: () => void; size: number }) {
  const [x, wobble] = useWobble();
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } wobble(); }, [wobbleKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wiggle) return; const t = setInterval(wobble, 1200); wobble(); return () => clearInterval(t); }, [wiggle]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={{ transform: [{ translateX: x }], opacity: used ? 0.25 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={g} disabled={used} onPress={onPress}
        style={[styles.card, { minWidth: T, height: T * 1.05, paddingHorizontal: 12, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 4, borderBottomWidth: 10,
          backgroundColor: "#FFF3C4", borderColor: wiggle ? role.action.stroke : "#F2B93B" }]}>
        <Text style={{ fontFamily: font.readBold, fontSize: T * 0.62, color: ink.base }}>{g}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ---------- Heart word card ----------
export function HeartCard({ hw, currentLesson, color, talk, onDone }: { hw: HeartWord; currentLesson: number; color: string; talk: Talk; onDone: () => void }) {
  const s = useScale();
  const [flipped, setFlipped] = useState(false);
  const graduated = typeof hw.becomesDecodableAt === "number" && currentLesson >= hw.becomesDecodableAt;
  const inHeart = (i: number) => !graduated && hw.heartSpans.some(([a, b]) => i >= a && i < b);
  useEffect(() => {
    setFlipped(false);
    if (graduated) talk(`${hw.word}! Now you can sound it out!`, "cheering");
    else talk(`This is a heart word: ${hw.word}. Some of it is tricky, so we learn it by heart. ${heartNote(hw.irregularPhoneme)}`, "pointing",
      [`This is a heart word. ${hw.word}.`, "We know some of these sounds.", "This part is tricky, so we learn it by heart.", hw.word]);
  }, [hw.wordId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 20 * s, paddingRight: 40 * s, gap: 24 * s }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Heart word ${hw.word}`} onPress={() => say(flipped ? hw.practiceSentence : hw.word)}
        style={[styles.card, { borderRadius: 40 * s, minHeight: 360 * s, alignItems: "center", justifyContent: "center", padding: 30 * s }]}>
        {flipped ? (
          <Text style={{ fontFamily: font.read, fontSize: 60 * s, color: ink.base, textAlign: "center" }}>{hw.practiceSentence}</Text>
        ) : (
          <View style={styles.row}>
            {hw.word.split("").map((c, i) => (
              <View key={i} style={{ alignItems: "center" }}>
                <MaterialCommunityIcons name="heart" size={44 * s} color={inHeart(i) ? heart : "transparent"} />
                <Text style={{ fontFamily: font.read, fontSize: 180 * s, lineHeight: 210 * s, color: inHeart(i) ? heart : color }}>{c}</Text>
              </View>
            ))}
          </View>
        )}
      </Pressable>
      <View style={[styles.row, { gap: 16 * s, flexWrap: "wrap" }]}>
        <BigButton label={flipped ? "Show the word" : "Flip it"} icon="rotate-3d-variant" quiet onPress={() => { setFlipped(!flipped); talk(flipped ? hw.word : hw.practiceSentence, "talking"); }} />
        <BigButton label="I read it!" icon="check-bold" r="success" onPress={() => {
          sfx("star"); useProfiles.getState().recordHeartRead(hw.wordId); record("heartWords", true); onDone();
        }} />
      </View>
    </View>
  );
}

// ---------- Game 3: Word Bubbles ----------
export function Bubbles({ cfg, heartWords, talk, onDone }: { cfg: Extract<LessonGame["game3Bubbles"], { kind: "sentence" }>; heartWords: Set<string>; talk: Talk; onDone: () => void }) {
  const s = useScale();
  const pool = useMemo(() => stableShuffle([...cfg.tokens, ...cfg.distractorTokens], cfg.sentence), [cfg]);
  const [filled, setFilled] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [karaoke, setKaraoke] = useState(-1);
  const [wob, setWob] = useState<Record<number, number>>({});
  const done = filled.length === cfg.tokens.length;
  const words = cfg.tokens.map(cleanWord);
  const pics = [...new Set(words.map((w) => picture(w)).filter(Boolean))].slice(0, 4).join(" ");

  useEffect(() => {
    const l = pipLine("sentenceStart");
    talk(`Listen: ${cfg.tokens.join("... ")} ${l}`, "listening", [...cfg.tokens.map((t) => ({ text: t, pauseMs: 250 })), l]);
  }, [cfg.sentence]); // eslint-disable-line react-hooks/exhaustive-deps

  const readAloud = () => {
    say(cfg.sentence);
    cfg.tokens.forEach((_, k) => setTimeout(() => setKaraoke(k), k * 480));
    setTimeout(() => setKaraoke(-1), cfg.tokens.length * 480 + 500);
  };

  const tap = (pi: number) => {
    if (done || filled.includes(pi)) return;
    say(pool[pi]);
    if (cleanWord(pool[pi]) === words[filled.length]) {
      sfx("pop");
      const nf = [...filled, pi];
      setFilled(nf);
      if (nf.length === cfg.tokens.length) {
        celebrate("big");
        record("sentences", misses === 0);
        useProfiles.getState().log("sentences", `Built the sentence "${cfg.sentence}"`);
        talk(`${pipLine("sentenceDone")} ${cfg.sentence}`, "cheering");
        setTimeout(readAloud, 900);
      } else { const l = pipLine("sentenceNext"); talk(l, "listening", [cfg.tokens.slice(0, nf.length).join(" "), l]); }
    } else {
      sfx("tryAgain");
      setMisses(misses + 1);
      setWob({ ...wob, [pi]: (wob[pi] ?? 0) + 1 });
      const l = pipLine("listenAgain");
      talk(`${l} ${cfg.tokens.slice(0, filled.length + 1).join("... ")}`, "thinking", [l, ...cfg.tokens.slice(0, filled.length + 1).map((t) => ({ text: t, pauseMs: 250 }))]);
    }
  };

  const H = 96 * s;
  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingRight: 40 * s, gap: 26 * s }}>
      <View style={[styles.card, { height: 170 * s, borderRadius: 32 * s, alignItems: "center", justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 50 * s }]}>
        <Text style={{ fontSize: 100 * s }}>{pics || "📖"}</Text>
      </View>
      <View style={[styles.row, { flexWrap: "wrap", gap: 14 * s }]}>
        {cfg.tokens.map((t, k) => {
          const has = k < filled.length;
          const isNext = k === filled.length;
          return (
            <Pressable key={k} accessibilityRole="button" accessibilityLabel={has ? t : "empty"} onPress={() => has && say(t)}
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
      {!done ? (
        <View style={[styles.row, { flexWrap: "wrap", gap: 16 * s, marginTop: 30 * s }]}>
          {pool.map((t, pi) => (
            <PopIn key={`${cfg.sentence}-${pi}`} delay={pi * 60}><Tile g={t} used={filled.includes(pi)} wiggle={false} wobbleKey={wob[pi] ?? 0} onPress={() => tap(pi)} size={H} /></PopIn>
          ))}
        </View>
      ) : (
        <View style={[styles.row, { gap: 16 * s, marginTop: 20 * s, flexWrap: "wrap" }]}>
          <BigButton label="Read it to me" icon="volume-high" onPress={readAloud} />
          <BigButton label="I read it!" icon="check-bold" r="success" onPress={() => { sfx("star"); onDone(); }} />
        </View>
      )}
      {done && <Confetti count={18} quick />}
    </View>
  );
}

// ---------- Lesson 1: picture tap ----------
export function PictureTap({ cfg, phoneme, talk, onDone }: { cfg: Extract<LessonGame["game3Bubbles"], { kind: "pictureTap" }>; phoneme: string; talk: Talk; onDone: () => void }) {
  const s = useScale();
  const items = useMemo(() => stableShuffle([...cfg.matches, ...cfg.nonMatches], "pt"), [cfg]);
  const [found, setFound] = useState<string[]>([]);
  const [wob, setWob] = useState<Record<string, number>>({});
  const sound = phonemeText(phoneme);
  const all = found.length === cfg.matches.length;
  useEffect(() => { talk(`Tap everything that starts with ${sound}!`, "listening"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { flexWrap: "wrap", gap: 26 * s, paddingLeft: 480 * s, paddingRight: 40 * s, paddingTop: 30 * s }]}>
        {items.map((w, k) => (
          <ChoiceCard key={w} order={k} label={w} w={210 * s} h={230 * s} wobbleKey={wob[w] ?? 0}
            state={found.includes(w) ? "correct" : all ? "faded" : "rest"}
            onPress={() => {
              if (found.includes(w) || all) return;
              if (cfg.matches.includes(w)) {
                const nf = [...found, w]; setFound(nf);
                const last = nf.length === cfg.matches.length;
                celebrate(last ? "big" : "small"); record("letterSounds", true);
                const praise = pipLine("praise");
                talk(last ? `${praise} ${cfg.matches.join(", ")}. They all start with ${sound}!` : `${praise} ${w} starts with ${sound}!`, "cheering");
              } else {
                sfx("tryAgain"); setWob({ ...wob, [w]: (wob[w] ?? 0) + 1 });
                talk(`That's ${w}. Listen for ${sound}.`, "thinking");
              }
            }}>
            <Text style={{ fontSize: 110 * s }}>{picture(w) ?? "❓"}</Text>
          </ChoiceCard>
        ))}
      </View>
      {all && <ContinueButton onPress={onDone} />}
    </View>
  );
}

export { Tracer } from "./Tracer";
export const mouthCueFor = (p: string) => PHONEME_INFO[p]?.mouthCue;
export { gold };
