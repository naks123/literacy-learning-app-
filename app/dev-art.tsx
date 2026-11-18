// Dev-only art gallery (/dev-art): every cut-paper piece on one page, for the art review.
// Exists only under __DEV__; production redirects home.
import { Redirect } from "expo-router";
import { type ReactNode, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { PipArt, type PipMood } from "../src/art/Pip";
import { ART_WORDS } from "../src/art/words";
import { Bush, PaperSun } from "../src/art/scenes";
import {
  CelebrationScene, FriendArt, KID_ICONS, KidButton, KidIcon, LetterTile, PaperCard, PaperScreen, Pennants, ReaderArt, WordPicture, type CardState, type TileState,
} from "../src/components/ui";
import { PipNote, PaperStar } from "../src/components/kit";
import { ADJECTIVE_DISC, ANIMAL_IDS } from "../src/lib/identity";
import { FRIEND_NAMES } from "../src/lib/copy/shell";
import { font, ink, paper, tone, TONE_NAMES } from "../src/theme/tokens";

const cap = (w: string) => w[0].toUpperCase() + w.slice(1);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 14, marginBottom: 36 }}>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: 30, color: ink.base }}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18, alignItems: "flex-end" }}>{children}</View>
    </View>
  );
}
function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      {children}
      <Text style={{ fontFamily: font.adult, fontSize: 13, color: ink.soft }}>{label}</Text>
    </View>
  );
}

export default function DevArt() {
  const [miss, setMiss] = useState(0);
  if (!__DEV__) return <Redirect href="/" />;
  const adjs = Object.keys(ADJECTIVE_DISC);
  return (
    <PaperScreen variant="book">
      <ScrollView contentContainerStyle={{ padding: 32 }}>
        <Text style={{ fontFamily: font.displayHeavy, fontSize: 56, color: ink.base, marginBottom: 24 }}>Art gallery</Text>
        <Section title="Pip">
          {(["waving", "talking", "cheering", "listening", "thinking", "pointing"] as PipMood[]).map((m) => (
            <Item key={m} label={m}><PipArt mood={m} d={150} /></Item>
          ))}
          <Item label="talking (mouth)"><PipArt mood="talking" d={150} talking /></Item>
          <Item label="note"><PipNote line="Tap the one that says mmm." onPress={() => {}} width={360} /></Item>
        </Section>
        <Section title="Zoo friends">
          {Array.from({ length: 9 }, (_, i) => <Item key={i} label={FRIEND_NAMES[i + 1]}><FriendArt level={i + 1} size={170} /></Item>)}
          <Item label="silhouette"><FriendArt level={3} size={170} silhouette /></Item>
        </Section>
        <Section title="Readers (one per adjective)">
          {ANIMAL_IDS.map((a, i) => {
            const nick = `${cap(adjs[i])} ${cap(a)} 27`;
            return <Item key={a} label={nick}><ReaderArt nickname={nick} size={150} /></Item>;
          })}
        </Section>
        <Section title={`Words (${ART_WORDS().length})`}>
          {ART_WORDS().map((w) => <Item key={w} label={w}><WordPicture word={w} size={130} /></Item>)}
          <Item label="emoji fallback: frog"><WordPicture word="frog" size={130} /></Item>
        </Section>
        <Section title="Kid icons">
          {KID_ICONS.map((n) => <Item key={n} label={n}><KidIcon name={n} size={56} color={ink.base} /></Item>)}
        </Section>
        <Section title="Kid buttons">
          {TONE_NAMES.slice(0, 6).map((t, i) => <Item key={t} label={t}><KidButton icon={KID_ICONS[i]} tone={t} label={KID_ICONS[i]} onPress={() => {}} /></Item>)}
          <Item label="lg + caption"><KidButton icon="play" tone="tomato" label="Play" size="lg" caption onPress={() => {}} /></Item>
        </Section>
        <Section title="Paper cards (tap rest to see a miss)">
          {(["rest", "picked", "correct", "faded", "hint"] as CardState[]).map((st, i) => (
            <Item key={st} label={st}>
              <PaperCard seed={`demo-${st}`} tone={(["sand", "pond", "leaf", "rose", "marigold"] as const)[i]} state={st} label={st} size={170}
                missKey={st === "rest" ? miss : 0} onPress={st === "rest" ? () => setMiss(miss + 1) : undefined}>
                <Text style={{ fontFamily: font.read, fontSize: 96, color: ink.base, fontVariant: ["no-common-ligatures"] }}>{["m", "sh", "a", "t", "fi"][i]}</Text>
              </PaperCard>
            </Item>
          ))}
        </Section>
        <Section title="Letter tiles">
          {(["rest", "picked", "placed", "used", "hint"] as TileState[]).map((st, i) => <Item key={st} label={st}><LetterTile text={["c", "a", "t", "sh", "fi"][i]} state={st} onPress={() => {}} /></Item>)}
        </Section>
        <Section title="Pennants, stars, scenery">
          {([0, 1, 2] as const).map((c) => <Item key={c} label={`current ${c}`}><Pennants current={c} /></Item>)}
          <Item label="stars"><View style={{ flexDirection: "row" }}><PaperStar d={70} /><PaperStar d={70} on={false} /></View></Item>
          <Item label="sun"><PaperSun size={140} /></Item>
          <Item label="bush"><Bush size={170} /></Item>
        </Section>
        <Section title="Celebration">
          <View style={{ width: 900, height: 620, backgroundColor: paper.cream }}>
            <CelebrationScene stars={2} level={2} onRestart={() => {}} onHome={() => {}} />
          </View>
        </Section>
        <View style={{ height: 40, backgroundColor: tone.sand }} />
      </ScrollView>
    </PaperScreen>
  );
}
