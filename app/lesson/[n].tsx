import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { BuildIt, Bubbles, HearIt, HeartCard, PictureTap, Tracer, mouthCueFor, type Talk } from "../../src/components/games";
import { AvatarBadge, BigButton, Confetti, RoundButton, ContinueButton, GameChip, IconSquare, Pip, Screen, StarRow, TopBar, styles, tierShortName, useScale, type IconName, type PipMood } from "../../src/components/kit";
import { isSpeaking, phonemeText, say, sfx, stopAll } from "../../src/lib/audio/audio";
import { STROKES } from "../../src/lib/curriculum/strokes";
import { HEART_WORDS, game, heartWordsFor, lesson, picture } from "../../src/lib/curriculum/data";
import { TIERS, completesTier, tierForLesson } from "../../src/lib/progression/xp";
import { LINES } from "../../src/content/lines";
import { endSession, markPrompt, startSession } from "../../src/store/events";
import { useActive, useProfiles, type GameKey } from "../../src/store/profiles";
import { font, ink, paper, type Role } from "../../src/theme/tokens";
import { LESSON } from "../../src/config/learning";
import { planLesson } from "../../src/lib/progression/lessonPlan";
import { MaterialCommunityIcons } from "@expo/vector-icons";

type Step =
  | { kind: "intro" } | { kind: "hear" } | { kind: "trace"; letter: string } | { kind: "build"; i: number }
  | { kind: "heart"; i: number } | { kind: "bubbles" } | { kind: "done" };

const CHIP: Record<Step["kind"], [IconName, Role]> = {
  intro: ["star-four-points", "action"], hear: ["ear-hearing", "sound"], trace: ["pencil", "action"], build: ["puzzle", "focus"],
  heart: ["heart", "sound"], bubbles: ["chat-processing", "success"], done: ["star", "focus"],
};

