// Welcome: a cork bulletin board. Each reader is a paper card pinned to the board, showing the
// child's own animal (identity, A-P0-4), set loose and tilted by its seed. Pip peeks from behind a
// bush. Grown-up controls are two small kraft tags in the corner, on purpose quiet.
import { TapCue } from "../src/components/cues";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { PipArt } from "../src/art/Pip";
import { Bush } from "../src/art/scenes";
import { tiltFor, rng } from "../src/art/paper";
import { GrownUpGate } from "../src/components/Gate";
import { PaperStar, PipNote, SpeakerButton, useTalking } from "../src/components/kit";
import { FriendArt, PaperPress, PaperScreen, ReaderArt, useScale } from "../src/components/ui";
import { BoardFrame, Bunting, CorkFlecks, PaperTag, Pin, PinnedCutout, PinnedPainting, TitleStrip } from "../src/components/ui/Props";
import { say } from "../src/lib/audio/audio";
import { SHELL } from "../src/lib/copy/shell";
import { tierForLesson } from "../src/lib/progression/xp";
import { type Profile, useProfiles } from "../src/store/profiles";
import { font, ink, paper, tone } from "../src/theme/tokens";

const APP_NAME: string = String(process.env.EXPO_PUBLIC_APP_NAME || "Lit Labs");
/** Kids never see numbers: "Sunny Otter 42" is shown as "Sunny Otter". */
const kidName = (nick: string) => nick.replace(/\s*\d+\s*$/, "").trim() || nick;
const PIN_COLORS = [tone.tomato, tone.pond, tone.leaf, tone.plum, tone.rose];

function ReaderCard({ p, w, h, onPress }: { p: Profile; w: number; h: number; onPress: () => void }) {
  const s = useScale();
  const level = tierForLesson(p.currentLesson).level;
  const art = Math.max(150, w * 0.75);
  const fs = Math.max(18, w * 0.103);
  return (
    <View>
      <PaperPress seed={`reader-${p.id}`} w={w} h={h} tilt={tiltFor(p.id)} fill={paper.white} label={kidName(p.nickname)}
        onPress={onPress} contentStyle={{ alignItems: "center", justifyContent: "center", gap: 6 * s, paddingTop: 14 * s }}>
        <ReaderArt nickname={p.nickname} size={art} />
        <Text numberOfLines={2} style={{ fontFamily: font.display, fontSize: fs, lineHeight: fs * 1.18, color: ink.base, textAlign: "center", paddingHorizontal: 10 * s }}>
          {kidName(p.nickname)}
        </Text>
      </PaperPress>
      <View pointerEvents="none" style={{ position: "absolute", right: -6 * s, bottom: -10 * s }}>
        <FriendArt level={level} size={Math.max(44, w * 0.25)} />
      </View>
      <View pointerEvents="none" style={{ position: "absolute", left: w / 2 - 13 * s, top: -8 * s }}>
        <Pin d={Math.max(20, 26 * s)} seed={`pin-${p.id}`} color={PIN_COLORS[Math.floor(rng(p.id)() * PIN_COLORS.length)]} />
      </View>
    </View>
  );
}

