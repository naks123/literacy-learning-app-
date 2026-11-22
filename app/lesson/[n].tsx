import { Redirect, router, useLocalSearchParams } from "expo-router";
import { TapCue } from "../../src/components/cues";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  BlendRoundGame, BubblesGame, BuildItGame, HeartCheckGame, IntroStep, PictureTapGame, ReadItGame, ReviewGame, SoundRoundGame, Tracer, type Talk,
} from "../../src/components/games";
import { speak, stopSpeaking, sfx, type Line } from "../../src/components/games/audio";
import { AvatarBadge, Confetti, GameChip, IconSquare, Pip, Screen, Squish, StarRow, TopBar, styles, useScale, type IconName, type PipMood } from "../../src/components/kit";
import { pipLine } from "../../src/lib/copy/pip";
import { HEART_WORDS, lesson } from "../../src/lib/curriculum/data";
import { DEFAULT_PHONEMES } from "../../src/lib/curriculum/phonemes";
import { firstTryPct, type LessonOutcome } from "../../src/lib/progression/mastery";
import {
  buildLessonPlan, canResume, isScored, pennantOf, resumePoint, resumeRun, skillOf, targetPhonemes, type LessonPlan, type PlanStep, type StepKind,
} from "../../src/lib/progression/lessonPlan";
import { TIERS, completesTier, tierForLesson } from "../../src/lib/progression/xp";
import { useActive, useProfiles, type GameKey, type Profile } from "../../src/store/profiles";
import { candy, type Role } from "../../src/theme/tokens";

const CHIP: Record<StepKind, [IconName, Role]> = {
  intro: ["star-four-points", "action"], review: ["refresh", "success"], sound: ["ear-hearing", "sound"], blend: ["ear-hearing", "sound"],
  read: ["book-open-variant", "focus"], trace: ["pencil", "action"], build: ["puzzle", "focus"], heart: ["heart", "sound"],
  sentence: ["chat-processing", "success"], pictureTap: ["image-multiple", "success"], done: ["star", "focus"],
};
/** Legacy per-lesson pennant record (Listen, Read and Write, Sentence). */
const PENNANT_GAME: GameKey[] = ["hearIt", "trace", "bubbles"];

interface Run { plan: LessonPlan; idx: number; id: number }

/**
 * A big round icon button for a pre-reader's choice (resume, done). Pip names each one by its icon
 * ("the arrow", "the circle", "the house"), so the icon carries the meaning; the label is for
 * screen readers. TODO(WS2): swap for KidButton when the kit lands.
 */
function KidChoice({ label, icon, r, onPress }: { label: string; icon: IconName; r: Role; onPress: () => void }) {
  const s = useScale();
  const d = 150 * s;
  return (
    <Squish label={label} onPress={onPress}
      style={[styles.circle, { width: d, height: d, backgroundColor: candy[r], borderWidth: 4, borderBottomWidth: 12 * s, borderColor: "rgba(0,0,0,0.22)" }]}>
      <MaterialCommunityIcons name={icon} size={d * 0.55} color="#fff" />
    </Squish>
  );
}

