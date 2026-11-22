// The kid kit, compat layer. Every export here keeps its old name and props (plan section 1,
// "WS2 compatibility promise"), restyled onto the cut-paper system in ./ui. New work should
// import from "./ui". Old exports are removed only in WS2's cleanup PR, after WS5 merges.
//
// Rules: no ambient motion (no Animated.loop here), no gradients, no soft shadows, no emoji.
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type ViewStyle, useWindowDimensions } from "react-native";
import Svg from "react-native-svg";
import { KidIcon, type KidIconName } from "../art/icons";
import { Cut } from "../art/cut";
import { cutPoly, rng, tornNote, type Pt } from "../art/paper";
import { PipArt, type PipMood } from "../art/Pip";
import * as audio from "../lib/audio/audio";
import { isSpeaking, say, sfx, subscribeSpeaking } from "../lib/audio/audio";
import { TIERS } from "../lib/progression/xp";
import { FRIEND_NAMES } from "../lib/copy/shell";
import { appear, celebration, press, prompt as promptMotion, settle } from "../theme/motion";
import { border, candy, font, ink, paper, party, radius, type Role, shadow, size, tone, toneTint } from "../theme/tokens";
import { CheckStamp } from "./ui/PaperCard";
import { PaperBurst } from "./ui/PaperBurst";
import { PaperScreen } from "./ui/PaperScreen";
import { PaperSheet, usePressValue } from "./ui/PaperSheet";
import { FriendArt } from "./ui/FriendArt";
import { useCalm } from "./ui/useCalm";
import { onCelebrate } from "./feedback";
import { TapCue } from "./cues";
import { useScale } from "./ui/scale";

export { useScale };
export type { PipMood };
export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/** Old Material icon names used on kid screens, mapped to the cut-paper set. */
const KID_FOR: Partial<Record<string, KidIconName>> = {
  "home-outline": "home", home: "home", "volume-high": "speaker", "arrow-right-bold": "next", "arrow-right": "next",
  restart: "restart", "lightbulb-on-outline": "hint", "lightbulb-outline": "hint", lightbulb: "hint", eraser: "eraser",
  check: "check", "check-bold": "check", heart: "heart", star: "star", "star-four-points": "star", paw: "paw",
  binoculars: "zoo", trophy: "sounds", "trophy-outline": "sounds", "ear-hearing": "speaker", "party-popper": "party",
  "account-plus": "plus", "gesture-tap": "slideHand", "hand-pointing-right": "slideHand",
};
export const kidIconFor = (name: string): KidIconName | null => KID_FOR[name] ?? null;

/** A kid icon if one matches, else the Material glyph (leftovers on screens other workstreams own). */
function Glyph({ name, size: d, color }: { name: IconName; size: number; color: string }) {
  const k = kidIconFor(name);
  return k ? <KidIcon name={k} size={Math.max(d, 24)} color={color} /> : <MaterialCommunityIcons name={name} size={d} color={color} />;
}

const inkOn = (r: Role) => (r === "focus" ? ink.base : paper.white);

// ---------- layout ----------
/** Compat alias for PaperScreen (variant "scene"). `glow` is ignored: there is no party sky anymore. */
export function Screen({ children, style }: { children: ReactNode; glow?: boolean; style?: ViewStyle }) {
  return <PaperScreen variant="scene" style={style}>{children}</PaperScreen>;
}

export function TopBar({ left, center, onSpeak }: { left?: ReactNode; center?: ReactNode; onSpeak?: () => void }) {
  const s = useScale();
  return (
    <View style={[styles.topBar, { paddingHorizontal: 40 * s, paddingTop: 24 * s }]}>
      <View style={styles.row}>{left}</View>
      <View style={styles.row}>{center}</View>
      {onSpeak ? <SpeakerButton onPress={onSpeak} /> : <View />}
    </View>
  );
}

// ---------- buttons ----------
/** Every tappable thing: slides down onto its paper shadow and settles back. */
export function Squish({ onPress, children, style, disabled, label }: { onPress?: () => void; children: ReactNode; style?: ViewStyle | ViewStyle[]; disabled?: boolean; label?: string }) {
  const p = usePressValue();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      onPressIn={p.onPressIn} onPressOut={p.onPressOut} onPress={() => { sfx("tap"); onPress?.(); }}>
      <Animated.View style={[style, { transform: [
        { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, press.dx] }) },
        { translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, press.dy] }) },
      ] }]}>{children}</Animated.View>
    </Pressable>
  );
}

