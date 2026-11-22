// The page every screen sits on. One component, five kinds of page:
// - scene: cream sky, a static paper sun, torn hills (home, zoo, welcome extras)
// - stage: a kraft "table" sheet for lessons
// - book:  cream page (sticker book, celebration)
// - board: a cork-colored bulletin board (welcome, placement)
// - adult: flat #F7F3EC for grown-ups, no grain, no art, no rotate guard
// Kid variants get the paper grain overlay (web) and the "turn me sideways" guard in portrait.
import { type ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View, type ViewStyle, useWindowDimensions } from "react-native";
import { ND, useReducedMotion } from "../cues/motion";
import { KidIcon } from "../../art/icons";
import { PipArt } from "../../art/Pip";
import { Hills, PaperSun } from "../../art/scenes";
import { tornSheet } from "../../art/paper";
import { Cut } from "../../art/cut";
import Svg from "react-native-svg";
import { say, stopAll } from "../../lib/audio/audio";
import { SHELL } from "../../lib/copy/shell";
import { grainOverlayStyle } from "../../lib/platform/texture";
import { adultPage, paper, tone } from "../../theme/tokens";
import { PaperSheet } from "./PaperSheet";
import { usePortrait, useScale } from "./scale";

export type PaperVariant = "scene" | "stage" | "book" | "board" | "adult";

const BG: Record<PaperVariant, string> = { scene: paper.cream, stage: paper.cream, book: paper.cream, board: tone.sand, adult: adultPage };

/** Paper grain, multiplied over everything on a kid screen (web only; native is flat). */
export function Grain() {
  const st = grainOverlayStyle();
  if (!st) return null;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 90 }, st]} />;
}

function Backdrop({ variant, hills = 0.42, sunX }: { variant: PaperVariant; hills?: number; sunX?: number }) {
  const { width: W, height: H } = useWindowDimensions();
  const s = useScale();
  if (variant === "scene") {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={sunX === undefined ? { position: "absolute", right: 70 * s, top: 26 * s } : { position: "absolute", left: sunX - 75 * s, top: 22 * s }}><PaperSun size={150 * s} /></View>
        {hills > 0 && <Hills w={W} h={H} frac={hills} />}
      </View>
    );
  }
  if (variant === "stage") {
    // the kraft table: a big torn sheet laid on the cream page, under everything below the top strip
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Cut d={tornSheet(W, H, "table-sh", { amp: 4, top: 120 * s })} fill={paper.shadow} />
          <Cut d={tornSheet(W, H, "table", { amp: 4, top: 126 * s })} fill={paper.kraft} />
        </Svg>
      </View>
    );
  }
  if (variant === "board") {
    // cork: a few darker flecks, set once (no texture filters)
    return null;
  }
  return null;
}

/** Tips its child a quarter turn and back, on a loop, so "turn the device" needs no words. Still on reduced motion. */
function RockSideways({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const a = Animated.loop(Animated.sequence([
      Animated.delay(500),
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.delay(600),
      Animated.timing(v, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
    ]));
    a.start();
    return () => a.stop();
  }, [still, v]);
  return <Animated.View style={{ transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-90deg"] }) }] }}>{children}</Animated.View>;
}

function RotateGuard() {
  const { width } = useWindowDimensions();
  useEffect(() => { stopAll(); say(SHELL.rotate); }, []);
  const d = Math.min(width * 0.5, 360);
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 100, backgroundColor: paper.cream, alignItems: "center", justifyContent: "center", gap: 28 }]}
      accessibilityLabel={SHELL.rotate}>
      <RockSideways>
        <PaperSheet seed="rotate" w={d} h={d * 0.72} fill={tone.pond} contentStyle={{ alignItems: "center", justifyContent: "center" }} tilt={-2}>
          <KidIcon name="turnSideways" size={d * 0.55} />
        </PaperSheet>
      </RockSideways>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
        <PipArt mood="pointing" d={Math.max(160, d * 0.5)} />
        {/* "Turn me sideways!" was removed for readability by young users. Pip still says it, and it
            stays the screen-reader label above; the rocking device shows what to do. */}
      </View>
      <Grain />
    </View>
  );
}

export function PaperScreen({ variant = "scene", children, style, grain = true, hills, sunX }: {
  variant?: PaperVariant; children: ReactNode; style?: ViewStyle; grain?: boolean;
  /** scene only: how much of the height the hills fill (default 0.42; 0 when the screen draws its own land). */ hills?: number;
  /** scene only: the sun's center x in px (default: top right). */ sunX?: number;
}) {
  const portrait = usePortrait();
  const kid = variant !== "adult";
  return (
    <View style={[styles.screen, { backgroundColor: BG[variant] }, style]}>
      {kid && <Backdrop variant={variant} hills={hills} sunX={sunX} />}
      {children}
      {kid && grain && <Grain />}
      {kid && portrait && <RotateGuard />}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, overflow: "hidden" } });
