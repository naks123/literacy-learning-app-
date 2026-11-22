import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CueRow, TapCue } from "../src/components/cues";
import { KidButton } from "../src/components/ui/KidButton";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { GrownUpGate } from "../src/components/Gate";
import { AvatarBadge, Pip, Screen, Squish, TopBar, styles, tierShortName, useScale } from "../src/components/kit";
import { phonemeText, say, sfx } from "../src/lib/audio/audio";
import { buildPrompt, placementLine, type Prompt, type Spoken } from "../src/lib/copy/placement";
import {
  IDLE_REPROMPT_MS, PLACEMENT_START, STATIONS, canTap, currentItem, placementAnswer, placementPicture, placementWrite, soundOnly,
  type PlacementItem,
} from "../src/lib/progression/placement";
import { tierForLesson } from "../src/lib/progression/xp";
import { useActive, useProfiles } from "../src/store/profiles";
import { useCalm } from "../src/store/settings";
import { font, ink, role, surface } from "../src/theme/tokens";

/** Sound-only stand-in for a phoneme, never with its "as in" keyword. TODO(WS3): use phonemeItem. */
const sound = (p: string) => soundOnly(phonemeText(p));
const promptFor = (it: PlacementItem) => buildPrompt(it, sound);

export default function Placement() {
  const p = useActive();
  const s = useScale();
  const calm = useCalm();
  const [warm, setWarm] = useState(true);
  const [run, setRun] = useState(PLACEMENT_START);
  const [startLine] = useState(() => placementLine("start"));
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [doneLine, setDoneLine] = useState<Spoken[] | null>(null);
  const [gate, setGate] = useState(false);
  const askedAt = useRef(0);
  const promptStarted = useRef(false);
  const cur = currentItem(run);
  const placed = run.placed;
  const line = warm ? startLine : doneLine ? doneLine[doneLine.length - 1].text : prompt?.shown ?? "";

  useEffect(() => { say(startLine); }, [startLine]);

  // If nothing is tapped for a while, Pip asks again (once per prompt). Paused while the gate is open.
  useEffect(() => {
    if (!prompt || placed !== null || gate) return;
    const id = setTimeout(() => say(...prompt.spoken), IDLE_REPROMPT_MS);
    return () => clearTimeout(id);
  }, [prompt, placed, gate]);

  if (!p) return <Redirect href="/" />;

  /** Speak a new prompt. Taps stay closed until it starts (or the fallback delay passes). */
  const ask = (pr: Prompt, lead: string) => {
    askedAt.current = Date.now();
    promptStarted.current = false;
    setPrompt(pr);
    const opened = () => { promptStarted.current = true; };
    // `onStart` is the WS3 audio contract (2.2); today's engine ignores it and the fallback delay applies.
    const items = pr.spoken.map((it, i) => (i === pr.readyAt ? Object.assign({ ...it }, { onStart: opened }) : it));
    say(lead, ...items);
  };

  const replay = () => {
    if (warm) say(startLine);
    else if (doneLine) say(...doneLine);
    else if (prompt) say(...prompt.spoken);
  };

  const startItems = () => {
    sfx("star");
    setWarm(false);
    const first = currentItem(PLACEMENT_START);
    if (first) ask(promptFor(first), placementLine("howTo"));
  };

  const answer = (o: string) => {
    if (!cur || !prompt || !canTap(Date.now(), askedAt.current, promptStarted.current, prompt.fallbackMs)) return;
    sfx("pop"); // the same neutral sound for every tap: no right or wrong signal
    const next = placementAnswer(run, o);
    setRun(next);
    if (next.placed !== null) {
      // Lessons placed past are "skipped"; `completed` is never written here.
      const at = next.placed;
      useProfiles.getState().update(p.id, (prof) => placementWrite(at, prof.completed));
      const done = [{ text: `You start with ${tierShortName(tierForLesson(at).level)}!` }, { text: placementLine("done") }];
      setDoneLine(done);
      say(...done);
      return;
    }
    const item = currentItem(next);
    if (item) ask(promptFor(item), placementLine("next"));
  };

  const closeGate = () => { setGate(false); replay(); };
  const startFromBeginning = () => {
    setGate(false);
    useProfiles.getState().update(p.id, (prof) => placementWrite(1, prof.completed));
    router.replace("/home");
  };

  const cardW = 390 * s, cardH = 220 * s;
  return (
    <Screen>
      <TopBar onSpeak={replay} left={<View style={[styles.row, { gap: 6 * s }]}>
        {STATIONS.map((_, k) => <MaterialCommunityIcons key={k} name={k < run.station || placed !== null ? "paw" : "paw-outline"} size={36 * s} color={k < run.station || placed !== null ? role.sound.stroke : k === run.station ? role.action.stroke : surface.line} />)}
      </View>} />
      <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 24 * s, paddingRight: 40 * s }}>
        {warm ? (
          <TapCue side="right" style={{ alignSelf: "flex-start" }}>
            <Squish label="Big star" onPress={startItems} style={[styles.card, { width: 300 * s, height: 300 * s, borderRadius: 40 * s, alignItems: "center", justifyContent: "center" }]}>
              <MaterialCommunityIcons name="star" size={220 * s} color="#ECB443" />
            </Squish>
          </TapCue>
        ) : placed !== null ? (
          <View style={{ gap: 26 * s, alignItems: "flex-start" }}>
            <AvatarBadge level={tierForLesson(placed).level} size={240 * s} bob={!calm} />
            {/* "You start with {friend}!" and the words "Start playing" were removed for readability by
                young users. Pip says the result; the play button keeps its label for screen readers. */}
            <TapCue round side="right">
              <KidButton icon="play" tone="leaf" label="Start playing" size="lg" onPress={() => router.replace("/home")} />
            </TapCue>
          </View>
        ) : cur && (
          // One item at a time, 4 big options, no score. Pictures appear only at the blending station.
          // TapCue rings the whole group of options (never one option: this is a check, not a lesson).
          <CueRow side="above" row={{ flexWrap: "wrap", gap: 24 * s, width: cardW * 2 + 24 * s }}>
            {cur.options.map((o) => (
              <Pressable key={`${run.station}-${run.item}-${o}`} accessibilityRole="button" accessibilityLabel={o} onPress={() => answer(o)}
                style={({ pressed }) => [styles.card, { width: cardW, height: cardH, borderRadius: 30 * s, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                {cur.kind === "picture"
                  ? <Text style={{ fontSize: 140 * s }}>{placementPicture(o) ?? ""}</Text>
                  : <Text style={{ fontFamily: font.read, fontSize: (cur.kind === "sound" ? 140 : 76) * s, color: ink.base }}>{o}</Text>}
              </Pressable>
            ))}
          </CueRow>
        )}
      </View>
      {!warm && placed === null && (
        // Grown-up control, deliberately small and behind the gate (A-P1-7). Not shown on the star screen.
        <Pressable accessibilityRole="button" accessibilityLabel="Grown-ups: start from the beginning" onPress={() => setGate(true)}
          style={{ position: "absolute", right: 24 * s, bottom: 24 * s, width: 64, height: 64, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: surface.card, borderWidth: 1, borderColor: surface.line, opacity: 0.85 }}>
          <MaterialCommunityIcons name="restart" size={30} color={ink.soft} />
        </Pressable>
      )}
      <Pip line={line} mood={placed !== null ? "cheering" : "listening"} speak={replay} />
      <GrownUpGate visible={gate} onCancel={closeGate} onPass={startFromBeginning} />
    </Screen>
  );
}
