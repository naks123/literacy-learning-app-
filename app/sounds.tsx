// My Sounds: a sticker book. Two facing lined pages: round stickers for the sounds the child has
// learned (tap to hear), rectangular stickers for words, each with its picture. "Show a grown-up"
// turns the book into one full spread: "Look what I can read!". Words come only from lessons the
// child actually finished (never skipped ones) and only words that have a picture. Names keep
// their capital letter (A-P2-6). Taught letters are never rotated: only the paper under them tilts.
import { TapCue } from "../src/components/cues";
import { Redirect, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { Cut, Ink } from "../src/art/cut";
import { brushStroke, cutBlob, cutPoly, cutRect, tiltFor } from "../src/art/paper";
import { KidIcon, type KidIconName } from "../src/art/icons";
import { Confetti, PaperStar, Pip, SpeakerButton } from "../src/components/kit";
import { KidButton, PaperPress, PaperScreen, PaperSheet, ReaderArt, WordPicture, hasArt, useScale } from "../src/components/ui";
import { phonemeText, say } from "../src/lib/audio/audio";
import { lesson, picture } from "../src/lib/curriculum/data";
import { BUTTON_SAY, SHELL } from "../src/lib/copy/shell";
import { pipLine } from "../src/lib/copy/pip";
import { useActive } from "../src/store/profiles";
import { font, ink, paper, readText, shade, tone, toneDeep, toneFill, TONE_NAMES, type ToneName } from "../src/theme/tokens";

/** How a grapheme is printed: "_ck" shows as "ck", "a_e" as "a‿e". */
const show = (g: string) => g.replace(/^[-_]/, "").replace(/_/, "‿");
const STICKER_TONES: ToneName[] = TONE_NAMES.filter((t) => t !== "sand" && t !== "night");

type LessonLike = { decodableWords: string[]; kidWords?: string[] };

function useBook(completed: number[], skipped: number[]) {
  return useMemo(() => {
    const done = [...completed].filter((n) => !skipped.includes(n)).sort((a, b) => a - b);
    const sounds = new Map<string, string>();
    for (const n of done) for (const g of lesson(n).targetGraphemes) if (!sounds.has(g)) sounds.set(g, lesson(n).phoneme);
    const words = new Map<string, string>();
    for (const n of done) {
      const l = lesson(n) as unknown as LessonLike;
      // TODO(WS1 follow-up): kidWords (decodable minus the blocklist) replaces decodableWords.
      for (const w of l.kidWords ?? l.decodableWords) {
        const key = w.toLowerCase();
        if (!words.has(key) && (hasArt(w) || picture(w))) words.set(key, /^[A-Z]/.test(w) ? w : key);
      }
    }
    // pictures we drew ourselves first: they look best in the book
    const list = [...words.values()].sort((a, b) => Number(hasArt(b)) - Number(hasArt(a)));
    return { sounds: [...sounds.entries()], words: list };
  }, [completed, skipped]);
}

/**
 * A page of the sticker book: plain warm paper (not a ruled notebook), a faint printed picture
 * in the top corner that says what goes on this page, and a soft painted wash along the gutter.
 */
function Page({ w, h, side, icon, children }: { w: number; h: number; side: "l" | "r"; icon?: KidIconName; children: React.ReactNode }) {
  const s = useScale();
  const gx = side === "l" ? w - 14 : 14;
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} style={{ position: "absolute" }}>
        <Cut d={cutRect(w, h, `page-${side}`, 0.006)} fill={paper.white} />
        <Cut d={brushStroke([[gx, 18], [gx + (side === "l" ? -2 : 2), h * 0.5], [gx, h - 18]], 16, `gutter-wash-${side}`)} fill={paper.cream} />
      </Svg>
      {icon && (
        <View pointerEvents="none" style={{ position: "absolute", top: 14 * s, [side === "l" ? "left" : "right"]: 16 * s, opacity: 0.9 }}>
          <KidIcon name={icon} size={Math.max(40, 44 * s)} color={paper.line} />
        </View>
      )}
      {children}
    </View>
  );
}

function SoundSticker({ g, phoneme, d }: { g: string; phoneme: string; d: number }) {
  const t = STICKER_TONES[Math.abs(g.charCodeAt(0) + g.length) % STICKER_TONES.length];
  const text = show(g);
  // TODO(WS3/WS1): play phonemeItem(intro.phonemeIds) and print intro.show once those land.
  return (
    <PaperPress seed={`snd-${g}`} shape="disc" w={d} h={d} fill={toneFill[t]} rim={tone[t]} tilt={tiltFor(`snd-${g}`)} label={text}
      onPress={() => say(phonemeText(phoneme))} contentStyle={{ alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: font.readBold, fontSize: d * (text.length > 2 ? 0.34 : 0.46), color: ink.base, ...readText }}>{text}</Text>
    </PaperPress>
  );
}

