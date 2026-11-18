// The one surface every kid control is made of: a cut-paper sheet with its stacked shadow.
// - The outline comes from cutRect (or a disc from cutBlob), deterministic per seed.
// - The shadow is the same path again, offset (3, 4), flat, opacity 1, no blur.
// - Pressing slides the sheet onto its shadow (motion.press). The content never rotates;
//   only the paper under it does, so taught letters stay upright.
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Animated, Easing, type LayoutChangeEvent, Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { cutBlob, cutRect, type Seed } from "../../art/paper";
import { paper, paperShadow } from "../../theme/tokens";
import { press, settle } from "../../theme/motion";

const PAD = 8;

export interface SheetProps {
  seed: Seed;
  fill?: string;
  /** A colored paper rim under the sheet (the "edge"), e.g. marigold for a hint. */
  rim?: string | null;
  shadow?: boolean;
  shadowColor?: string;
  /** Degrees. Applied to the paper only. */
  tilt?: number;
  shape?: "rect" | "disc";
  roughness?: number;
  w?: number;
  h?: number;
  style?: ViewStyle | ViewStyle[];
  contentStyle?: ViewStyle | ViewStyle[];
  children?: ReactNode;
  /** Extra SVG drawn on the sheet (patterns, rules), in sheet coordinates. */
  decor?: (w: number, h: number) => ReactNode;
  /** 0 at rest, 1 pressed onto the shadow. */
  pressed?: Animated.Value;
  /** Extra lift in px (negative y): picked or correct cards rise off the page. */
  lift?: Animated.Value | number;
}

function sheetPath(shape: "rect" | "disc", w: number, h: number, seed: Seed, roughness?: number) {
  return shape === "disc" ? cutBlob(w / 2, h / 2, w / 2 - 1, h / 2 - 1, seed, { n: 13, wob: 0.03 }) : cutRect(w, h, seed, roughness);
}

export function PaperSheet({
  seed, fill = paper.white, rim = null, shadow = true, shadowColor = paperShadow.color, tilt = 0, shape = "rect", roughness,
  w: fw, h: fh, style, contentStyle, children, decor, pressed, lift = 0,
}: SheetProps) {
  const [measured, setMeasured] = useState<{ w: number; h: number } | null>(null);
  const w = fw ?? measured?.w ?? 0;
  const h = fh ?? measured?.h ?? 0;
  const onLayout = (e: LayoutChangeEvent) => {
    if (fw !== undefined && fh !== undefined) return;
    const { width, height } = e.nativeEvent.layout;
    if (!measured || Math.abs(measured.w - width) > 0.5 || Math.abs(measured.h - height) > 0.5) setMeasured({ w: width, h: height });
  };
  const d = useMemo(() => (w > 0 && h > 0 ? sheetPath(shape, w, h, seed, roughness) : ""), [shape, w, h, seed, roughness]);
  const rimD = useMemo(() => (rim && w > 0 ? sheetPath(shape, w + 10, h + 10, `${seed}-rim`, roughness) : ""), [rim, shape, w, h, seed, roughness]);
  const rot = tilt ? [{ rotate: `${tilt}deg` }] : [];
  const tx = pressed ? pressed.interpolate({ inputRange: [0, 1], outputRange: [0, press.dx] }) : 0;
  const up = typeof lift === "number" ? -lift : Animated.multiply(lift, -1);
  const ty = pressed ? Animated.add(pressed.interpolate({ inputRange: [0, 1], outputRange: [0, press.dy] }), up) : up;

  return (
    <View style={[style, fw !== undefined ? { width: fw } : null, fh !== undefined ? { height: fh } : null]} onLayout={onLayout}>
      {d !== "" && shadow && (
        <View pointerEvents="none" style={{ position: "absolute", left: paperShadow.dx - PAD, top: paperShadow.dy - PAD, transform: rot }}>
          <Svg width={w + PAD * 2} height={h + PAD * 2}>
            <Path d={d} fill={shadowColor} transform={`translate(${PAD} ${PAD})`} />
          </Svg>
        </View>
      )}
      <Animated.View style={[styles.fill, { transform: [{ translateX: tx }, { translateY: ty }] }]}>
        {d !== "" && (
          <View pointerEvents="none" style={{ position: "absolute", left: -PAD, top: -PAD, transform: rot }}>
            <Svg width={w + PAD * 2} height={h + PAD * 2}>
              {rimD !== "" && <Path d={rimD} fill={rim!} transform={`translate(${PAD - 5} ${PAD - 5})`} />}
              <Path d={d} fill={fill} transform={`translate(${PAD} ${PAD})`} />
              {decor && <PathGroup x={PAD} y={PAD}>{decor(w, h)}</PathGroup>}
            </Svg>
          </View>
        )}
        <View style={[styles.fill, contentStyle]}>{children}</View>
      </Animated.View>
    </View>
  );
}

function PathGroup({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return <G transform={`translate(${x} ${y})`}>{children}</G>;
}

/** A pressed value (0..1) that runs motion.press on press in and settles back on release. */
export function usePressValue() {
  const v = useRef(new Animated.Value(0)).current;
  return {
    v,
    onPressIn: () => Animated.timing(v, { toValue: 1, duration: press.ms, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(),
    onPressOut: () => Animated.spring(v, { toValue: 0, ...settle, useNativeDriver: false }).start(),
  };
}

/** A tappable paper sheet. */
export function PaperPress({ onPress, onLongPress, label, disabled, children, ...sheet }: SheetProps & {
  onPress?: () => void; onLongPress?: () => void; label?: string; disabled?: boolean;
}) {
  const p = usePressValue();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} onLongPress={onLongPress}
      delayLongPress={600} onPressIn={p.onPressIn} onPressOut={p.onPressOut} style={sheet.style}>
      <PaperSheet {...sheet} style={undefined} pressed={p.v}>{children}</PaperSheet>
    </Pressable>
  );
}

const styles = StyleSheet.create({ fill: { flexGrow: 1, alignSelf: "stretch" } });
