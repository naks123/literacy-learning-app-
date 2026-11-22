// Home: a landscape picture-book spread. Torn hills fill the lower part; a path of paper stepping
// stones winds left to right. Finished stones carry a paper star, skipped ones stay plain, the
// current stone holds the child's own animal with one big Play circle beside it, and the path ends
// at a paper gate with the next friend's silhouette. No numbers anywhere. My Zoo and My Sounds are
// two wooden signposts at the left edge. Nothing moves on its own.
import { TapCue } from "../src/components/cues";
import { Redirect, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Svg, { G } from "react-native-svg";
import { Cut, Stacked } from "../src/art/cut";
import { brushStroke, cutBlob, cutPoly, cutStrip, type Pt } from "../src/art/paper";
import { Bush, Land, PaperCloud, PaperFlower, PaperTree, designedLayer } from "../src/art/scenes";
import { GrownUpGate } from "../src/components/Gate";
import { PaperStar, Pip, SpeakerButton } from "../src/components/kit";
import { FriendArt, KidButton, PaperScreen, ReaderArt, useAttention, useScale } from "../src/components/ui";
import { PaperTag, Signpost } from "../src/components/ui/Props";
import { say } from "../src/lib/audio/audio";
import { BUTTON_SAY, SHELL } from "../src/lib/copy/shell";
import { pipLine } from "../src/lib/copy/pip";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useActive } from "../src/store/profiles";
import { paper, shade, tone, toneDeep, toneTint } from "../src/theme/tokens";

type StoneKind = "done" | "skipped" | "current" | "ahead";