function Disc({ d, fill, seed, onPress, label, children }: { d: number; fill: string; seed: string; onPress?: () => void; label: string; children: ReactNode }) {
  const p = usePressValue();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={p.onPressIn} onPressOut={p.onPressOut}
      onPress={() => { sfx("tap"); onPress?.(); }} onLongPress={() => say(label)} delayLongPress={600}>
      <PaperSheet seed={seed} shape="disc" w={d} h={d} fill={fill} pressed={p.v} contentStyle={{ alignItems: "center", justifyContent: "center" }}>
        {children}
      </PaperSheet>
    </Pressable>
  );
}

export function SpeakerButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = 104 * s;
  return <Disc d={d} fill={tone.pond} seed="speaker" label="Hear it again" onPress={onPress}><KidIcon name="speaker" size={Math.max(40, d * 0.5)} /></Disc>;
}

export function IconSquare({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  const s = useScale();
  const d = size.homeButton * s;
  const p = usePressValue();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={p.onPressIn} onPressOut={p.onPressOut}
      onPress={() => { sfx("tap"); onPress(); }} onLongPress={() => say(label)} delayLongPress={600}>
      <PaperSheet seed={`sq-${icon}`} w={d} h={d} fill={paper.white} pressed={p.v} contentStyle={{ alignItems: "center", justifyContent: "center" }}>
        <Glyph name={icon} size={Math.max(40, 50 * s)} color={tone.tomato} />
      </PaperSheet>
    </Pressable>
  );
}

/** The current game's badge. Still (it used to wiggle forever). */
export function GameChip({ icon, r }: { icon: IconName; r: Role }) {
  const s = useScale();
  const d = size.gameChip * s;
  return (
    <View style={{ marginLeft: 16 * s }}>
      <PaperSheet seed={`chip-${icon}`} shape="disc" w={d} h={d} fill={candy[r]} contentStyle={{ alignItems: "center", justifyContent: "center" }}>
        <Glyph name={icon} size={Math.max(40, 40 * s)} color={inkOn(r)} />
      </PaperSheet>
    </View>
  );
}

/** The big green "next" circle. It arrives once (appear) and then stays still. */
export function ContinueButton({ onPress }: { onPress: () => void }) {
  const s = useScale();
  const d = size.continue * s;
  const v = usePop();
  return (
    <Animated.View style={{ position: "absolute", right: 40 * s, bottom: 40 * s, opacity: v.interpolate({ inputRange: [0.6, 1], outputRange: [0, 1] }),
      transform: [{ translateY: v.interpolate({ inputRange: [0.6, 1], outputRange: [appear.rise, 0] }) }] }}>
      <TapCue round>
        <Disc d={d} fill={tone.leaf} seed="continue" label="Next" onPress={onPress}><KidIcon name="next" size={d * 0.56} /></Disc>
      </TapCue>
    </Animated.View>
  );
}

export function BigButton({ label, icon, r = "action", onPress, quiet, disabled }: { label: string; icon?: IconName; r?: Role; onPress: () => void; quiet?: boolean; disabled?: boolean }) {
  const s = useScale();
  const fill = quiet ? paper.white : candy[r];
  const fg = quiet ? ink.base : inkOn(r);
  const p = usePressValue();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPressIn={p.onPressIn} onPressOut={p.onPressOut}
      onPress={() => { sfx("tap"); onPress(); }} onLongPress={() => say(label)} delayLongPress={600} style={{ opacity: disabled ? 0.45 : 1 }}>
      <PaperSheet seed={`bb-${label}`} fill={fill} pressed={p.v}
        contentStyle={[styles.bigButton, { minHeight: 84 * s, paddingHorizontal: 30 * s, paddingVertical: 10 * s }]}>
        {icon && <View style={{ marginRight: 12 * s }}><Glyph name={icon} size={Math.max(40, 40 * s)} color={quiet ? candy[r] : fg} /></View>}
        <Text style={{ fontFamily: font.uiBold, fontSize: 30 * s, color: fg }}>{label}</Text>
      </PaperSheet>
    </Pressable>
  );
}

// ---------- progress ----------
/** @deprecated Dead since the lesson pennants; removed in the cleanup PR. */
export function StepDots({ total, current }: { total: number; current: number }) {
  const s = useScale();
  const d = 34 * s;
  return (
    <View style={[styles.row, { marginLeft: 16 * s, gap: 10 * s }]}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.circle, { width: d, height: d, backgroundColor: i < current ? tone.leaf : i === current ? tone.pond : paper.line }]} />
      ))}
    </View>
  );
}