export default function LessonScreen() {
  const { n } = useLocalSearchParams<{ n: string }>();
  const num = Math.min(Math.max(Number(n) || 1, 1), 128);
  const p = useActive();
  const s = useScale();
  const l = lesson(num);
  const cfg = game(num);
  const tier = tierForLesson(num);
  const hearts = heartWordsFor(num);
  const knownHearts = useMemo(() => new Set(HEART_WORDS.filter((h) => h.lessonIntroduced <= num).map((h) => h.word.toLowerCase())), [num]);

  // Kept short on purpose: teachers saw kids tire out with many games in a row.
  // Warm-up -> practice -> check, sized by LESSON in src/config/learning.ts.
  const plan = useMemo(() => planLesson({
    traceLetters: cfg.game2TraceBuild.traceLetters.filter((c) => STROKES[c]), buildCount: cfg.game2TraceBuild.buildWords.length, heartCount: hearts.length,
  }), [cfg, hearts]);
  const steps: Step[] = useMemo(() => [{ kind: "intro" }, ...plan, { kind: "done" }], [plan]);

  const [idx, setIdx] = useState(0);
  const [pip, setPip] = useState<{ line: string; mood: PipMood }>({ line: "", mood: "talking" });
  const lastSpeech = useRef<(string | { text: string; pauseMs?: number })[]>([]);
  const step = steps[idx];

  const talk: Talk = (line, mood = "talking", speech) => {
    if (mood === "listening") markPrompt();
    setPip({ line, mood });
    lastSpeech.current = speech ?? [line];
    say(...lastSpeech.current);
  };

  // One session per play-through. Leaving early ends it as not completed.
  useEffect(() => { startSession(num); return () => { endSession(false); stopAll(); }; }, [num]);

  // If a child stops touching the screen for a while, Pip repeats the instruction.
  useEffect(() => {
    if (Platform.OS !== "web" || step.kind === "done") return;
    const w = globalThis as unknown as { addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void };
    let t: ReturnType<typeof setTimeout>;
    const arm = () => { clearTimeout(t); t = setTimeout(() => { if (!isSpeaking()) say(...lastSpeech.current); arm(); }, 12000); };
    w.addEventListener("pointerdown", arm);
    arm();
    return () => { clearTimeout(t); w.removeEventListener("pointerdown", arm); };
  }, [step.kind]);

  const complete = (g: GameKey) => useProfiles.getState().completeGame(num, g);
  const next = () => {
    const cur = steps[idx];
    const nx = steps[idx + 1];
    if (cur.kind === "hear") complete("hearIt");
    if ((cur.kind === "trace" || cur.kind === "build") && nx.kind !== "trace" && nx.kind !== "build") complete("trace");
    if (cur.kind === "bubbles") {
      complete("bubbles");
      const already = p?.completed.includes(num) ?? false;
      useProfiles.getState().completeLesson(num);
      endSession(true);
      if (!already && completesTier(num) && num < 128) { router.replace(`/levelup/${tier.level + 1}`); return; }
    }
    if (nx && cur.kind !== "intro") sfx("star"); // every finished activity earns a little star sound
    setIdx(idx + 1);
  };

  useEffect(() => {
    if (step.kind === "intro") {
      const g = l.targetGraphemes[0];
      const ph = phonemeText(l.phoneme);
      const cue = mouthCueFor(l.phoneme);
      if (g) talk(`${LINES.thisLetterSays} ${ph}! ${cue ?? ""}`, "pointing", [LINES.thisLetterSays, ph, ph, ...(cue ? [cue] : [])].map((t) => ({ text: t, pauseMs: 200 })));
      else talk(LINES.wordsToday, "waving");
    }
    if (step.kind === "done") {
      sfx("levelUp");
      const nextTier = TIERS[tier.level];
      const left = tier.endingLesson - num;
      talk(nextTier && left > 0 ? `${LINES.youDidIt} ${LINES.moreToFriend}` : LINES.youDidIt, "cheering", nextTier && left > 0 ? [LINES.youDidIt, LINES.moreToFriend] : [LINES.youDidIt]);
    }
  }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <Redirect href="/" />;
  const gameIdx = step.kind === "done" ? plan.length : Math.max(0, idx - 1);
  const [icon, r] = CHIP[step.kind];
  const examples = (l.soundOnly ? l.exampleWords : l.decodableWords).filter((w) => picture(w)).slice(0, 3);

  return (
    <Screen glow={step.kind === "done"}>
      <TopBar
        left={<>
          <IconSquare icon="home-outline" label="Back to the path. Your stars are saved!" onPress={() => { stopAll(); router.replace("/home"); }} />
          {step.kind !== "done" && <><GameChip icon={icon} r={r} /><View style={{ marginLeft: 16 * s }}><StarRow filled={(p.stars[num] ?? []).length} /></View></>}
        </>}
        center={step.kind !== "done" ? <View style={[styles.row, { gap: 6 * s, backgroundColor: paper.card, padding: 8 * s, borderRadius: 999, borderWidth: 3, borderColor: paper.ink }]}>
          {plan.map((_, k) => (
            <View key={k} style={[styles.circle, { width: 64 * s, height: 30 * s, borderWidth: 2.5, borderColor: k <= gameIdx ? paper.ink : paper.line, backgroundColor: k < gameIdx ? paper.leaf : k === gameIdx ? paper.mustard : paper.card }]}>
              {k < gameIdx && <MaterialCommunityIcons name="star" size={20 * s} color={paper.ink} />}
              {k === gameIdx && <MaterialCommunityIcons name="egg" size={18 * s} color={paper.ink} />}
            </View>
          ))}
        </View> : undefined}
        onSpeak={() => say(...lastSpeech.current)}
      />

      {step.kind === "intro" && (
        <View style={{ flex: 1 }}>
          <View style={[styles.row, { paddingLeft: 480 * s, paddingTop: 20 * s, gap: 40 * s }]}>
            <View style={[styles.card, { borderRadius: 40 * s, minWidth: 380 * s, height: 380 * s, alignItems: "center", justifyContent: "center", paddingHorizontal: 30 * s }]}>
              <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: font.read, fontSize: (l.targetGraphemes[0] ? 220 : 64) * s, color: tier.themeColor }}>
                {l.targetGraphemes.length ? l.targetGraphemes.map((g) => g.replace(/^_/, "").replace(/_/, "‿")).join(" ") : (l.decodableWords[0] ?? "📖")}
              </Text>
              {mouthCueFor(l.phoneme) && <Text style={{ fontFamily: font.ui, fontSize: 22 * s, color: ink.soft }}>👄 {mouthCueFor(l.phoneme)}</Text>}
            </View>
            <View style={{ gap: 16 * s }}>
              {examples.map((w) => <BigButton key={w} label={`${picture(w)}  ${w}`} quiet onPress={() => say(w)} />)}
            </View>
          </View>
          <ContinueButton onPress={next} />
        </View>
      )}
      {step.kind === "hear" && <HearIt cfg={cfg} talk={talk} onDone={next} limit={LESSON.warmupRounds} />}
      {step.kind === "trace" && <Tracer key={`${idx}`} letter={step.letter} color={tier.themeColor} ageBand={p.ageBand} talk={talk} onDone={next} />}
      {step.kind === "build" && <BuildIt key={`${idx}`} w={cfg.game2TraceBuild.buildWords[step.i]} talk={talk} onDone={next} />}
      {step.kind === "heart" && <HeartCard key={`${idx}`} hw={hearts[step.i]} currentLesson={p.currentLesson} color={tier.themeColor} talk={talk} onDone={next} />}
      {step.kind === "bubbles" && (cfg.game3Bubbles.kind === "sentence"
        ? <Bubbles cfg={cfg.game3Bubbles} heartWords={knownHearts} talk={talk} onDone={next} />
        : <PictureTap cfg={cfg.game3Bubbles} phoneme={l.phoneme} talk={talk} onDone={next} />)}
      {step.kind === "done" && (
        <View style={{ flex: 1, paddingLeft: 480 * s, gap: 40 * s, paddingTop: 20 * s }}>
          <Confetti />
          <StarRow filled={3} big />
          <View style={[styles.row, { gap: 20 * s }]}>
            <AvatarBadge level={tier.level} size={150 * s} bob />
            {TIERS[tier.level] && <AvatarBadge level={tier.level + 1} size={120 * s} silhouette />}
          </View>
          <View style={[styles.row, { gap: 34 * s, alignItems: "flex-end" }]}>
            <RoundButton icon="restart" label="Again" r="action" d={110} onPress={() => { startSession(num); setIdx(0); }} />
            <RoundButton icon="sticker-emoji" label="Stickers" r="sound" d={110} onPress={() => router.replace("/sounds")} />
            <RoundButton icon="home" label="Go on!" r="success" d={170} hint={4000} onPress={() => router.replace("/home")} />
          </View>
        </View>
      )}
      <Pip line={pip.line} mood={pip.mood} speak={() => say(...lastSpeech.current)} />
    </Screen>
  );
}