/** A smooth line through points (Catmull-Rom), sampled every few px, for the trail strip. */
function smoothLine(pts: Pt[], per = 8): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const c = (a: number, b: number, c_: number, d: number) => 0.5 * (2 * b + (-a + c_) * t + (2 * a - 5 * b + 4 * c_ - d) * t2 + (-a + 3 * b - 3 * c_ + d) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * One flat paper stepping stone: a grey slate base with a lighter top face cut a little smaller
 * and set up and to the left, so it reads as a stone, not a cloud.
 */
function Stone({ w, kind, seed }: { w: number; kind: StoneKind; seed: string }) {
  const h = w * 0.5;
  const base = kind === "ahead" ? paper.line : shade(toneTint.night, -0.08);
  const top = kind === "current" ? toneTint.tomato : kind === "ahead" ? paper.cream : shade(toneTint.night, 0.42);
  return (
    <Svg width={w + 6} height={h + 6} viewBox={`0 0 ${w + 6} ${h + 6}`}>
      <G transform="translate(3 4)"><Cut d={cutBlob(w / 2, h / 2, w / 2 - 1, h / 2 - 1, seed, { n: 12, wob: 0.05 })} fill={kind === "ahead" ? paper.shadow : toneDeep.sand} /></G>
      <Cut d={cutBlob(w / 2, h / 2, w / 2 - 1, h / 2 - 1, seed, { n: 12, wob: 0.05 })} fill={base} />
      <Cut d={cutBlob(w / 2 - 3, h / 2 - 4, w / 2 - 8, h / 2 - 9, `${seed}-top`, { n: 11, wob: 0.06 })} fill={top} />
      {kind !== "ahead" && <Cut d={brushStroke([[w * 0.28, h * 0.36], [w * 0.45, h * 0.3], [w * 0.62, h * 0.32]], 4, `${seed}-b`)} fill={shade(top, 0.3)} />}
    </Svg>
  );
}

/** The paper gate at the end of the path: two posts and closed slats, the next friend waiting behind. */
function FriendGate({ level, d }: { level: number | null; d: number }) {
  const gw = d * 1.05, gh = d * 0.62;
  const slats = Array.from({ length: 5 }, (_, i) => {
    const x = gw * (0.14 + i * 0.18);
    return <Cut key={i} d={cutPoly([[x, gh * 0.12], [x + gw * 0.12, gh * 0.08], [x + gw * 0.12, gh], [x, gh]], `gate-slat-${i}`, { jitter: 0.8, round: 3 })} fill={tone.sand} />;
  });
  return (
    <View style={{ width: gw, height: d * 1.1, alignItems: "center" }}>
      <View style={{ position: "absolute", top: 0 }}>
        {level ? <FriendArt level={level} size={d * 0.88} silhouette /> : <PaperStar d={d * 0.8} seed="gate-star" />}
      </View>
      <Svg width={gw + 6} height={gh + 6} style={{ position: "absolute", bottom: 0 }}>
        <Stacked>
          {slats}
          <Cut d={cutPoly([[0, gh * 0.3], [gw, gh * 0.24], [gw, gh * 0.38], [0, gh * 0.44]], "gate-rail-1", { jitter: 0.8, round: 2 })} fill={toneDeep.sand} />
          <Cut d={cutPoly([[0, gh * 0.7], [gw, gh * 0.66], [gw, gh * 0.8], [0, gh * 0.84]], "gate-rail-2", { jitter: 0.8, round: 2 })} fill={toneDeep.sand} />
          <Cut d={cutPoly([[0, 0], [gw * 0.1, 0], [gw * 0.1, gh], [0, gh]], "gate-post-l", { jitter: 0.6, round: 2 })} fill={toneDeep.sand} />
          <Cut d={cutPoly([[gw * 0.9, 0], [gw, 0], [gw, gh], [gw * 0.9, gh]], "gate-post-r", { jitter: 0.6, round: 2 })} fill={toneDeep.sand} />
        </Stacked>
      </Svg>
    </View>
  );
}

export default function Home() {
  const p = useActive();
  const s = useScale();
  const { width: W, height: H } = useWindowDimensions();
  const [gate, setGate] = useState(false);

  const lessonN = p?.currentLesson ?? 1;
  const tier = tierForLesson(lessonN);
  const next = TIERS[tier.level] ?? null;
  const stonesLeft = tier.endingLesson - lessonN + 1;
  const [hello] = useState(() => pipLine("homeGreeting"));
  const line = !next ? `${hello} ${SHELL.superReader}` : stonesLeft <= 3 ? `${hello} ${SHELL.nextFriendNear}` : hello;
  const attention = useAttention(p ? lessonN : null);

  useEffect(() => { if (p) say(line); }, [line, p]);

  // A window of up to 6 stones from this friend's stretch of the path, ending at the gate.
  const stops = useMemo(() => {
    const first = Math.max(tier.startingLesson, Math.min(lessonN - 2, tier.endingLesson - 5));
    return Array.from({ length: Math.min(6, tier.endingLesson - first + 1) }, (_, i) => first + i);
  }, [lessonN, tier.startingLesson, tier.endingLesson]);

  if (!p) return <Redirect href="/" />;

  const kindOf = (l: number): StoneKind =>
    l === lessonN ? "current" : p.completed.includes(l) ? "done" : l < lessonN ? "skipped" : "ahead";

  // The land, designed for this spread: a far teal hill, a leaf hill that rises at the left where
  // the signposts stand, and a kraft field in front that carries the trail.
  const farY = (x: number) => H * 0.47 - Math.max(0, Math.sin((x / W) * Math.PI * 2.1 + 0.9)) * H * 0.09;
  const midY = (x: number) => {
    const t = x / W;
    return H * (0.6 - 0.1 * Math.exp(-((t - 0.1) ** 2) / 0.03) + 0.03 * Math.sin(t * 7.5 + 1));
  };
  const fieldY = (x: number) => H * (0.71 + 0.025 * Math.sin((x / W) * Math.PI * 2.2 + 2.1));
  const land = [
    designedLayer(W, farY, "home-far", toneTint.leaf, { strokes: 1 }, s),
    designedLayer(W, midY, "home-mid", shade(tone.leaf, 0.16), { strokes: 2, tufts: Math.round(W / 110) }, s),
    designedLayer(W, fieldY, "home-field", paper.kraft, { strokes: 4, tufts: Math.round(W / 160), tuftColor: shade(tone.leaf, 0.1) }, s),
  ];

  // stones wind across the field, from right of Pip to the gate
  const x0 = 500 * s, x1 = W - 170 * s;
  const n = stops.length;
  const pos = (i: number): Pt => [x0 + ((x1 - x0) * i) / n, H * 0.83 + Math.sin(i * 1.15 + 0.2) * H * 0.05];
  const trail = smoothLine([[x0 - 230 * s, H + 50 * s], ...Array.from({ length: n }, (_, i) => pos(i)), [pos(n)[0], pos(n)[1] - 30 * s]]);
  const stoneW = 132 * s;
  const playD = Math.max(150, 164 * s);
  const ci = stops.indexOf(lessonN);
  const signX = 24 * s;
  const signW = 214 * s, signH = 100 * s;
  // each signpost's post runs down into the leaf hill
  const postFor = (cx: number, boardTop: number) => (midY(cx) + 22 * s - boardTop - signH) / s;
  const signTop = H * 0.2;

  return (
    <PaperScreen variant="scene" hills={0} sunX={W * 0.6}>
      {/* sky: two static paper clouds */}
      <View pointerEvents="none" style={{ position: "absolute", left: W * 0.3, top: 54 * s }}><PaperCloud size={170 * s} seed="home-cloud-a" /></View>
      <View pointerEvents="none" style={{ position: "absolute", left: W * 0.73, top: 140 * s }}><PaperCloud size={120 * s} seed="home-cloud-b" /></View>

      {/* far hill, its trees, then the leaf hill and the field with the trail */}
      <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Land layer={land[0]} bottom={H + 20} s={s} />
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", left: W * 0.8, top: farY(W * 0.84) - 150 * s }}><PaperTree size={118 * s} seed="home-tree-a" /></View>
      <View pointerEvents="none" style={{ position: "absolute", left: W * 0.9, top: farY(W * 0.93) - 98 * s }}><PaperTree size={76 * s} seed="home-tree-b" crown={tone.teal} deep={toneDeep.teal} /></View>
      <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Land layer={land[1]} bottom={H + 20} s={s} />
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", left: W * 0.5, top: midY(W * 0.55) - 64 * s }}><Bush size={120 * s} seed="home-bush-a" /></View>
      <Svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
        <Land layer={land[2]} bottom={H + 20} s={s} />
        {/* the trail: a torn strip of darker kraft with a white core on its edges and painted ruts */}
        <Cut d={cutStrip(trail, 92 * s, "home-trail-rim")} fill={paper.white} />
        <Cut d={cutStrip(trail, 84 * s, "home-trail")} fill={shade(tone.sand, -0.12)} />
      </Svg>

      {/* flowers in the field */}
      {[[0.33, 0.97, tone.rose], [0.365, 0.99, tone.marigold], [0.95, 0.96, tone.plum], [0.6, 1.0, tone.pond]].map(([fx, fy, c], i) => (
        <View key={i} pointerEvents="none" style={{ position: "absolute", left: W * (fx as number), top: H * (fy as number) - 76 * s }}>
          <PaperFlower size={50 * s} seed={`home-flower-${i}`} petal={c as string} />
        </View>
      ))}

      {/* top right: quiet grown-ups tag, speaker */}
      <View style={{ position: "absolute", right: 40 * s, top: 30 * s, flexDirection: "row", alignItems: "center", gap: 26 * s, zIndex: 5 }}>
        <PaperTag label="Grown-ups" icon="key" seed="home-grownups" tilt={2} onPress={() => setGate(true)} />
        <SpeakerButton onPress={() => say(line)} />
      </View>

      {/* left edge: two wooden signposts planted in the leaf hill */}
      <View style={{ position: "absolute", left: signX, top: signTop, zIndex: 5 }}>
        <Signpost icon="zoo" label="My Zoo" fill={tone.leaf} seed="sign-zoo" post={postFor(signX + signW / 2, signTop)} onPress={() => router.push("/zoo")} />
      </View>
      <View style={{ position: "absolute", left: signX + signW + 6 * s, top: signTop + 36 * s, zIndex: 5 }}>
        <Signpost icon="sounds" label="My Sounds" fill={tone.marigold} seed="sign-sounds" flip post={postFor(signX + signW * 1.5, signTop + 36 * s)} onPress={() => router.push("/sounds")} />
      </View>

      {/* stepping stones */}
      {stops.map((l, i) => {
        const [x, y] = pos(i);
        const kind = kindOf(l);
        const w = kind === "current" ? stoneW * 1.35 : stoneW;
        const stone = (
          <View style={{ width: w + 6, height: w * 0.5 + 6 }}>
            <Stone w={w} kind={kind} seed={`stone-${l}`} />
            {kind === "done" && (
              <View pointerEvents="none" style={{ position: "absolute", left: w / 2 - 30 * s, top: -24 * s }}>
                <PaperStar d={60 * s} seed={`stone-star-${l}`} />
              </View>
            )}
          </View>
        );
        return (
          <View key={l} style={{ position: "absolute", left: x - w / 2, top: y - w * 0.25 }}>
            {kind === "done"
              ? <Pressable accessibilityRole="button" accessibilityLabel="Play this one again" onPress={() => router.push(`/lesson/${l}`)}>{stone}</Pressable>
              : stone}
          </View>
        );
      })}

      {/* the child's animal standing on the current stone, Play beside it */}
      {ci >= 0 && (() => {
        const [x, y] = pos(ci);
        const a = 156 * s;
        return (
          <>
            <View pointerEvents="none" style={{ position: "absolute", left: x - a / 2, top: y - a * 0.92 }}>
              <ReaderArt nickname={p.nickname} size={a} />
            </View>
            <View style={{ position: "absolute", left: x + a * 0.45, top: y - a * 0.92 - playD * 0.78, zIndex: 6 }}>
              <TapCue round side="right"><KidButton icon="paw" tone="tomato" label={BUTTON_SAY.play} d={playD} seed="home-play" attention={attention}
                onPress={() => router.push(`/lesson/${lessonN}`)} /></TapCue>
            </View>
          </>
        );
      })()}

      {/* the gate and the next friend */}
      {(() => {
        const [x, y] = pos(n);
        const d = 200 * s;
        return (
          <View pointerEvents="none" style={{ position: "absolute", left: x - d * 0.52, top: y - d * 0.98 }}>
            <FriendGate level={next?.level ?? null} d={d} />
          </View>
        );
      })()}

      {ci < 0 && (
        <View style={{ position: "absolute", left: W / 2 - playD / 2, top: H * 0.3 }}>
          <TapCue round side="right"><KidButton icon="paw" tone="tomato" label={BUTTON_SAY.play} d={playD} seed="home-play" attention={attention}
            onPress={() => router.push(`/lesson/${lessonN}`)} /></TapCue>
        </View>
      )}

      <Pip line={line} mood="waving" />
      <GrownUpGate visible={gate} onCancel={() => setGate(false)} onPass={() => { setGate(false); router.push("/grownups"); }} />
    </PaperScreen>
  );
}