/** A cut-paper star: marigold with a lighter center, or an empty paper-line star. */
export function PaperStar({ d, on = true, seed = "star" }: { d: number; on?: boolean; seed?: string }) {
  const pts: Pt[] = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const r = i % 2 ? 21 : 46;
    return [60 + Math.cos(a) * r, 64 + Math.sin(a) * r];
  });
  const dd = cutPoly(pts, seed, { jitter: 1.4, round: 3 });
  return (
    <Svg width={d} height={d} viewBox="0 0 124 124">
      {on && <Cut d={cutPoly(pts.map(([x, y]) => [x + 3, y + 4] as Pt), seed, { jitter: 1.4, round: 3 })} fill={paper.shadow} />}
      <Cut d={dd} fill={on ? tone.marigold : paper.line} />
      {on && <Cut d={cutPoly(pts.map(([x, y]) => [60 + (x - 60) * 0.42, 62 + (y - 64) * 0.42] as Pt), `${seed}-in`, { jitter: 0.8, round: 2 })} fill={toneTint.marigold} />}
    </Svg>
  );
}

function PopStar({ on, d, delay, seed }: { on: boolean; d: number; delay: number; seed: string }) {
  const v = useRef(new Animated.Value(on ? 0 : 1)).current;
  const calm = useCalm();
  useEffect(() => {
    if (!on) return;
    if (calm) { Animated.timing(v, { toValue: 1, duration: 200, delay, useNativeDriver: false }).start(); return; }
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, ...settle, useNativeDriver: false })]).start();
  }, [on, delay, v, calm]);
  return (
    <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : -d * 0.6, 0] }) }] }}>
      <PaperStar d={d} on={on} seed={seed} />
    </Animated.View>
  );
}

export function StarRow({ filled, total = 3, big }: { filled: number; total?: number; big?: boolean }) {
  const s = useScale();
  return (
    <View style={[styles.row, { gap: 6 * s }]}>
      {Array.from({ length: total }, (_, i) => (
        <PopStar key={i} on={i < filled} seed={`row-star-${i}`} d={(big ? (i === 1 ? 160 : 125) : 46) * s} delay={big ? i * celebration.starGapMs : 0} />
      ))}
    </View>
  );
}

export function PawRow({ filled, total = 7 }: { filled: number; total?: number }) {
  const s = useScale();
  return (
    <View style={[styles.row, { gap: 6 * s, flexWrap: "wrap" }]}>
      {Array.from({ length: total }, (_, i) => (
        <PaperSheet key={i} seed={`paw-${i}`} shape="disc" w={40 * s} h={40 * s} shadow={i < filled} fill={i < filled ? party[i % party.length] : paper.line}
          contentStyle={{ alignItems: "center", justifyContent: "center" }}>
          <KidIcon name="paw" size={26 * s} color={i < filled ? paper.white : paper.cream} />
        </PaperSheet>
      ))}
    </View>
  );
}

// ---------- characters ----------
/** Kid name of a tier friend ("Bunny"), never the tier jargon. */
export const tierShortName = (level: number) => FRIEND_NAMES[level] ?? TIERS[level - 1].name.replace(/^The /, "");

/** Compat: the tier friend. `bob` is ignored (no ambient motion). */
export function AvatarBadge({ level, size: d, silhouette }: { level: number; size: number; silhouette?: boolean; bob?: boolean }) {
  return <FriendArt level={level} size={d} silhouette={silhouette} />;
}

/** One shared watcher for every useTalking() on screen (not one timer per Pip). */
type Speaking = { subscribeSpeaking?: (cb: (on: boolean) => void) => () => void };
const talkSubs = new Set<(on: boolean) => void>();
let talkTimer: ReturnType<typeof setInterval> | null = null;
let talkLast = false;
function watchTalking(cb: (on: boolean) => void): () => void {
  // WS3's audio engine pushes speaking changes; use it when it is there (no timer at all).
  const sub = (audio as Speaking).subscribeSpeaking;
  if (sub) return sub(cb);
  talkSubs.add(cb);
  if (!talkTimer) {
    talkTimer = setInterval(() => {
      const now = isSpeaking();
      if (now !== talkLast) { talkLast = now; talkSubs.forEach((f) => f(now)); }
    }, 150);
  }
  return () => {
    talkSubs.delete(cb);
    if (!talkSubs.size && talkTimer) { clearInterval(talkTimer); talkTimer = null; }
  };
}

/** True while the voice is playing (event driven, no polling). */
export function useTalking() {
  const [on, setOn] = useState(isSpeaking);
  useEffect(() => {
    setOn(isSpeaking());
    return subscribeSpeaking(setOn);
  }, []);
  return on;
}