function WordSticker({ word, w }: { word: string; w: number }) {
  const s = useScale();
  return (
    <PaperPress seed={`wd-${word}`} w={w} h={w * 1.08} fill={paper.white} rim={paper.line} tilt={tiltFor(`wd-${word}`)} label={word}
      onPress={() => say(word)} contentStyle={{ alignItems: "center", justifyContent: "center", gap: 2 * s }}>
      <WordPicture word={word} size={w * 0.66} />
      <Text style={{ fontFamily: font.readBold, fontSize: w * 0.2, color: ink.base, ...readText }}>{word}</Text>
    </PaperPress>
  );
}

/** An empty sticker spot: a dashed cut outline, so the page shows there is more to collect. */
function Placeholder({ d, round }: { d: number; round?: boolean }) {
  const h = round ? d : d * 1.08;
  return (
    <Svg width={d} height={h} pointerEvents="none">
      <Path d={round ? cutBlob(d / 2, d / 2, d / 2 - 3, d / 2 - 3, `ph-${d}`, { n: 12, wob: 0.02 }) : cutRect(d - 4, h - 4, `ph-${d}`, 0.01)}
        transform={round ? undefined : "translate(2 2)"} fill="none" stroke={paper.line} strokeWidth={3} strokeDasharray="9 7" />
    </Svg>
  );
}

