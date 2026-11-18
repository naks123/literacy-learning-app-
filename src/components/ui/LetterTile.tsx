// A loose cut-out letter tile for building words. Andika, ligatures off, never rotated.
// rest: white paper. picked: lifted with a pond edge (first tap hears it). placed: sits in a slot.
// used: a faint ghost left behind. hint: a marigold edge.
import { useEffect, useRef } from "react";
import { Animated, Text } from "react-native";
import { font, ink, paper, readText, readingSize, tone, toneFill } from "../../theme/tokens";
import { settle } from "../../theme/motion";
import { PaperPress, PaperSheet } from "./PaperSheet";
import { useScale } from "./scale";
import { useCalm } from "./useCalm";

export type TileState = "rest" | "picked" | "placed" | "used" | "hint";

export function LetterTile({ text, state = "rest", onPress, size = 120, seed }: { text: string; state?: TileState; onPress?: () => void; size?: number; seed?: string | number }) {
  const s = useScale();
  const calm = useCalm();
  const h = size * s;
  const w = Math.max(h, h * 0.42 * Math.max(1, [...text].length) + h * 0.34);
  const lift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(lift, { toValue: state === "picked" && !calm ? 10 : 0, ...settle, useNativeDriver: false }).start();
  }, [state, calm, lift]);
  const fill = state === "placed" ? toneFill.leaf : state === "used" ? paper.cream : paper.white;
  const rim = state === "picked" ? tone.pond : state === "hint" ? tone.marigold : null;
  const sheet = {
    seed: seed ?? `tile-${text}`, w, h, fill, rim, lift, shadow: state !== "used",
    contentStyle: { alignItems: "center" as const, justifyContent: "center" as const },
  };
  const label = (
    <Text style={[{ fontFamily: font.read, fontSize: (readingSize.tile * size) / 120 * s, color: state === "used" ? ink.faint : ink.base, includeFontPadding: false }, readText]}>
      {text}
    </Text>
  );
  return (
    <Animated.View style={{ opacity: state === "used" ? 0.5 : 1 }}>
      {onPress && state !== "used"
        ? <PaperPress {...sheet} label={text} onPress={onPress}>{label}</PaperPress>
        : <PaperSheet {...sheet}>{label}</PaperSheet>}
    </Animated.View>
  );
}
