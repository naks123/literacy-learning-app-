import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View, type GestureResponderEvent, type ViewStyle } from "react-native";
import Svg, { Circle, Line, Path, Polygon, Text as SvgText } from "react-native-svg";
import { phonemeText, say, sfx } from "../lib/audio/audio";
import { pipLine } from "../lib/copy/pip";
import { DEFAULT_PHONEMES } from "../lib/curriculum/phonemes";
import { advance, smoothPath, STROKES, toleranceFor, type Pt } from "../lib/curriculum/strokes";
import { useProfiles, type Skill } from "../store/profiles";
import { useSettings } from "../store/settings";
import { ink, role, surface } from "../theme/tokens";
import { celebrate, useBounce } from "./feedback";
import { BigButton, Confetti, ContinueButton, Sparkles, styles, useScale, type PipMood } from "./kit";

// Kept in its own file so tracing can change without touching the other games.
type Talk = (line: string, mood?: PipMood, speech?: (string | { text: string; pauseMs?: number })[]) => void;
const record = (skill: Skill, firstTry: boolean) => useProfiles.getState().recordItem(skill, firstTry);
// Web only: a mouse drag over the stroke labels starts a text selection, which cancels the trace.
const noSelect = { userSelect: "none", WebkitUserSelect: "none", touchAction: "none" } as unknown as ViewStyle;
/** Minimum gap between "stay on the path" nudges. */
const NUDGE_MS = 7000;
/** Only keep a new ink sample once the finger has moved this far (box units): fewer renders, smoother line. */
const INK_STEP = 1.2;
/** Caps on the child's own ink so long scribbles never slow a low-end Chromebook. */
const MAX_INK = 300;
const MAX_LINES = 12;

/** Idle guide: a pulsing start dot and a demo dot gliding along the current stroke. Native-driver free, no re-renders. */
function IdleGuide({ pts, B }: { pts: Pt[]; B: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.setValue(0);
    const a = Animated.loop(Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: Math.max(1200, pts.length * 45), easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      Animated.delay(500),
    ]));
    const b = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
    ]));
    a.start(); b.start();
    return () => { a.stop(); b.stop(); };
  }, [pts, t, pulse]);
  const samples = useMemo(() => {
    const n = Math.min(pts.length, 24);
    return Array.from({ length: n }, (_, i) => pts[Math.round((i * (pts.length - 1)) / Math.max(1, n - 1))]);
  }, [pts]);
  if (samples.length < 2) return null;
  const input = samples.map((_, i) => i / (samples.length - 1));
  const k = B / 100;
  const r = 3.2 * k;
  const ring = 7 * k;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: B, height: B }}>
      <Animated.View style={{
        position: "absolute", left: pts[0][0] * k - ring, top: pts[0][1] * k - ring, width: ring * 2, height: ring * 2, borderRadius: ring,
        borderWidth: 0.9 * k, borderColor: role.success.stroke,
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] }) }],
      }} />
      <Animated.View style={{
        position: "absolute", left: 0, top: 0, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: role.success.stroke, opacity: 0.55,
        transform: [
          { translateX: t.interpolate({ inputRange: input, outputRange: samples.map((p) => p[0] * k - r) }) },
          { translateY: t.interpolate({ inputRange: input, outputRange: samples.map((p) => p[1] * k - r) }) },
        ],
      }} />
    </View>
  );
}

