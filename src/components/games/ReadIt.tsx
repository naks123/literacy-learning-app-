// Read It: the "Blending Slider". The child sees a word, slides a paw under it to hear each
// sound as the paw passes its letters, and hears the word only at the end of the slide. Then they
// show they understood: picture mode picks among 3 pictures, listen mode picks which of 2 spoken
// words they read. The word is never spoken before the first slide.

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View, type GestureResponderEvent, type LayoutChangeEvent, type ViewStyle } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import { picture } from "../../lib/curriculum/data";
import { shuffle, type ReadRound } from "../../lib/progression/lessonPlan";
import { font, ink, role, surface } from "../../theme/tokens";
import { celebrate } from "../feedback";
import { CueRow, TapCue } from "../cues";
import { ContinueButton, styles, useScale } from "../kit";
import { phonemeItem, sfx, soundsOnly, speak, wordItem, type Item } from "./audio";
import { ChoiceCard, GLOW_AT, ListenButton, displayG, narrowed, uniq, useIdlePrompt, type CardState, type GameProps } from "./shared";

const noSelect = { userSelect: "none", WebkitUserSelect: "none", touchAction: "none" } as unknown as ViewStyle;
/** Auto-slide pace (a tap on the paw instead of a drag). */
export const SLIDE_STEP_MS = 800;
/** Tiles passed faster than this apart count as a rushed swipe. */
const RUSHED_MS = 450;
/** The paw is at least 64 px tall (plan). */
const PAW = 76;