export default function MySounds() {
  const p = useActive();
  const s = useScale();
  const { width: W, height: H } = useWindowDimensions();
  const [brag, setBrag] = useState(false);
  const skipped = (p as unknown as { skipped?: number[] } | null)?.skipped ?? [];
  const { sounds, words } = useBook(p?.completed ?? [], skipped);

  const [hello] = useState(() => pipLine("soundsHello"));
  const [empty] = useState(() => pipLine("soundsEmpty"));
  const bragLine = sounds.length
    ? `${SHELL.soundsBrag} ${words.slice(0, 3).join(", ")}${words.length ? "!" : ""}`.trim()
    : SHELL.soundsBragEmpty;
  const line = brag ? bragLine : sounds.length ? hello : empty;
  useEffect(() => { say(line); }, [line]);
  if (!p) return <Redirect href="/" />;

  // the open book sits right of Pip
  const bookL = 480 * s, bookT = 140 * s, rim = 14 * s;
  const bookW = W - bookL - 40 * s - rim, bookH = H - bookT - 36 * s;
  const pageW = (bookW - 24 * s) / 2;
  const snd = 96 * s, wd = 132 * s;
  // empty spots after the stickers, so a young book still looks like a book to fill
  // (one more row of them than the stickers need, as far as the page has room)
  const gap = 22 * s;
  const fits = (inner: number, d: number) => Math.max(1, Math.floor((inner + gap) / (d + gap)));
  const sndRow = fits(pageW - 28 * s - 40 * s, snd * 1.04), wdRow = fits(pageW - 28 * s - 40 * s, wd * 1.04);
  const sndRows = fits(bookH - 98 * s, snd * 1.04), wdRows = fits(bookH - 98 * s, wd * 1.12);
  const fill = (n: number, row: number, rows: number) => Math.max(0, Math.min(rows * row, Math.ceil((n + row * (n ? 1 : 2)) / row) * row) - n);

  return (
    <PaperScreen variant="book">
      {brag && <Confetti count={18} />}

      <View style={{ position: "absolute", left: 34 * s, top: 22 * s, flexDirection: "row", alignItems: "center", gap: 26 * s, zIndex: 5 }}>
        <TapCue round side="below">
          <KidButton icon="home" tone="leaf" label={BUTTON_SAY.home} d={Math.max(72, 84 * s)} onPress={() => router.replace("/home")} />
        </TapCue>
        {/* The "My Sounds" / "Look what I can read!" title was removed for readability by young users
            (SHELL.soundsBrag is still spoken). The page's own icon shows where you are. */}
        <PaperSheet seed="sounds-title" shape="disc" w={Math.max(72, 84 * s)} h={Math.max(72, 84 * s)} fill={brag ? tone.marigold : toneFill.tomato} contentStyle={{ alignItems: "center", justifyContent: "center" }}>
          <KidIcon name={brag ? "party" : "sounds"} size={Math.max(44, 52 * s)} color={ink.base} />
        </PaperSheet>
      </View>
      <View style={{ position: "absolute", right: 40 * s, top: 18 * s, flexDirection: "row", alignItems: "center", gap: 22 * s, zIndex: 5 }}>
        {brag
          ? <KidButton icon="back" tone="pond" label={BUTTON_SAY.backToBook} d={Math.max(72, 92 * s)} onPress={() => setBrag(false)} />
          : <KidButton icon="party" tone="marigold" label={BUTTON_SAY.showGrownUp} d={Math.max(72, 92 * s)} onPress={() => setBrag(true)} />}
        <SpeakerButton onPress={() => say(line)} />
      </View>

      {/* the book: a cover board under two pages, with a stitched gutter */}
      <View style={{ position: "absolute", left: bookL, top: bookT }}>
        <Svg width={bookW + 2 * rim + 8} height={bookH + 2 * rim + 8} style={{ position: "absolute", left: -rim, top: -rim }}>
          <G transform="translate(4 5)"><Cut d={cutRect(bookW + 2 * rim, bookH + 2 * rim, "book-cover", 0.006)} fill={paper.shadow} /></G>
          <Cut d={cutRect(bookW + 2 * rim, bookH + 2 * rim, "book-cover", 0.006)} fill={brag ? tone.marigold : tone.pond} />
          {[0.2, 0.55, 0.85].map((fy, i) => <Cut key={i} d={brushStroke([[rim * 0.3, (bookH + 2 * rim) * fy], [rim * 0.5, (bookH + 2 * rim) * fy + 40]], rim * 0.5, `cover-paint-${i}`)} fill={shade(brag ? tone.marigold : tone.pond, 0.16)} />)}
        </Svg>
        {brag ? (
          <Page w={bookW} h={bookH} side="r">
            {/* the reader's own animal signs the page, and a big gold star sticker sits in the corner */}
            <View pointerEvents="none" style={{ position: "absolute", right: 22 * s, bottom: 18 * s }}>
              <ReaderArt nickname={p.nickname} size={Math.max(120, 150 * s)} />
            </View>
            <View pointerEvents="none" style={{ position: "absolute", left: 18 * s, top: 14 * s, transform: [{ rotate: "-12deg" }] }}>
              <PaperStar d={96 * s} seed="brag-star" />
            </View>
            <ScrollView contentContainerStyle={{ flexGrow: 1, flexDirection: "row", flexWrap: "wrap", gap: 30 * s, padding: 40 * s, paddingHorizontal: 130 * s, alignItems: "center", alignContent: "center", justifyContent: "center" }}>
              {sounds.map(([g, ph]) => <SoundSticker key={g} g={g} phoneme={ph} d={snd * (sounds.length + words.length > 14 ? 1.1 : 1.4)} />)}
              {words.map((w) => <WordSticker key={w} word={w} w={wd * (sounds.length + words.length > 14 ? 1.05 : 1.3)} />)}
              {!sounds.length && <Placeholder d={snd * 1.4} round />}
            </ScrollView>
          </Page>
        ) : (
          <View style={{ flexDirection: "row", gap: 24 * s }}>
            <Page w={pageW} h={bookH} side="l" icon="speaker">
              <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap, padding: 28 * s, paddingTop: 70 * s, paddingRight: 40 * s }}>
                {sounds.map(([g, ph]) => <SoundSticker key={g} g={g} phoneme={ph} d={snd} />)}
                {Array.from({ length: fill(sounds.length, sndRow, sndRows) }, (_, i) => <Placeholder key={i} d={snd} round />)}
              </ScrollView>
            </Page>
            <Page w={pageW} h={bookH} side="r" icon="sounds">
              <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap, padding: 28 * s, paddingTop: 70 * s, paddingLeft: 40 * s }}>
                {words.map((w) => <WordSticker key={w} word={w} w={wd} />)}
                {Array.from({ length: fill(words.length, wdRow, wdRows) }, (_, i) => <Placeholder key={i} d={wd} />)}
              </ScrollView>
            </Page>
            <Svg width={24 * s} height={bookH} style={{ position: "absolute", left: pageW, top: 0 }} pointerEvents="none">
              <Cut d={cutPoly([[4 * s, 0], [20 * s, 0], [20 * s, bookH], [4 * s, bookH]], "gutter", { jitter: 0.3, round: 1 })} fill={toneDeep.pond} />
              {Array.from({ length: Math.floor(bookH / (34 * s)) }, (_, i) => (
                <Ink key={i} d={`M${12 * s} ${(i + 0.5) * 34 * s} L${12 * s} ${(i + 0.5) * 34 * s + 14 * s}`} stroke w={2} color={paper.white} />
              ))}
            </Svg>
          </View>
        )}
      </View>

      <Pip line={line} mood={brag ? "cheering" : "waving"} />
    </PaperScreen>
  );
}