// ---------- Game 2a: Trace ----------
export function Tracer({ letter, color, talk, onDone, ageBand }: { letter: string; color: string; talk: Talk; onDone: () => void; ageBand: number | null }) {
  const s = useScale();
  const B = 460 * s;
  const calm = useSettings((st) => st.calmMode);
  const strokes = STROKES[letter] ?? STROKES.a;
  const tol = toleranceFor(ageBand);
  const [strokeIdx, setStrokeIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [inkLines, setInkLines] = useState<Pt[][]>([]);
  const [off, setOff] = useState(false);
  const [done, setDone] = useState(false);
  const [started, setStarted] = useState(false);
  const cur = useRef<Pt[]>([]);
  const committed = useRef<Pt[][]>([]);
  // fresh: a stroke just finished in this drag, so the finger is not yet on the next one. That is fine, not off-path.
  const st = useRef({ strokeIdx: 0, progress: 0, off: false, done: false, fresh: false });
  // Start the clock now so the first nudge never cuts off Pip's opening instructions.
  const lastNudge = useRef(Date.now());
  const [wins, setWins] = useState(0);
  const bounce = useBounce(wins);
  const recorded = useRef(false);
  const touchId = useRef<string | number | null>(null);

  const totalPts = strokes.reduce((a, x) => a + x.length, 0);
  const donePts = strokes.slice(0, strokeIdx).reduce((a, x) => a + x.length, 0) + progress;

  useEffect(() => {
    talk(pipLine("traceStart", { letter }), "pointing");
  }, [letter]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    st.current = { strokeIdx: 0, progress: 0, off: false, done: false, fresh: false };
    committed.current = []; cur.current = []; lastU.current = null; lastNudge.current = Date.now();
    setStrokeIdx(0); setProgress(0); setInkLines([]); setOff(false); setDone(false); setStarted(false);
  };

  const finish = () => {
    if (st.current.done) return;
    st.current.done = true;
    setDone(true);
    setOff(false);
    setWins((n) => n + 1);
    celebrate("big");
    if (!recorded.current) { recorded.current = true; record("handwriting", true); }
    const sound = phonemeText(DEFAULT_PHONEMES[letter] ?? "");
    const line = pipLine("traceDone", { letter });
    talk(line, "cheering", sound ? [line, { text: sound, pauseMs: 300 }] : undefined);
  };

  const lastU = useRef<Pt | null>(null);
  const boxRef = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const measure = () => boxRef.current?.measureInWindow((x: number, y: number) => { origin.current = { x, y }; });

  const setOffState = (v: boolean) => {
    if (st.current.off === v) return;
    st.current.off = v;
    setOff(v);
    if (v && Date.now() - lastNudge.current > NUDGE_MS) {
      lastNudge.current = Date.now();
      talk(pipLine("traceNudge"), "pointing");
    }
  };

  // Interpolate between pointer samples so fast trackpad drags still follow the path.
  const move = (e: GestureResponderEvent, grant = false) => {
    if (st.current.done) return;
    // Follow one finger only, so a resting palm or second finger cannot drag progress along (iPad).
    const id = e.nativeEvent.identifier ?? null;
    if (grant) touchId.current = id;
    else if (id !== null && touchId.current !== null && id !== touchId.current) return;
    // Use page coordinates against the box's measured origin: locationX is relative to whichever
    // child (start dot, label) is under the pointer, which breaks mouse/trackpad input on web.
    const o = origin.current;
    const u: Pt = [((e.nativeEvent.pageX - o.x) / B) * 100, ((e.nativeEvent.pageY - o.y) / B) * 100];
    const from = grant ? null : lastU.current;
    lastU.current = u;
    if (grant) { if (!started) setStarted(true); cur.current = [u]; st.current.fresh = false; }
    const before = { i: st.current.strokeIdx, p: st.current.progress };
    if (!from) step(u);
    else {
      const n = Math.max(1, Math.ceil(Math.hypot(u[0] - from[0], u[1] - from[1]) / 1.5));
      for (let k = 1; k <= n && !st.current.done; k++) step([from[0] + ((u[0] - from[0]) * k) / n, from[1] + ((u[1] - from[1]) * k) / n]);
    }
    // Child's own line, kept across finger lifts. Skip tiny moves so low-end devices stay smooth.
    const last = cur.current[cur.current.length - 1];
    if (!last || Math.hypot(u[0] - last[0], u[1] - last[1]) >= INK_STEP) {
      if (last && cur.current.length < MAX_INK) cur.current = [...cur.current, u];
      setInkLines([...committed.current, cur.current]);
    }
    if (st.current.strokeIdx !== before.i || st.current.progress !== before.p) setProgress(st.current.progress);
  };

  const step = (u: Pt) => {
    const pts = strokes[st.current.strokeIdx];
    if (!pts) return;
    const r = advance(pts, st.current.progress, u, tol);
    // After a stroke finishes, the next one starts with a fresh touch at its green dot.
    if (st.current.fresh) return;
    setOffState(!r.onPath);
    if (!r.onPath) return;
    st.current.progress = r.progress;
    if (r.done) {
      const ni = st.current.strokeIdx + 1;
      st.current.strokeIdx = ni;
      st.current.progress = 0;
      st.current.fresh = true;
      setStrokeIdx(ni);
      setProgress(0);
      if (ni >= strokes.length) finish();
      else { sfx("pop"); talk(pipLine("traceNextStroke"), "cheering"); }
    }
  };

  const release = () => {
    if (cur.current.length > 1) committed.current = [...committed.current, cur.current].slice(-MAX_LINES);
    cur.current = [];
    lastU.current = null;
    setOffState(false);
  };

  const paths = useMemo(() => strokes.map((pts) => smoothPath(pts)), [strokes]);
  const curPts = strokes[strokeIdx];
  const filled = curPts && progress > 0 ? smoothPath(curPts.slice(0, progress + 1)) : "";
  const arrowAt = curPts ? Math.min(progress + 6, curPts.length - 1) : 0;
  const arrow = curPts && curPts.length > 1 && (() => {
    const a = curPts[Math.max(0, arrowAt - 1)];
    const b = curPts[arrowAt];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = (k: number, r: number): string => `${b[0] + Math.cos(ang + k) * r},${b[1] + Math.sin(ang + k) * r}`;
    return `${c(0, 4.5)} ${c(2.5, 4.5)} ${c(-2.5, 4.5)}`;
  })();
  const showIdle = !calm && !started && !done && curPts && curPts.length > 1;

  return (
    <View style={{ flex: 1, flexDirection: "row", paddingLeft: 480 * s, paddingTop: 10 * s, gap: 32 * s }}>
      <Animated.View style={{ transform: [{ scale: bounce }] }}>
        <View
          ref={boxRef} onLayout={measure} accessibilityLabel={`Trace the letter ${letter}`}
          style={[styles.card, noSelect, { width: B, height: B, borderRadius: 40 * s }]}
          onStartShouldSetResponder={() => { measure(); return true; }} onMoveShouldSetResponder={() => true}
          onResponderGrant={(e) => { measure(); move(e, true); }} onResponderMove={(e) => move(e)}
          onResponderRelease={release} onResponderTerminate={release}
        >
          <Svg width={B} height={B} viewBox="0 0 100 100" pointerEvents="none">
            <Line x1={6} y1={20} x2={94} y2={20} stroke={surface.line} strokeWidth={0.6} />
            <Line x1={6} y1={45} x2={94} y2={45} stroke={surface.line} strokeWidth={0.6} strokeDasharray="2 2" />
            <Line x1={6} y1={80} x2={94} y2={80} stroke={surface.line} strokeWidth={0.9} />
            {!done && curPts && (
              <Path d={paths[strokeIdx]} stroke={off ? role.focus.fill : role.action.fill} strokeWidth={tol * 2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            )}
            {strokes.map((_, k) => (
              <Path key={`s${k}`} d={paths[k]} stroke={k < strokeIdx || done ? color : "#DDD5C6"} strokeOpacity={done || k <= strokeIdx ? 1 : 0.45} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
            {!done && curPts && <Path d={paths[strokeIdx]} stroke="#FFFFFF" strokeWidth={1.2} strokeDasharray="2.5 2.5" strokeLinecap="round" fill="none" />}
            {!done && filled !== "" && <Path d={filled} stroke={color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
            {inkLines.map((pts, k) => pts.length > 1 && (
              <Path key={`i${k}`} d={smoothPath(pts)} stroke={color} strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            ))}
            {!done && arrow && <Polygon points={arrow} fill={ink.base} />}
            {!done && strokes.map((pts, k) => k >= strokeIdx && (
              <Circle key={`d${k}`} cx={pts[0][0]} cy={pts[0][1]} r={k === strokeIdx ? 5.4 : 4} fill={k === strokeIdx ? role.success.stroke : surface.card} stroke={k === strokeIdx ? "#fff" : surface.line} strokeWidth={0.8} />
            ))}
            {!done && strokes.map((pts, k) => k >= strokeIdx && (
              <SvgText key={`n${k}`} x={pts[0][0]} y={pts[0][1] + 1.7} fontSize={k === strokeIdx ? 5.2 : 4.5} fontWeight="bold" fill={k === strokeIdx ? "#fff" : ink.soft} textAnchor="middle">{k + 1}</SvgText>
            ))}
          </Svg>
          {showIdle && <IdleGuide pts={curPts} B={B} />}
          {done && <Sparkles d={B} />}
        </View>
      </Animated.View>
      <View style={{ gap: 20 * s }}>
        <BigButton label="Hear it" icon="volume-high" onPress={() => say(letter, phonemeText(DEFAULT_PHONEMES[letter] ?? ""))} />
        <BigButton label="Clear" icon="eraser" quiet onPress={reset} />
        <BigButton label="Done" icon="check-bold" r="success" disabled={!done && donePts / totalPts < 0.6} onPress={finish} />
      </View>
      {done && <Confetti count={14} />}
      {done && <ContinueButton onPress={onDone} />}
    </View>
  );
}
