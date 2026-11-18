// The lesson stage: a kraft "table" sheet. The top strip holds `top` (home icon, pennants,
// speaker), `prompt` sits big in the middle (a letter or word, never rotated), the choices
// (`children`) go under it, and Pip sits bottom left with a torn-paper note.
import { type ReactNode } from "react";
import { Text, View } from "react-native";
import Svg, { G } from "react-native-svg";
import { KidIcon, type KidIconName } from "../../art/icons";
import { Cut } from "../../art/cut";
import { cutPoly, cutStrip } from "../../art/paper";
import { Pip, type PipMood } from "../kit";
import { ink, paper, tone, toneDeep } from "../../theme/tokens";
import { PaperScreen } from "./PaperScreen";
import { useScale } from "./scale";

export interface StagePip { line: string; mood?: PipMood; speak?: () => void }

export function LessonStage({ top, prompt, pip, children }: { top?: ReactNode; prompt?: ReactNode; pip?: StagePip; children?: ReactNode }) {
  const s = useScale();
  return (
    <PaperScreen variant="stage">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 36 * s, paddingTop: 20 * s, minHeight: 120 * s, zIndex: 5 }}>
        {top}
      </View>
      <View style={{ flex: 1, paddingLeft: 470 * s, paddingRight: 40 * s, paddingTop: 16 * s, gap: 28 * s }}>
        {prompt ? <View style={{ alignItems: "center" }}>{prompt}</View> : null}
        <View style={{ flex: 1 }}>{children}</View>
      </View>
      {pip && <Pip line={pip.line} mood={pip.mood} speak={pip.speak} />}
    </PaperScreen>
  );
}

const PENNANTS: { icon: KidIconName; label: string }[] = [
  { icon: "speaker", label: "Listen" }, { icon: "eraser", label: "Read and write" }, { icon: "sounds", label: "Sentence" },
];

/**
 * Three paper flags on a string: Listen, Read and Write, Sentence. Done flags are leaf with a
 * star, the current one is marigold, later ones are plain paper. No numbers.
 */
export function Pennants({ current }: { current: 0 | 1 | 2 | 3 }) {
  const s = useScale();
  const fw = 92 * s, fh = 96 * s, gap = 18 * s;
  const W = fw * 3 + gap * 2 + 40 * s;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={PENNANTS.map((p) => p.label).join(", ")} style={{ width: W, height: fh + 20 * s }}>
      <Svg width={W} height={24 * s} style={{ position: "absolute", top: 0 }}>
        <Cut d={cutStrip([[2, 7 * s], [W * 0.25, 13 * s], [W * 0.5, 15 * s], [W * 0.75, 13 * s], [W - 2, 7 * s]], 3 * s, "pennant-cord")} fill={ink.soft} />
      </Svg>
      {PENNANTS.map((p, i) => {
        const done = i < current, cur = i === current;
        const fill = done ? tone.leaf : cur ? tone.marigold : paper.white;
        const x = 20 * s + i * (fw + gap);
        const d = cutPoly([[0, 0], [fw, 0], [fw * 0.98, fh * 0.62], [fw / 2, fh], [fw * 0.02, fh * 0.62]], `pennant-${i}`, { jitter: 1.4 * s, round: 3 * s });
        return (
          <View key={p.label} style={{ position: "absolute", left: x, top: 12 * s + (i === 1 ? 3 * s : 0), alignItems: "center" }}>
            <Svg width={fw + 6} height={fh + 6} style={{ position: "absolute" }}>
              <G transform="translate(3 4)"><Cut d={d} fill={paper.shadow} /></G>
              <Cut d={d} fill={fill} />
            </Svg>
            <View style={{ width: fw, height: fh * 0.66, alignItems: "center", justifyContent: "center" }}>
              <KidIcon name={done ? "star" : p.icon} size={Math.max(40, 46 * s)} color={done ? paper.white : cur ? ink.base : toneDeep.sand} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A large word or letter for the prompt slot. Andika, ligatures off, never rotated. */
export function PromptText({ text, size = 150 }: { text: string; size?: number }) {
  const s = useScale();
  return <Text style={{ fontFamily: "Andika_400Regular", fontSize: size * s, color: ink.base, fontVariant: ["no-common-ligatures", "no-contextual"] }}>{text}</Text>;
}