export default function LessonScreen() {
  const { n } = useLocalSearchParams<{ n: string }>();
  const num = Math.min(Math.max(Number(n) || 1, 1), 128);
  const p = useActive();
  const s = useScale();
  const tier = tierForLesson(num);
  const [run, setRun] = useState<Run | null>(null);
  const [asking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<(LessonOutcome & { levelUp: boolean }) | null>(null);
  const [pip, setPip] = useState<{ line: string; mood: PipMood }>({ line: "", mood: "talking" });
  const lastSpeech = useRef<Line[]>([]);
  const results = useRef<Record<string, boolean>>({});
  const runs = useRef(0);

  const talk: Talk = (line, mood = "talking", speech) => {
    if (line) setPip({ line, mood });
    lastSpeech.current = speech ?? [line];
    speak(...lastSpeech.current);
  };
  const me = (): Profile | null => { const st = useProfiles.getState(); return st.profiles.find((x) => x.id === st.activeId) ?? null; };
  const saveResume = (plan: LessonPlan, idx: number) => useProfiles.getState().setResume(resumePoint(plan, idx, results.current));

  /** A fresh run: the review clock ticks and the plan is fixed for the whole run. */
  const startFresh = () => {
    const prof = me();
    if (!prof) return;
    const plan = buildLessonPlan(num, { ...prof, sessions: prof.sessions + 1 });
    const st = useProfiles.getState();
    st.beginLesson(num);
    if (plan.trimmedHearts.length) st.deferItems(plan.trimmedHearts, num);
    results.current = {};
    setOutcome(null);
    setAsking(false);
    setRun({ plan, idx: 0, id: ++runs.current });
    saveResume(plan, 0);
  };
  /** Pick up exactly where the child left off: same plan, same answers so far. */
  const keepGoing = () => {
    const prof = me();
    const r = prof ? resumeRun(num, prof) : null;
    if (!r) { startFresh(); return; }
    results.current = r.results;
    setAsking(false);
    setRun({ plan: r.plan, idx: r.idx, id: ++runs.current });
  };

  useEffect(() => {
    const prof = me();
    if (!prof) return;
    if (canResume(num, prof)) {
      setAsking(true);
      talk(pipLine("resumeAsk"), "waving");
    } else startFresh();
    return () => stopSpeaking();
  }, [num]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <Redirect href="/" />;

  const step = run ? run.plan.steps[run.idx] : null;

  const onResult = (st: PlanStep) => (firstTry: boolean) => {
    if (st.key in results.current) return; // one answer per step: the first one
    results.current[st.key] = firstTry;
    useProfiles.getState().recordItem(skillOf(st), firstTry, st.itemId, isScored(st) ? num : undefined);
  };

  const finish = (plan: LessonPlan) => {
    const scored = plan.steps.filter((x) => isScored(x) && x.key in results.current);
    const pct = firstTryPct(scored.map((x) => ({ firstTry: results.current[x.key], isNew: true })));
    const missed = scored.filter((x) => results.current[x.key] === false && x.itemId).map((x) => x.itemId!);
    const already = me()?.completed.includes(num) ?? false;
    const out = useProfiles.getState().finishAttempt(num, pct, missed);
    setOutcome({ ...out, levelUp: out.advance && !already && completesTier(num) && num < 128 });
    sfx("levelUp");
    const l = pipLine(out.advance ? "lessonDone" : "againNextTime");
    talk(l, "cheering", [{ text: l }, { text: pipLine("doneChoices") }]);
  };

  const next = () => {
    if (!run || !step) return;
    const nx = run.plan.steps[run.idx + 1];
    if (!nx) return;
    const a = pennantOf(step.kind);
    const b = pennantOf(nx.kind);
    if (b > a && step.kind !== "intro") {
      sfx("star");
      for (let k = a; k < Math.min(b, 3); k++) useProfiles.getState().completeGame(num, PENNANT_GAME[k]);
    }
    const idx = run.idx + 1;
    setRun({ ...run, idx });
    if (nx.kind === "done") finish(run.plan);
    else saveResume(run.plan, idx);
  };

  const home = () => { stopSpeaking(); router.replace(outcome?.levelUp ? `/levelup/${tier.level + 1}` : "/home"); };
  const knownHearts = new Set(HEART_WORDS.filter((h) => h.lessonIntroduced <= num).map((h) => h.word.toLowerCase()));
  const color = tier.themeColor;
  const firstReview = run ? run.plan.steps.findIndex((x) => x.kind === "review") : -1;
  const game = (st: PlanStep) => ({
    talk, onDone: next, onResult: onResult(st), seed: st.seed,
    lead: run && st.kind === "review" && run.idx === firstReview ? pipLine("reviewStart") : undefined,
  });
  const pennant = step ? pennantOf(step.kind) : 0;
  const [icon, r] = CHIP[step?.kind ?? "intro"];

  return (
    <Screen glow={step?.kind === "done"}>
      <TopBar
        left={<>
          <IconSquare icon="home-outline" label="Back to the path" onPress={() => { stopSpeaking(); router.replace("/home"); }} />
          {step && step.kind !== "done" && <GameChip icon={icon} r={r} />}
        </>}
        center={step && step.kind !== "done" && !asking ? (
          <View accessibilityLabel="Progress" style={[styles.row, { gap: 6 * s, backgroundColor: "#fff", padding: 8 * s, borderRadius: 999, borderWidth: 3, borderBottomWidth: 6, borderColor: "#F1DDB8" }]}>
            {[0, 1, 2].map((k) => (
              <View key={k} style={[styles.circle, { width: 70 * s, height: 30 * s, backgroundColor: k < pennant ? candy.success : k === pennant ? candy.action : "#EFE6D3" }]}>
                {k < pennant && <MaterialCommunityIcons name="star" size={22 * s} color="#FFE066" />}
                {k === pennant && <MaterialCommunityIcons name="paw" size={20 * s} color="#fff" />}
              </View>
            ))}
          </View>
        ) : undefined}
        onSpeak={() => speak(...lastSpeech.current)}
      />

      {asking && (
        <View style={[styles.row, { paddingLeft: 480 * s, paddingTop: 80 * s, gap: 60 * s, alignItems: "flex-start" }]}>
          <TapCue round side="below"><KidChoice label="Keep going" icon="arrow-right-bold" r="success" onPress={keepGoing} /></TapCue>
          <KidChoice label="Start over" icon="restart" r="action" onPress={startFresh} />
        </View>
      )}

      {!asking && run && step && (
        <View key={`${run.id}-${step.key}`} style={{ flex: 1 }}>
          {step.kind === "intro" && <IntroStep n={num} color={color} talk={talk} onDone={next} />}
          {step.kind === "review" && <ReviewGame {...game(step)} review={step.review} currentLesson={p.currentLesson} color={color} />}
          {step.kind === "sound" && <SoundRoundGame {...game(step)} round={step.round} />}
          {step.kind === "blend" && <BlendRoundGame {...game(step)} round={step.round} phonemes={step.phonemes} />}
          {step.kind === "read" && <ReadItGame {...game(step)} round={step.round} />}
          {step.kind === "trace" && (
            <Tracer letter={step.letter} phoneme={targetPhonemes(num)[step.letter] ?? DEFAULT_PHONEMES[step.letter]} color={color} ageBand={p.ageBand}
              talk={talk} onDone={next} onResult={onResult(step)} />
          )}
          {step.kind === "build" && <BuildItGame {...game(step)} word={step.word} lesson={num} />}
          {step.kind === "heart" && <HeartCheckGame {...game(step)} hw={step.hw} choices={step.choices} teach currentLesson={p.currentLesson} color={color} />}
          {step.kind === "sentence" && <BubblesGame {...game(step)} cfg={step.cfg} heartWords={knownHearts} />}
          {step.kind === "pictureTap" && <PictureTapGame {...game(step)} cfg={step.cfg} phoneme={lesson(num).phoneme} />}
          {step.kind === "done" && outcome && (
            <View style={{ flex: 1, paddingLeft: 480 * s, gap: 40 * s, paddingTop: 20 * s }}>
              <Confetti />
              <StarRow filled={outcome.stars} big />
              <View style={[styles.row, { gap: 20 * s }]}>
                <AvatarBadge level={tier.level} size={150 * s} bob />
                {outcome.levelUp && TIERS[tier.level] && <AvatarBadge level={tier.level + 1} size={120 * s} silhouette />}
              </View>
              <View style={[styles.row, { gap: 60 * s, flexWrap: "wrap" }]}>
                <KidChoice label="Play again" icon="restart" r="action" onPress={startFresh} />
                <TapCue round side="below"><KidChoice label="Home" icon="home" r="success" onPress={home} /></TapCue>
              </View>
            </View>
          )}
        </View>
      )}
      <Pip line={pip.line} mood={pip.mood} speak={() => speak(...lastSpeech.current)} />
    </Screen>
  );
}