/** Pip on his own (no note). */
export function PipFigure({ mood, d }: { mood: PipMood; d: number }) {
  const talking = useTalking();
  return <PipArt mood={mood} d={d} talking={talking} />;
}

/**
 * The speech note: torn white paper with a big tomato speaker and sound waves that move while Pip
 * talks. Tap it to hear the line again.
 * Removed for readability by young users: the note used to print `line` as a sentence. Pip still
 * says every line out loud, and screen readers still get it as the label; the wording lives in
 * src/lib/copy/ and can be reused for an adult-facing help screen.
 */
export function PipNote({ line, onPress, width }: { line: string; onPress: () => void; width: number }) {
  const s = useScale();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const tail = 22 * s;
  const seed = `note-${Math.round((box?.w ?? 0) / 40)}`;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={line} onPress={onPress}
      onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; if (!box || Math.abs(box.w - w) > 1 || Math.abs(box.h - h) > 1) setBox({ w, h }); }}
      style={{ maxWidth: width, alignSelf: "flex-start", paddingBottom: tail }}>
      {box && (
        <Svg width={box.w + 8} height={box.h + 8} style={{ position: "absolute", left: 0, top: 0 }}>
          <Cut d={tornNote(box.w, box.h, seed, { tail, tailX: 70 * s })} fill={paper.shadow} />
          <Cut d={tornNote(box.w - 3, box.h - 4, seed, { tail: tail - 2, tailX: 68 * s })} fill={paper.white} />
        </Svg>
      )}
      <View style={[styles.row, { paddingHorizontal: 24 * s, paddingTop: 16 * s, paddingBottom: 14 * s, gap: 10 * s }]}>
        <KidIcon name="speaker" size={Math.max(40, 52 * s)} color={tone.tomato} />
        <SoundWaves h={Math.max(34, 46 * s)} />
      </View>
    </Pressable>
  );
}

/** Three bars beside the speaker: they bounce while the voice plays and rest low otherwise. */
function SoundWaves({ h }: { h: number }) {
  const talking = useTalking();
  const still = useCalm();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!talking || still) { v.setValue(0); return; }
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }));
    a.start();
    return () => { a.stop(); v.setValue(0); };
  }, [talking, still, v]);
  const w = h * 0.2;
  return (
    <View style={[styles.row, { height: h, gap: w * 0.6 }]}>
      {[0, 1, 2].map((i) => {
        const phase = i / 3;
        const scaleY = v.interpolate({ inputRange: [0, phase, phase + 0.33, 1], outputRange: [0.35, 0.35, 1, 0.35], extrapolate: "clamp" });
        return <Animated.View key={i} style={{ width: w, height: h * (0.55 + i * 0.22), borderRadius: w, backgroundColor: talking ? tone.tomato : paper.line, transform: [{ scaleY: talking && !still ? scaleY : 0.6 }] }} />;
      })}
    </View>
  );
}

/** Pip in the corner. Hops once on a new line and the note unfolds (calm: a fade). Never sways. */
export function Pip({ line, mood = "talking", speak }: { line: string; mood?: PipMood; speak?: () => void }) {
  const s = useScale();
  const replay = speak ?? (() => say(line));
  const calm = useCalm();
  const talking = useTalking();
  const hop = useRef(new Animated.Value(0)).current;
  const note = useRef(new Animated.Value(1)).current;
  // CorrectBurst's third part: Pip jumps and cheers on every right answer (celebrate()), for about
  // 800 ms. Calm / reduced motion: he just cheers, no jump.
  const [cheer, setCheer] = useState(false);
  useEffect(() => onCelebrate(() => {
    setCheer(true);
    setTimeout(() => setCheer(false), 800);
    if (calm) return;
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: -34 * s, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.spring(hop, { toValue: 0, damping: 9, stiffness: 220, useNativeDriver: false }),
    ]).start();
  }), [calm, hop, s]);
  useEffect(() => {
    if (!line) return;
    note.setValue(0);
    Animated.timing(note, { toValue: 1, duration: promptMotion.unfoldMs, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    if (calm) return;
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: -promptMotion.hop * s, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.spring(hop, { toValue: 0, ...settle, useNativeDriver: false }),
    ]).start();
  }, [line]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 24 * s, bottom: 18 * s, width: 440 * s, zIndex: 10 }}>
      {line ? (
        <Animated.View style={{ opacity: note.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform: calm ? [] : [{ scaleY: note.interpolate({ inputRange: [0, 1], outputRange: [promptMotion.unfoldFrom, 1] }) }], transformOrigin: "bottom left" } as unknown as ViewStyle}>
          <PipNote line={line} onPress={replay} width={440 * s} />
        </Animated.View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Pip" onPress={replay} style={{ alignSelf: "flex-start", marginLeft: 6 * s, marginTop: -4 * s }}>
        <Animated.View style={{ transform: [{ translateY: hop }] }}>
          <PipArt mood={cheer ? "cheering" : mood} d={size.pip * s} talking={talking} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

// ---------- motion helpers ----------
/** Arrives once: 0.6 to 1 over motion.appear (callers map it to a fade and a small rise). */
export function usePop() {
  const v = useRef(new Animated.Value(0.6)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: appear.ms, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); }, [v]);
  return v;
}

