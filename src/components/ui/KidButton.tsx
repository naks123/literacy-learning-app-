// Icon-first kid button: a cut-paper disc in a role tone with a paper glyph. A long press speaks the
// label, so a pre-reader can always find out what a button does. The label is also the
// accessibility name. An optional caption sits under the disc for the grown-ups watching.
import { Animated, Pressable, Text, View } from "react-native";
import { KidIcon, type KidIconName } from "../../art/icons";
import { say, sfx } from "../../lib/audio/audio";
import { font, ink, paper, tone as tones, type ToneName } from "../../theme/tokens";
import { PaperSheet, usePressValue } from "./PaperSheet";
import { useScale } from "./scale";

export interface KidButtonProps {
  icon: KidIconName;
  tone?: ToneName;
  label: string;
  /** Long press speaks this (true: the label). Default true. */
  speakLabel?: boolean | string;
  onPress: () => void;
  size?: "lg" | "md";
  caption?: boolean;
  disabled?: boolean;
  /** A scale value from useAttention, to draw the eye. */
  attention?: Animated.Value;
  /** Exact diameter in px (overrides `size`), for buttons with a hard minimum like Play. */
  d?: number;
  /** Paper seed (defaults to icon and tone). */
  seed?: string;
}

export function KidButton({ icon, tone = "pond", label, speakLabel = true, onPress, size = "md", caption, disabled, attention, d: dPx, seed }: KidButtonProps) {
  const s = useScale();
  const d = dPx ?? (size === "lg" ? 156 : 120) * s;
  const p = usePressValue();
  const glyph = tone === "marigold" || tone === "sand" ? ink.base : paper.white;
  const spoken = typeof speakLabel === "string" ? speakLabel : label;
  return (
    <Animated.View style={{ alignItems: "center", opacity: disabled ? 0.45 : 1, transform: attention ? [{ scale: attention }] : [] }}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
        onPressIn={p.onPressIn} onPressOut={p.onPressOut}
        onPress={() => { sfx("tap"); onPress(); }}
        onLongPress={speakLabel ? () => say(spoken) : undefined} delayLongPress={600}
      >
        <PaperSheet seed={seed ?? `kb-${icon}-${tone}`} shape="disc" w={d} h={d} fill={tones[tone]} pressed={p.v}
          contentStyle={{ alignItems: "center", justifyContent: "center" }}>
          <KidIcon name={icon} size={Math.max(40, d * 0.52)} color={glyph} />
        </PaperSheet>
      </Pressable>
      {caption && (
        <View style={{ marginTop: 8 * s }}>
          <Text style={{ fontFamily: font.display, fontSize: 22 * s, color: ink.base, textAlign: "center" }}>{label}</Text>
        </View>
      )}
    </Animated.View>
  );
}
