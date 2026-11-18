// Pip, the cut-paper zookeeper: marigold safari hat with a tomato band, teal shirt, kraft satchel,
// two-tone paper cheeks. Six moods are six arm cut-outs. The mouth opens only while `talking`.
// The blink is the app's one idle animation, and it runs on an Animated opacity, so it never
// re-renders React (the idle home screen stays commit-free).
import { memo, useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import Svg from "react-native-svg";
import { Cut, Dot, Ink, Stacked } from "./cut";
import { cutBlob, cutPoly, cutStrip, smoothClosed, type Pt } from "./paper";
import { ink, paper, tone, toneDeep, toneTint } from "../theme/tokens";
import { blink as blinkMotion } from "../theme/motion";

export type PipMood = "waving" | "talking" | "cheering" | "listening" | "thinking" | "pointing";

const SKIN = tone.sand;
const SHIRT = tone.teal;

const ARMS: Record<PipMood, { l: Pt[]; r: Pt[]; lh: Pt; rh: Pt }> = {
  talking: { l: [[39, 84], [31, 95], [30, 105]], r: [[81, 84], [89, 95], [90, 105]], lh: [30, 108], rh: [90, 108] },
  waving: { l: [[39, 84], [31, 95], [30, 105]], r: [[81, 84], [95, 74], [101, 60]], lh: [30, 108], rh: [102, 56] },
  cheering: { l: [[39, 84], [25, 72], [19, 58]], r: [[81, 84], [95, 72], [101, 58]], lh: [18, 54], rh: [102, 54] },
  listening: { l: [[39, 84], [31, 95], [30, 105]], r: [[81, 84], [97, 76], [95, 61]], lh: [30, 108], rh: [94, 57] },
  thinking: { l: [[39, 84], [31, 95], [30, 105]], r: [[81, 84], [88, 92], [74, 82]], lh: [30, 108], rh: [70, 80] },
  pointing: { l: [[39, 84], [31, 95], [30, 105]], r: [[81, 84], [97, 83], [109, 79]], lh: [30, 108], rh: [112, 78] },
};

function Body({ mood, mouthOpen }: { mood: PipMood; mouthOpen: boolean }) {
  const a = ARMS[mood];
  const happy = mood === "cheering" || mood === "waving";
  return (
    <>
      {/* legs and boots */}
      <Cut d={cutStrip([[51, 108], [51, 122]], 9, "pip-leg-l")} fill={SKIN} />
      <Cut d={cutStrip([[69, 108], [69, 122]], 9, "pip-leg-r")} fill={SKIN} />
      <Cut d={cutBlob(48.5, 124.5, 9, 4.6, "pip-boot-l", { n: 8 })} fill={ink.soft} />
      <Cut d={cutBlob(71.5, 124.5, 9, 4.6, "pip-boot-r", { n: 8 })} fill={ink.soft} />
      {/* shorts */}
      <Cut d={cutPoly([[38, 97], [82, 97], [85, 114], [63, 115], [60, 108], [57, 115], [35, 114]], "pip-shorts", { jitter: 0.8, round: 3 })} fill={toneDeep.sand} />
      {/* shirt */}
      <Cut d={cutPoly([[39, 79], [81, 79], [87, 103], [33, 103]], "pip-shirt", { jitter: 1, round: 7 })} fill={SHIRT} />
      <Cut d={cutPoly([[51, 79], [60, 90], [69, 79]], "pip-collar", { jitter: 0.5, round: 1.5 })} fill={toneTint.teal} />
      {/* pocket and satchel */}
      <Cut d={cutPoly([[44, 87], [53, 87], [53, 95], [44, 95]], "pip-pocket", { jitter: 0.4, round: 1.5 })} fill={toneDeep.teal} />
      <Cut d={cutStrip([[42, 80], [60, 92], [76, 101]], 4.2, "pip-strap")} fill={toneDeep.sand} />
      <Cut d={cutPoly([[70, 95], [89, 95], [90, 110], [69, 110]], "pip-satchel", { jitter: 0.8, round: 3 })} fill={paper.kraft} />
      <Cut d={cutPoly([[70, 95], [89, 95], [88, 102], [71, 102]], "pip-flap", { jitter: 0.5, round: 2.5 })} fill={tone.sand} />
      {/* arms */}
      <Cut d={cutStrip(a.l, 10, `pip-arm-l-${mood}`, { taper: 0.8 })} fill={SHIRT} />
      <Cut d={cutStrip(a.r, 10, `pip-arm-r-${mood}`, { taper: 0.8 })} fill={SHIRT} />
      <Cut d={cutBlob(a.lh[0], a.lh[1], 5.6, 5.6, "pip-hand-l", { n: 7 })} fill={SKIN} />
      <Cut d={cutBlob(a.rh[0], a.rh[1], 5.6, 5.6, "pip-hand-r", { n: 7 })} fill={SKIN} />
      {mood === "pointing" && <Cut d={cutStrip([[114, 77.5], [119, 76.5]], 3.4, "pip-finger")} fill={SKIN} />}
      {/* head */}
      <Cut d={cutBlob(31, 56, 6, 6.5, "pip-ear-l", { n: 7 })} fill={SKIN} />
      <Cut d={cutBlob(89, 56, 6, 6.5, "pip-ear-r", { n: 7 })} fill={SKIN} />
      <Cut d={cutBlob(60, 53, 29.5, 28, "pip-head", { n: 13, wob: 0.025 })} fill={SKIN} />
      <Cut d={cutPoly([[32, 44], [42, 34], [60, 36], [79, 33], [89, 44], [87, 50], [76, 43], [66, 46], [56, 41], [45, 46], [34, 51]], "pip-hair", { jitter: 0.8, round: 3, smooth: true })} fill={ink.soft} />
      {/* cheeks: two papers */}
      <Cut d={cutBlob(39.5, 65, 6.4, 4.6, "pip-cheek-l", { n: 8 })} fill={toneTint.rose} />
      <Cut d={cutBlob(80.5, 65, 6.4, 4.6, "pip-cheek-r", { n: 8 })} fill={toneTint.rose} />
      <Cut d={cutBlob(40.5, 65.6, 2.8, 2.2, "pip-cheek-l2", { n: 6 })} fill={tone.rose} />
      <Cut d={cutBlob(79.5, 65.6, 2.8, 2.2, "pip-cheek-r2", { n: 6 })} fill={tone.rose} />
      <Cut d={cutBlob(60, 61, 3.6, 3, "pip-nose", { n: 7 })} fill={toneDeep.sand} />
      {/* eyes */}
      <Dot x={mood === "thinking" ? 50 : 48.5} y={mood === "thinking" ? 52 : 54} r={3.8} />
      <Dot x={mood === "thinking" ? 74 : 71.5} y={mood === "thinking" ? 52 : 54} r={3.8} />
      <Ink stroke d={happy ? "M43 45.5 Q48 43 53 45" : "M43 47 Q48 45.5 53 47"} w={2.4} color={ink.soft} />
      <Ink stroke d={happy ? "M67 45 Q72 43 77 45.5" : "M67 47 Q72 45.5 77 47"} w={2.4} color={ink.soft} />
      {/* mouth */}
      {mouthOpen ? (
        <>
          <Ink fill d={smoothClosed([[53, 68], [60, 66.5], [67, 68], [65.5, 74.5], [60, 76.5], [54.5, 74.5]], 0.9)} />
          <Cut d={cutBlob(60, 73.8, 3.6, 2, "pip-tongue", { n: 6 })} fill={toneTint.tomato} />
        </>
      ) : happy ? (
        <>
          <Ink fill d={smoothClosed([[50.5, 67], [60, 68.5], [69.5, 67], [66, 74], [60, 76.5], [54, 74]], 0.9)} />
          <Cut d={cutBlob(60, 74, 4.2, 1.9, "pip-tongue2", { n: 6 })} fill={toneTint.tomato} />
        </>
      ) : mood === "thinking" ? (
        <Ink stroke d="M54 71 Q60 68.5 66 71" w={2.8} />
      ) : (
        <Ink stroke d="M52 68.5 Q60 75 68 68.5" w={2.8} />
      )}
      {/* safari hat */}
      <Cut d={cutPoly([[35, 31], [38, 16], [50, 9.5], [70, 9.5], [82, 16], [85, 31]], "pip-crown", { jitter: 0.8, round: 6, smooth: true })} fill={tone.marigold} />
      <Cut d={cutPoly([[35.5, 22], [84.5, 22], [85.5, 29.5], [34.5, 29.5]], "pip-band", { jitter: 0.6, round: 2 })} fill={tone.tomato} />
      <Cut d={cutBlob(60, 31.5, 44, 7.6, "pip-brim", { n: 12, wob: 0.03 })} fill={tone.marigold} />
      <Cut d={cutBlob(60, 30.2, 38, 3.2, "pip-brim-fold", { n: 10, wob: 0.03 })} fill={toneDeep.marigold} />
    </>
  );
}

/** Eyelids for the blink: skin paper over the eyes plus a closed-eye ink line. */
function Lids({ mood }: { mood: PipMood }) {
  const y = mood === "thinking" ? 52 : 54;
  const lx = mood === "thinking" ? 50 : 48.5, rx = mood === "thinking" ? 74 : 71.5;
  return (
    <>
      <Cut d={cutBlob(lx, y, 5.4, 5.4, "lid-l", { n: 7 })} fill={SKIN} />
      <Cut d={cutBlob(rx, y, 5.4, 5.4, "lid-r", { n: 7 })} fill={SKIN} />
      <Ink stroke d={`M${lx - 4.5} ${y} Q${lx} ${y + 3.5} ${lx + 4.5} ${y}`} w={2.6} />
      <Ink stroke d={`M${rx - 4.5} ${y} Q${rx} ${y + 3.5} ${rx + 4.5} ${y}`} w={2.6} />
    </>
  );
}

const PipStill = memo(function PipStill({ mood, mouthOpen, d }: { mood: PipMood; mouthOpen: boolean; d: number }) {
  return (
    <Svg width={d} height={d * 1.1} viewBox="0 0 122 134">
      <Stacked><Body mood={mood} mouthOpen={mouthOpen} /></Stacked>
    </Svg>
  );
});

/** Blink every 3 to 6 s with an Animated opacity (no React renders). */
function useBlink(enabled: boolean) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        if (!alive) return;
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 40, useNativeDriver: false }),
          Animated.delay(blinkMotion.closedMs),
          Animated.timing(v, { toValue: 0, duration: 60, useNativeDriver: false }),
        ]).start(() => alive && next());
      }, blinkMotion.minMs + Math.random() * (blinkMotion.maxMs - blinkMotion.minMs));
    };
    next();
    return () => { alive = false; clearTimeout(t); };
  }, [enabled, v]);
  return v;
}

/** Mouth flaps only while talking; nothing ticks otherwise. */
function useMouth(talking: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!talking) { setOpen(false); return; }
    const t = setInterval(() => setOpen((o) => !o), 160);
    return () => clearInterval(t);
  }, [talking]);
  return open;
}

export function PipArt({ mood = "talking", d, talking = false, blink = true }: { mood?: PipMood; d: number; talking?: boolean; blink?: boolean }) {
  const lids = useBlink(blink);
  const mouthOpen = useMouth(talking);
  return (
    <View style={{ width: d, height: d * 1.1 }}>
      <PipStill mood={mood} mouthOpen={mouthOpen} d={d} />
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: lids }}>
        <Svg width={d} height={d * 1.1} viewBox="0 0 122 134"><Lids mood={mood} /></Svg>
      </Animated.View>
    </View>
  );
}