/** Miss: a short side-to-side nudge (calm: still). */
export function useWobble(): [Animated.Value, () => void] {
  const x = useRef(new Animated.Value(0)).current;
  const calm = useCalm();
  const run = () => {
    if (calm) return;
    Animated.sequence([5, -5, 3, 0].map((v) => Animated.timing(x, { toValue: v, duration: 60, useNativeDriver: false }))).start();
  };
  return [x, run];
}

/** Compat: a one-time pop of a few paper bits (it used to twinkle forever). */
export function Sparkles({ d }: { d: number }) {
  const calm = useCalm();
  if (calm) return null;
  return <PaperBurst w={d} h={d} seed={`sp-${Math.round(d)}`} />;
}

/** Paper confetti from the top edge only, once, about 600 ms. Skipped in calm mode. */
export function Confetti({ count = 18, quick }: { count?: number; quick?: boolean }) {
  const { width, height } = useWindowDimensions();
  const calm = useCalm();
  const v = useRef(new Animated.Value(0)).current;
  const bits = useRef(Array.from({ length: Math.min(count, 24) }, (_, i) => {
    const r = rng(`confetti-${i}`);
    return {
      x: r(), fall: 0.12 + r() * (quick ? 0.16 : 0.26), drift: (r() - 0.5) * 60, spin: (r() - 0.5) * 260, c: party[i % party.length], w: 14 + r() * 10,
      d: cutPoly([[0, 0], [10, 1], [9.5, 6.5], [0.5, 7]], `cf-${i}`, { jitter: 1, round: 1 }),
    };
  })).current;
  useEffect(() => {
    if (calm) return;
    Animated.timing(v, { toValue: 1, duration: celebration.confettiMs + (quick ? 0 : 250), easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [calm, v, quick]);
  if (calm) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 20 }]}>
      {bits.map((b, i) => (
        <Animated.View key={i} style={{
          position: "absolute", left: b.x * width, top: -20,
          opacity: v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, height * b.fall] }) },
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, b.drift] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.spin}deg`] }) },
          ],
        }}>
          <Svg width={b.w} height={b.w * 0.7} viewBox="0 0 10 7"><Cut d={b.d} fill={b.c} /></Svg>
        </Animated.View>
      ))}
    </View>
  );
}

/** Compat: the leaf check stamp landing on a card corner. */
export function CheckBadge({ d }: { d: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 180, easing: Easing.out(Easing.back(1.4)), useNativeDriver: false }).start(); }, [v]);
  const dd = Math.max(44, d);
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: -dd * 0.35, right: -dd * 0.35, opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
      transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.25, 1] }) }] }}>
      <CheckStamp d={dd} />
    </Animated.View>
  );
}

/** @deprecated Dead code; removed in the cleanup PR. */
export function PurdueStamp() {
  return (
    <View style={[styles.row, { backgroundColor: ink.base, borderRadius: radius.chip, paddingHorizontal: 10, paddingVertical: 4 }]}>
      <Text style={{ color: tone.sand, fontFamily: font.adultBold, fontSize: 13 }}>Made by Purdue EPICS</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper.cream, overflow: "hidden" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 5 },
  row: { flexDirection: "row", alignItems: "center" },
  circle: { borderRadius: 999, alignItems: "center", justifyContent: "center" },
  // Old screens' cards: warm paper, a hairline edge and a flat stacked shadow (no blur).
  card: { backgroundColor: paper.white, borderColor: paper.line, borderWidth: border.rest, borderRadius: radius.card, ...shadow.card },
  pill: { backgroundColor: paper.white, borderColor: paper.line, borderWidth: border.rest, borderRadius: radius.card, ...shadow.card },
  bigButton: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