export function ReadItGame({ round, seed, talk, onResult, onDone, lead }: GameProps & { round: ReadRound; seed: string }) {
  const s = useScale();
  const tiles = round.tiles;
  const n = tiles.length;
  const word = round.word;
  const target = word.toLowerCase();
  const choices = useMemo(() => shuffle(uniq(round.choices.map((c) => c.toLowerCase()).concat(target)), seed), [round, target, seed]);
  const pictureMode = round.mode === "picture" && choices.every((c) => !!picture(c));
  const [slid, setSlid] = useState(false);
  const [at, setAt] = useState(0); // knob position, 0..1
  const [lit, setLit] = useState(-1);
  const [solved, setSolved] = useState(false);
  const [misses, setMisses] = useState(0);
  const [tapped, setTapped] = useState<string[]>([]);
  const [wob, setWob] = useState<Record<string, number>>({});
  const out = narrowed(choices, [target], misses, tapped);
  const trackW = useRef(1);
  const passed = useRef(new Set<number>());
  const started = useRef(new Set<number>());
  const lastPass = useRef(0);
  const rushed = useRef(false);
  const drag = useRef({ x0: 0, moved: 0, active: false });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const startLine = () => pipLine("readStart");
  const idle = useIdlePrompt(() => { const l = pipLine("idleNudge"); talk(l, "pointing", [l, slid ? chooseLine() : startLine()]); }, !solved, seed);
  useEffect(() => { const l = startLine(); talk(l, "pointing", [...(lead ? [lead] : []), l]); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseLine = () => pipLine(pictureMode ? "readChoose" : "readListen");

  /**
   * Sounds of tiles the paw has passed but that have not started playing yet. A quick drag passes
   * several tiles at once; each speak() replaces the queue, so the unheard ones are re-queued in
   * order and none is skipped.
   */
  const unheard = (): Item[] => [...passed.current].filter((k) => !started.current.has(k)).sort((a, b) => a - b)
    .map((k) => ({ ...phonemeItem(tiles[k].p, { stretch: true }), pauseMs: 150, onStart: () => { started.current.add(k); setLit(k); } }));

  /** The end of a slide: any sounds not heard yet, the word, then (first time) the choice prompt. */
  const reachEnd = () => {
    setAt(1);
    const first = !slid;
    setSlid(true);
    // A quick swipe outruns the sounds, so play them all again, slowly, before the word.
    const rest = rushed.current
      ? tiles.map((t, k): Item => ({ ...phonemeItem(t.p, { stretch: true }), pauseMs: 250, onStart: () => setLit(k) }))
      : unheard();
    rushed.current = false;
    const word_ = { ...wordItem(word), onStart: () => setLit(-1) };
    if (first && !solved) { const l = chooseLine(); talk(l, "listening", [...rest, word_, { text: l }]); }
    else speak(...rest, word_);
  };

  const passTile = (k: number) => {
    if (passed.current.has(k)) return;
    passed.current.add(k);
    const now = Date.now();
    if (now - lastPass.current < RUSHED_MS) rushed.current = true;
    lastPass.current = now;
    speak(...unheard());
  };

  const autoSlide = () => {
    timers.current.forEach(clearTimeout);
    passed.current = new Set();
    started.current = new Set();
    setAt(0);
    timers.current = tiles.map((_, k) => setTimeout(() => { setAt((k + 0.5) / n); passTile(k); }, k * SLIDE_STEP_MS));
    timers.current.push(setTimeout(reachEnd, n * SLIDE_STEP_MS));
  };

  // ---- drag ----
  const xOf = (e: GestureResponderEvent) => Math.min(1, Math.max(0, e.nativeEvent.locationX / trackW.current));
  const follow = (x: number) => {
    setAt(x);
    for (let k = 0; k < n; k++) if (x >= (k + 0.5) / n) passTile(k);
    if (x >= 0.96 && passed.current.size === n) { drag.current.active = false; timers.current.push(setTimeout(reachEnd, 450)); }
  };
  const grant = (e: GestureResponderEvent) => {
    idle.touch();
    timers.current.forEach(clearTimeout);
    passed.current = new Set();
    started.current = new Set();
    rushed.current = false;
    lastPass.current = 0;
    drag.current = { x0: xOf(e), moved: 0, active: true };
    setAt(0);
  };
  const move = (e: GestureResponderEvent) => {
    if (!drag.current.active) return;
    const x = xOf(e);
    drag.current.moved = Math.max(drag.current.moved, Math.abs(x - drag.current.x0));
    follow(x);
  };
  const release = () => {
    // A tap (no real drag) slides the paw by itself.
    if (drag.current.active && drag.current.moved < 0.08) autoSlide();
    drag.current.active = false;
  };

  const pick = (c: string) => {
    if (solved || out.has(c) || !slid) return;
    idle.touch();
    if (c === target) {
      celebrate();
      setSolved(true);
      onResult(misses === 0 && !idle.hinted());
      const praise = pipLine("praise");
      talk(praise, "cheering", [{ text: praise }, wordItem(word)]);
      return;
    }
    sfx("tryAgain");
    setWob({ ...wob, [c]: (wob[c] ?? 0) + 1 });
    setTapped([...tapped, c]);
    setMisses(misses + 1);
    const l = pipLine("listenAgain");
    talk(l, "thinking", [{ text: l }, ...soundsOnly(tiles.map((t) => t.p)), wordItem(word)]);
  };

  const T = Math.min(170, 620 / Math.max(n, 1)) * s;
  const width = T * n + 14 * s * (n - 1);
  const stateOf = (c: string): CardState => solved ? (c === target ? "correct" : "faded") : out.has(c) ? "faded" : misses >= GLOW_AT && c === target ? "glow" : "rest";

  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 10 * s, paddingRight: 40 * s }}>
      <View style={[styles.row, { gap: 14 * s }]}>
        {tiles.map((t, k) => (
          <Pressable key={k} testID={`read-tile-${k}`} accessibilityRole="button" accessibilityLabel={`Sound ${k + 1}`}
            onPress={() => { idle.touch(); setLit(k); speak(phonemeItem(t.p)); }}
            style={[styles.card, { width: T, height: T * 1.15, borderRadius: 26 * s, alignItems: "center", justifyContent: "center", borderWidth: 5,
              borderColor: lit === k ? role.focus.stroke : surface.line, backgroundColor: lit === k ? role.focus.fill : surface.card }]}>
            <Text style={{ fontFamily: font.read, fontSize: T * 0.62, color: ink.base }}>{displayG(t.g)}</Text>
          </Pressable>
        ))}
      </View>
      <TapCue active={!slid} side="left" round style={{ alignSelf: "flex-start" }}>
      <View
        testID="read-slider" accessibilityRole="button" accessibilityLabel="Slide the paw to read"
        onAccessibilityTap={autoSlide}
        onLayout={(e: LayoutChangeEvent) => { trackW.current = Math.max(1, e.nativeEvent.layout.width); }}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={grant} onResponderMove={move} onResponderRelease={release} onResponderTerminate={release}
        style={[noSelect, { width, height: PAW * s, marginTop: 18 * s, borderRadius: 999, backgroundColor: role.action.fill, borderWidth: 3, borderColor: role.action.stroke, justifyContent: "center" }]}
      >
        <View pointerEvents="none" style={[styles.circle, {
          position: "absolute", left: at * (width - PAW * s), width: PAW * s, height: PAW * s,
          backgroundColor: "#fff", borderWidth: 4, borderBottomWidth: 7, borderColor: role.action.stroke,
        }]}>
          <MaterialCommunityIcons name="paw" size={PAW * 0.55 * s} color={role.action.stroke} />
        </View>
      </View>
      </TapCue>

      {slid && (
        <CueRow active={!solved} outer={{ marginTop: 26 * s }} row={{ flexWrap: "wrap", gap: 28 * s }}>
          {pictureMode
            ? choices.map((c, k) => (
              <ChoiceCard key={`${seed}-${c}`} testID={`option-${c}`} order={k} label={`Picture ${k + 1}`} state={stateOf(c)} w={190 * s} h={190 * s} wobbleKey={wob[c] ?? 0}
                attention={idle.pulse && c === target} onPress={() => pick(c)}>
                <Text style={{ fontSize: 110 * s }}>{picture(c)}</Text>
              </ChoiceCard>
            ))
            : choices.map((c, k) => (
              <View key={`${seed}-${c}`} style={{ alignItems: "center", gap: 12 * s }}>
                <ListenButton testID={`listen-${c}`} size={110} label={`Speaker ${k + 1}`} onPress={() => { idle.touch(); speak(wordItem(c)); }} />
                <ChoiceCard testID={`option-${c}`} order={k} label={`Pick speaker ${k + 1}`} state={stateOf(c)} w={130 * s} h={110 * s} wobbleKey={wob[c] ?? 0}
                  attention={idle.pulse && c === target} onPress={() => pick(c)}>
                  <MaterialCommunityIcons name="check-bold" size={60 * s} color={role.success.stroke} />
                </ChoiceCard>
              </View>
            ))}
        </CueRow>
      )}
      {solved && <ContinueButton onPress={onDone} />}
    </View>
  );
}