export default function Welcome() {
  const s = useScale();
  const { width: W, height: H } = useWindowDimensions();
  const profiles = useProfiles((st) => st.profiles);
  const setActive = useProfiles((st) => st.setActive);
  const [gate, setGate] = useState<null | "add" | "grownups">(null);
  const talking = useTalking();
  const line = profiles.length ? SHELL.welcomeReaders : SHELL.welcomeEmpty;
  useEffect(() => { say(line); }, [line]);

  const frame = 18 * s;
  // one or two readers get bigger cards, so the board never looks empty
  const big = profiles.length <= 1 ? 1.22 : profiles.length === 2 ? 1.12 : 1;
  const cardW = 214 * s * big, cardH = 262 * s * big;
  const gapX = 46 * s, gapY = 40 * s;
  const cols = Math.max(1, Math.min(profiles.length, Math.floor((W - 2 * frame - 120 * s) / (cardW + gapX)), 5));
  const rows = Math.max(1, Math.ceil(profiles.length / cols));
  // the card block sits centered between the title and Pip; decorations go only where it is not
  const blockW = cols * cardW + (cols - 1) * gapX + 30 * s;
  const blockH = rows * cardH + (rows - 1) * gapY + 60 * s;
  const blockCY = (120 * s + H - 230 * s) / 2;
  const block = { x0: (W - blockW) / 2, x1: (W + blockW) / 2, y0: blockCY - blockH / 2, y1: blockCY + blockH / 2 };
  const clear = (x: number, y: number, w: number, h: number) =>
    profiles.length > 0 && (x + w < block.x0 || x > block.x1 || y + h < block.y0 || y > block.y1);
  const decor = [
    { key: "painting", x: W - 300 * s, y: 150 * s, w: 220 * s, h: 190 * s, el: <PinnedPainting w={210 * s} seed="board-painting" tilt={4} /> },
    { key: "leaf", x: 70 * s, y: 170 * s, w: 130 * s, h: 130 * s, el: <PinnedCutout kind="leaf" d={130 * s} seed="board-leaf" color={tone.leaf} tilt={-14} /> },
    { key: "heart", x: W - 520 * s, y: 330 * s, w: 120 * s, h: 120 * s, el: <PinnedCutout kind="heart" d={116 * s} seed="board-heart" color={tone.rose} tilt={8} /> },
    { key: "star", x: 250 * s, y: 130 * s, w: 110 * s, h: 110 * s, el: <View style={{ transform: [{ rotate: "-10deg" }] }}><PaperStar d={104 * s} seed="board-star" /></View> },
  ];
  const play = (p: Profile) => {
    setActive(p.id);
    router.push(p.placementLesson === null && p.completed.length === 0 ? "/placement" : "/home");
  };

  return (
    <PaperScreen variant="board">
      <CorkFlecks w={W} h={H} />
      <BoardFrame w={W} h={H} t={frame} />

      <View pointerEvents="none" style={{ position: "absolute", left: 300 * s, top: frame - 2 }}>
        <Bunting w={W - 300 * s - 150 * s} sag={46 * s} flag={44 * s} seed="board-bunting" />
      </View>
      {decor.filter((d) => clear(d.x, d.y, d.w, d.h)).map((d) => (
        <View key={d.key} pointerEvents="none" style={{ position: "absolute", left: d.x, top: d.y }}>{d.el}</View>
      ))}
      <View style={{ position: "absolute", left: 54 * s, top: 40 * s, zIndex: 3 }}>
        <TitleStrip text={APP_NAME} size={58 * s} />
      </View>
      <View style={{ position: "absolute", right: 44 * s, top: 34 * s, zIndex: 3 }}>
        <SpeakerButton onPress={() => say(line)} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", paddingTop: 120 * s, paddingBottom: 230 * s }}>
        {profiles.length > 0 ? (
          <View style={{ width: cols * cardW + (cols - 1) * gapX, height: rows * cardH + (rows - 1) * gapY + 40 * s }}>
            {profiles.map((p, i) => {
              const c = i % cols, r = Math.floor(i / cols);
              const jr = rng(`spot-${p.id}`);
              // a loose arrangement: alternate cards sit lower, each nudged by its own seed
              const x = c * (cardW + gapX) + (jr() - 0.5) * 18 * s;
              const y = r * (cardH + gapY) + (c % 2 ? 34 * s : 0) + (jr() - 0.5) * 16 * s;
              return (
                <View key={p.id} style={{ position: "absolute", left: x, top: y }}>
                  {i === 0
                    ? <TapCue side="right"><ReaderCard p={p} w={cardW} h={cardH} onPress={() => play(p)} /></TapCue>
                    : <ReaderCard p={p} w={cardW} h={cardH} onPress={() => play(p)} />}
                </View>
              );
            })}
          </View>
        ) : (
          <TapCue side="right">
            <PaperPress seed="reader-empty" w={cardW} h={cardH} tilt={-2} fill={paper.white} label="Add a reader" onPress={() => setGate("add")}
              contentStyle={{ alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: font.displayHeavy, fontSize: 120 * s, color: paper.line }}>?</Text>
            </PaperPress>
          </TapCue>
        )}
      </ScrollView>

      {/* Pip peeks from behind a bush, bottom left */}
      <View pointerEvents="box-none" style={{ position: "absolute", left: 30 * s, bottom: 0, zIndex: 4, flexDirection: "row", alignItems: "flex-end" }}>
        <View style={{ width: 290 * s, height: 270 * s }}>
          <View style={{ position: "absolute", left: 46 * s, top: 0 }}><PipArt mood="waving" d={210 * s} talking={talking} /></View>
          <View style={{ position: "absolute", left: 0, bottom: -40 * s }}><Bush size={290 * s} seed="welcome-bush" /></View>
        </View>
        <View style={{ marginLeft: -30 * s, marginBottom: 150 * s }}>
          <PipNote line={line} onPress={() => say(line)} width={470 * s} />
        </View>
      </View>

      {/* grown-up tags */}
      <View style={{ position: "absolute", right: 44 * s, bottom: 40 * s, zIndex: 4, alignItems: "flex-end", gap: 18 * s }}>
        <PaperTag label="Add a reader" icon="plus" seed="tag-add" tilt={-3} onPress={() => setGate("add")} />
        <PaperTag label="Grown-ups" icon="key" seed="tag-grownups" tilt={2} onPress={() => setGate("grownups")} />
      </View>

      <GrownUpGate visible={gate !== null} onCancel={() => setGate(null)} onPass={() => { const g = gate; setGate(null); router.push(g === "add" ? "/add-reader" : "/grownups"); }} />
    </PaperScreen>
  );
}
