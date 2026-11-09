import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, Text, View, type GestureResponderEvent, type ViewStyle } from "react-native";
import Svg, { Circle, Line, Path, Polygon, Text as SvgText } from "react-native-svg";
import { phonemeText, say, sfx, soundItOut } from "../lib/audio/audio";
import { cleanWord, picture } from "../lib/curriculum/data";
import { DEFAULT_PHONEMES, PHONEME_INFO } from "../lib/curriculum/phonemes";
import { segment } from "../lib/curriculum/segment";
import { STROKES, toleranceFor, type Pt } from "../lib/curriculum/strokes";
import { logAttempt } from "../store/events";
import { useProfiles, type Skill } from "../store/profiles";
import { font, gold, heart, ink, readingSize, role, surface } from "../theme/tokens";
import type { BlendRound, BuildWord, HeartWord, LessonGame, SoundRound } from "../types/curriculum";
import { BigButton, CheckBadge, ContinueButton, Sparkles, styles, usePop, useScale, useWobble, type PipMood } from "./kit";

export type Talk = (line: string, mood?: PipMood, speech?: (string | { text: string; pauseMs?: number })[]) => void;

const PRAISE = ["You got it!", "Yes!", "Super listening!", "Wow, great job!", "You're a reading star!"];
const TRY = ["So close! Let's listen again.", "Hmm, let's try that one more time.", "Good try! Listen again."];
const pick = (a: string[], i: number) => a[i % a.length];
const hash = (str: string) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
/** Deterministic Fisher-Yates seeded from a string (same lesson, same order). */
const stableShuffle = <T,>(arr: T[], seed: string) => {
  let x = hash(seed) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  const b = [...arr];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const record = (skill: Skill, firstTry: boolean) => useProfiles.getState().recordItem(skill, firstTry);
/** "e → /ŭ/ (expected /ĕ/)" → "e says uh". */
const heartNote = (t: string) => {
  const m = t.match(/^(\S+)\s*→\s*(\/[^/]+\/)/);
  return m ? `${m[1]} says ${phonemeText(m[2])}.` : t.split("(")[0];
};
// Web only: a mouse drag over the stroke labels starts a text selection, which cancels the trace.
const noSelect = { userSelect: "none", WebkitUserSelect: "none", touchAction: "none" } as unknown as ViewStyle;

/** Split digraphs show as "a‿e" so kids never see an underscore. */
const displayG = (g: string) => g.replace(/^_/, "").replace(/_/, "‿");

// ---------- shared choice card ----------
type CardState = "rest" | "correct" | "faded" | "glow";
function ChoiceCard({ state, onPress, children, w, h, label, wobbleKey }: { state: CardState; onPress: () => void; children: React.ReactNode; w: number; h: number; label: string; wobbleKey: number }) {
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
  const pop = usePop();
  return (
    <Animated.View style={{ transform: [{ translateX: x }, { scale: pop }], opacity: state === "faded" ? 0.4 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        style={[styles.card, { width: w, height: h, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: state === "rest" && !flash ? 4 : 6, borderBottomWidth: 10, borderColor: bc,
          backgroundColor: state === "correct" ? "#EAFBEA" : state === "glow" ? "#EAF2FF" : "#FFFFFF" }]}>
        {children}
      </Pressable>
      {state === "correct" && <><CheckBadge d={Math.min(w, h) * 0.24} /><Sparkles d={w} /></>}
    </Animated.View>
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
      sfx("correct");
      setSolved(true);
      record(round.kind === "sound" ? "letterSounds" : "blending", misses === 0);
      logAttempt({ activity: round.kind === "sound" ? "letterSounds" : "pictureMatch", target: answer, targetKind: round.kind === "sound" ? "grapheme" : "word", correct: true, attempt: misses + 1 });
      talk(round.kind === "sound" ? pick(PRAISE, i) : `${pick(PRAISE, i)} That's ${round.r.target}!`, "cheering");
      if (i === rounds.length - 1) useProfiles.getState().log("letterSounds", `Hear It: ${misses === 0 ? "first try" : "after a little help"} on ${answer}`);
    } else {
      sfx("tryAgain");
      setWob({ ...wob, [o]: (wob[o] ?? 0) + 1 });
      logAttempt({ activity: round.kind === "sound" ? "letterSounds" : "pictureMatch", target: answer, targetKind: round.kind === "sound" ? "grapheme" : "word", correct: false, attempt: misses + 1 });
      setMisses(misses + 1);
      if (round.kind === "sound") {
        const op = DEFAULT_PHONEMES[o] ?? `/${o}/`;
        talk(`Hmm, that one says ${phonemeText(op)}. Listen again: ${phonemeText(round.r.phoneme)}.`, "thinking");
      } else talk(`${pick(TRY, misses)} ${round.r.target}.`, "thinking");
    }
  };

  const w = (round.kind === "sound" ? 220 : 240) * s;
  const allPics = round.kind === "blend" && options.every((o) => picture(o));
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { flexWrap: "wrap", gap: 32 * s, paddingLeft: 480 * s, paddingRight: 40 * s, paddingTop: 40 * s }]}>
        {options.map((o) => {
          const state: CardState = solved ? (o === answer ? "correct" : "faded") : misses >= 2 && o === answer ? "glow" : "rest";
          return (
            <ChoiceCard key={o} label={o} state={state} w={w} h={round.kind === "sound" ? w * 1.15 : w * 1.1} wobbleKey={wob[o] ?? 0}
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

// ---------- Game 2a: Trace ----------
export function Tracer({ letter, color, talk, onDone, ageBand }: { letter: string; color: string; talk: Talk; onDone: () => void; ageBand: number | null }) {
  const s = useScale();
  const B = 460 * s;
  const strokes = STROKES[letter] ?? STROKES.a;
  const tol = toleranceFor(ageBand);
  const [strokeIdx, setStrokeIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [inkLines, setInkLines] = useState<Pt[][]>([]);
  const [off, setOff] = useState(false);
  const [done, setDone] = useState(false);
  const cur = useRef<Pt[]>([]);
  const st = useRef({ strokeIdx: 0, progress: 0 });

  const totalPts = strokes.reduce((a, x) => a + x.length, 0);
  const donePts = strokes.slice(0, strokeIdx).reduce((a, x) => a + x.length, 0) + progress;

  useEffect(() => {
    talk(`Let's trace ${letter}! Start at the green dot and follow the arrow.`, "pointing");
  }, [letter]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => { st.current = { strokeIdx: 0, progress: 0 }; setStrokeIdx(0); setProgress(0); setInkLines([]); cur.current = []; setDone(false); };

  const finish = () => {
    setDone(true);
    sfx("correct");
    record("handwriting", true);
    logAttempt({ activity: "tracing", target: letter, targetKind: "grapheme", correct: true, attempt: 1 });
    talk(`You traced ${letter}!`, "cheering");
  };

  const lastU = useRef<Pt | null>(null);
  const boxRef = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const measure = () => boxRef.current?.measureInWindow((x: number, y: number) => { origin.current = { x, y }; });
  // Interpolate between pointer samples so fast trackpad drags still follow the path.
  const move = (e: GestureResponderEvent, grant = false) => {
    if (done) return;
    // Use page coordinates against the box's measured origin: locationX is relative to whichever
    // child (start dot, label) is under the pointer, which breaks mouse/trackpad input on web.
    const o = origin.current;
    const u: Pt = [((e.nativeEvent.pageX - o.x) / B) * 100, ((e.nativeEvent.pageY - o.y) / B) * 100];
    const from = grant ? null : lastU.current;
    lastU.current = u;
    if (!from) { step(u); return; }
    const n = Math.max(1, Math.ceil(Math.hypot(u[0] - from[0], u[1] - from[1]) / 1.5));
    for (let k = 1; k <= n; k++) step([from[0] + ((u[0] - from[0]) * k) / n, from[1] + ((u[1] - from[1]) * k) / n]);
  };

  const step = (u: Pt) => {
    const pts = strokes[st.current.strokeIdx];
    if (!pts) return;
    const p0 = st.current.progress;
    let best = -1;
    let bestD = Infinity;
    for (let j = Math.max(0, p0 - 3); j <= Math.min(pts.length - 1, p0 + 10); j++) {
      const d = Math.hypot(pts[j][0] - u[0], pts[j][1] - u[1]);
      if (d < bestD) { bestD = d; best = j; }
    }
    if (bestD > tol) { setOff(true); return; }
    setOff(false);
    cur.current = [...cur.current, u];
    const np = Math.max(p0, best);
    st.current.progress = np;
    setProgress(np);
    setInkLines((prev) => [...prev.slice(0, st.current.strokeIdx), cur.current]);
    if (np >= (pts.length - 1) * 0.85) {
      sfx("pop");
      const ni = st.current.strokeIdx + 1;
      st.current = { strokeIdx: ni, progress: 0 };
      cur.current = [];
      setStrokeIdx(ni);
      setProgress(0);
      if (ni >= strokes.length) finish();
      else talk("Great! Now the next line.", "cheering");
    }
  };

  const pathOf = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const curPts = strokes[strokeIdx];
  const arrowAt = curPts ? Math.min(progress + 6, curPts.length - 1) : 0;
  const arrow = curPts && (() => {
    const a = curPts[Math.max(0, arrowAt - 1)];
    const b = curPts[arrowAt];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = (k: number, r: number): string => `${b[0] + Math.cos(ang + k) * r},${b[1] + Math.sin(ang + k) * r}`;
    return `${c(0, 4)} ${c(2.5, 4)} ${c(-2.5, 4)}`;
  })();

  return (
    <View style={{ flex: 1, flexDirection: "row", paddingLeft: 480 * s, paddingTop: 10 * s, gap: 32 * s }}>
      <View
        ref={boxRef} onLayout={measure}
        style={[styles.card, noSelect, { width: B, height: B, borderRadius: 40 * s }]}
        onStartShouldSetResponder={() => { measure(); return true; }} onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => move(e, true)} onResponderMove={(e) => move(e)} onResponderRelease={() => { cur.current = []; lastU.current = null; }}
      >
        <Svg width={B} height={B} viewBox="0 0 100 100" pointerEvents="none">
          <Line x1={6} y1={20} x2={94} y2={20} stroke={surface.line} strokeWidth={0.6} />
          <Line x1={6} y1={45} x2={94} y2={45} stroke={surface.line} strokeWidth={0.6} strokeDasharray="2 2" />
          <Line x1={6} y1={80} x2={94} y2={80} stroke={surface.line} strokeWidth={0.9} />
          {strokes.map((pts, k) => (
            <Path key={`band${k}`} d={pathOf(pts)} stroke={k === strokeIdx ? (off ? role.focus.fill : role.action.fill) : "transparent"} strokeWidth={tol * 2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          {strokes.map((pts, k) => (
            <Path key={`s${k}`} d={pathOf(pts)} stroke={k < strokeIdx || done ? color : "#DDD5C6"} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          {inkLines.map((pts, k) => pts.length > 1 && (
            <Path key={`i${k}`} d={pathOf(pts)} stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          {!done && curPts && arrow && <Polygon points={arrow} fill="#3A3950" />}
          {!done && strokes.map((pts, k) => k >= strokeIdx && (
            <Circle key={`d${k}`} cx={pts[0][0]} cy={pts[0][1]} r={4.2} fill={k === strokeIdx ? role.success.stroke : surface.card} stroke={k === strokeIdx ? "#fff" : surface.line} strokeWidth={0.8} />
          ))}
          {!done && strokes.map((pts, k) => k >= strokeIdx && (
            <SvgText key={`n${k}`} x={pts[0][0]} y={pts[0][1] + 1.6} fontSize={4.5} fontWeight="bold" fill={k === strokeIdx ? "#fff" : ink.soft} textAnchor="middle">{k + 1}</SvgText>
          ))}
        </Svg>
        {done && <Sparkles d={B} />}
      </View>
      <View style={{ gap: 20 * s }}>
        <BigButton label="Hear it" icon="volume-high" onPress={() => say(letter, phonemeText(DEFAULT_PHONEMES[letter] ?? ""))} />
        <BigButton label="Clear" icon="eraser" quiet onPress={reset} />
        <BigButton label="Done" icon="check-bold" r="success" disabled={!done && donePts / totalPts < 0.6} onPress={() => { if (!done) finish(); }} />
      </View>
      {done && <ContinueButton onPress={onDone} />}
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
  const intro = () => talk(`Build ${word}!`, "listening", [`Build ${word}!`]);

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
        sfx("correct");
        record("spelling", misses === 0);
        logAttempt({ activity: "wordBuilder", target: word, targetKind: "word", correct: misses === 0, attempt: 1 });
        useProfiles.getState().log("spelling", `Built "${word}"${misses ? " after the sound-by-sound hint" : " on the first try"}`);
        talk(`You built ${word}! ${w.tiles.map((t) => t.g).join("... ")}. ${word}!`, "cheering", soundItOut(word, w.tiles.map((t) => t.p)));
      }
    } else {
      sfx("tryAgain");
      setWob({ ...wob, [pi]: (wob[pi] ?? 0) + 1 });
      const m = misses + 1;
      setMisses(m);
      if (m === 1) talk("So close! Tap the light bulb if you want help.", "thinking");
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
              {has && <Text style={{ fontFamily: font.read, fontSize: 84 * s, color: ink.base }}>{w.tilePool[pi]}</Text>}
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
          <Tile key={pi} g={g} used={filled.includes(pi)} wiggle={(misses >= 3 || showNext) && pi === nextIdx} wobbleKey={wob[pi] ?? 0} onPress={() => tap(pi)} size={T} />
        ))}
      </View>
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
          sfx("star"); useProfiles.getState().recordHeartRead(hw.wordId); record("heartWords", true); logAttempt({ activity: "heartWord", target: hw.word, targetKind: "word", correct: true, attempt: 1 }); onDone();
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
    talk(`Listen: ${cfg.tokens.join("... ")} Build the sentence!`, "listening", [...cfg.tokens.map((t) => ({ text: t, pauseMs: 250 })), "Build the sentence!"]);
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
        sfx("correct");
        record("sentences", misses === 0);
        logAttempt({ activity: "sentenceBuilder", target: cfg.sentence, targetKind: "sentence", correct: misses === 0, attempt: 1 });
        useProfiles.getState().log("sentences", `Built the sentence "${cfg.sentence}"`);
        talk(`You built it! ${cfg.sentence}`, "cheering");
        setTimeout(readAloud, 900);
      } else talk("What comes next?", "listening", [cfg.tokens.slice(0, nf.length).join(" "), "What comes next?"]);
    } else {
      sfx("tryAgain");
      setMisses(misses + 1);
      setWob({ ...wob, [pi]: (wob[pi] ?? 0) + 1 });
      talk(`So close! Listen: ${cfg.tokens.slice(0, filled.length + 1).join("... ")}`, "thinking", cfg.tokens.slice(0, filled.length + 1).map((t) => ({ text: t, pauseMs: 250 })));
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
              {has && <Text style={{ fontFamily: font.read, fontSize: 60 * s, color: ink.base }}>{t}</Text>}
              {has && heartWords.has(cleanWord(t)) && <View style={{ position: "absolute", top: -12 * s, right: -8 * s }}><MaterialCommunityIcons name="heart" size={28 * s} color={heart} /></View>}
            </Pressable>
          );
        })}
      </View>
      {!done ? (
        <View style={[styles.row, { flexWrap: "wrap", gap: 16 * s, marginTop: 30 * s }]}>
          {pool.map((t, pi) => (
            <Tile key={pi} g={t} used={filled.includes(pi)} wiggle={false} wobbleKey={wob[pi] ?? 0} onPress={() => tap(pi)} size={H} />
          ))}
        </View>
      ) : (
        <View style={[styles.row, { gap: 16 * s, marginTop: 20 * s, flexWrap: "wrap" }]}>
          <BigButton label="Read it to me" icon="volume-high" onPress={readAloud} />
          <BigButton label="I read it!" icon="check-bold" r="success" onPress={() => { sfx("star"); onDone(); }} />
        </View>
      )}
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
        {items.map((w) => (
          <ChoiceCard key={w} label={w} w={210 * s} h={230 * s} wobbleKey={wob[w] ?? 0}
            state={found.includes(w) ? "correct" : all ? "faded" : "rest"}
            onPress={() => {
              if (found.includes(w) || all) return;
              if (cfg.matches.includes(w)) {
                sfx("correct"); record("letterSounds", true); logAttempt({ activity: "pictureMatch", target: w, targetKind: "word", correct: true, attempt: 1 });
                const nf = [...found, w]; setFound(nf);
                talk(nf.length === cfg.matches.length ? `Yes! ${cfg.matches.join(", ")}. They all start with ${sound}!` : `Yes! ${w} starts with ${sound}!`, "cheering");
              } else {
                sfx("tryAgain"); setWob({ ...wob, [w]: (wob[w] ?? 0) + 1 });
                logAttempt({ activity: "pictureMatch", target: w, targetKind: "word", correct: false, attempt: 1 });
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

export const mouthCueFor = (p: string) => PHONEME_INFO[p]?.mouthCue;
export { gold };
