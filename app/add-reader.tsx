import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { BigButton, Screen, Squish, styles } from "../src/components/kit";
import { placementWrite } from "../src/lib/progression/placement";
import { useProfiles, type Profile } from "../src/store/profiles";
import { font, ink, party, role, shade, surface } from "../src/theme/tokens";

// Grown-up screen (reached only through the gate): pick a generated nickname (never a real name),
// a digits-only student number and an optional age band.
//
// Identity stand-ins until WS2's src/lib/identity.ts and <ReaderArt> land (plan 2.3): the word
// lists mirror the nickname generator in src/store/profiles.ts.

export const ADJECTIVES = ["Sunny", "Bouncy", "Happy", "Brave", "Cozy", "Sparkly", "Zippy", "Giggly", "Jolly", "Lucky", "Merry", "Snuggly"] as const;
export const ANIMALS = ["Otter", "Panda", "Koala", "Llama", "Robin", "Turtle", "Puffin", "Fox", "Hippo", "Seal", "Duckling", "Lamb"] as const;

/** "Sunny Otter 27" -> { adjective: "sunny", animal: "otter" }. */
export function nicknameParts(nickname: string): { adjective: string; animal: string } {
  const [adj = "", animal = ""] = nickname.trim().split(/\s+/);
  return { adjective: adj.toLowerCase(), animal: animal.toLowerCase() };
}
/** "<adjective>|<animal>", the reader's picture. Mirrors WS2's `pictureKey`; swap to that import when it lands. */
export function pictureKeyOf(nickname: string): string {
  const { adjective, animal } = nicknameParts(nickname);
  return `${adjective}|${animal}`;
}

/** The disc tint for an adjective: 12 adjectives, 12 different tints from the party palette. */
export function tintFor(adjective: string): string {
  const i = ADJECTIVES.findIndex((a) => a.toLowerCase() === adjective.toLowerCase());
  if (i < 0) return surface.placeholder;
  return i < party.length ? party[i] : shade(party[i - party.length], 0.55);
}

function seeded(seed: number) {
  let s = Math.abs(Math.floor(seed)) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/**
 * Up to `n` nicknames for a new reader, all with different animals.
 * 1. Animals nobody on this device has yet come first.
 * 2. Only when those run out, an animal already in use comes back with an unused adjective,
 *    so its disc has a different tint from the reader who has it.
 * A picture (adjective + animal) already on the device is never offered.
 */
export function freshNicknames(seed: number, usedNicknames: readonly string[], n = 4): string[] {
  const rand = seeded(seed);
  const usedKeys = new Set(usedNicknames.map(pictureKeyOf));
  const usedAnimals = new Set(usedNicknames.map((u) => nicknameParts(u).animal));
  // Every adjective and animal pair, in a seeded random order.
  const pairs = ANIMALS.flatMap((animal) => ADJECTIVES.map((adj) => ({ adj, animal, r: rand() }))).sort((a, b) => a.r - b.r);
  const out: string[] = [];
  const batchAnimals = new Set<string>();
  const take = (allowUsedAnimal: boolean) => {
    for (const { adj, animal } of pairs) {
      if (out.length === n) return;
      const key = `${adj.toLowerCase()}|${animal.toLowerCase()}`;
      if (usedKeys.has(key) || batchAnimals.has(animal)) continue;
      if (!allowUsedAnimal && usedAnimals.has(animal.toLowerCase())) continue;
      batchAnimals.add(animal);
      out.push(`${adj} ${animal} ${10 + Math.floor(rand() * 90)}`);
    }
  };
  take(false);
  take(true);
  return out;
}

export const STUDENT_ID_MAX = 6;
/** What the field accepts while typing: digits only, up to 6 (A-P2-10: initials plus a class can identify a child). */
export const studentDigits = (raw: string) => raw.replace(/[^0-9]/g, "").slice(0, STUDENT_ID_MAX);

/**
 * The one normal form for a student number, used both to compare and to store: digits only,
 * leading zeros dropped, so "1", "01" and "001" are the same student. Legacy codes with letters
 * (like "S001") are left as they are.
 */
export function normalizeStudentId(code: string): string {
  const t = code.trim().toUpperCase();
  if (!/^[0-9]+$/.test(t)) return t;
  return t.replace(/^0+(?=\d)/, "");
}

export const studentIdTaken = (code: string, usedCodes: readonly string[]) =>
  code !== "" && usedCodes.some((c) => normalizeStudentId(c) === normalizeStudentId(code));

/** The smallest number no reader on this device uses, for when the teacher leaves the ID blank. */
export function nextFreeCode(usedCodes: readonly string[]): string {
  const used = new Set(usedCodes.map(normalizeStudentId));
  for (let i = 1; ; i++) if (!used.has(String(i))) return String(i);
}

// Stand-in for WS2's <ReaderArt nickname size />: the reader's animal on a disc tinted by the adjective.
const ANIMAL_EMOJI: Record<string, string> = {
  otter: "🦦", panda: "🐼", koala: "🐨", llama: "🦙", robin: "🐦", turtle: "🐢",
  fox: "🦊", hippo: "🦛", seal: "🦭", duckling: "🐥", lamb: "🐑",
};
function ReaderPicture({ nickname, size }: { nickname: string; size: number }) {
  const { adjective, animal } = nicknameParts(nickname);
  const glyph = ANIMAL_EMOJI[animal];
  return (
    <View style={[styles.circle, { width: size, height: size, backgroundColor: tintFor(adjective), borderWidth: 2, borderColor: shade(tintFor(adjective), -0.25) }]}>
      <Text style={glyph ? { fontSize: size * 0.6 } : { fontFamily: font.uiBold, fontSize: size * 0.45, color: ink.base }}>{glyph ?? animal.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

export default function AddReader() {
  const [seed, setSeed] = useState(() => Date.now());
  const profiles = useProfiles((s) => s.profiles);
  const options = useMemo(() => freshNicknames(seed, profiles.map((p) => p.nickname)), [seed, profiles]);
  const [name, setName] = useState<string | null>(null);
  const [age, setAge] = useState<Profile["ageBand"]>(null);
  const [code, setCode] = useState("");
  const usedCodes = profiles.map((p) => p.code);
  const taken = studentIdTaken(code, usedCodes);
  const add = useProfiles((s) => s.add);
  const ready = !!name && !taken;

  const create = () => {
    if (!name) return null;
    return add(name, age, code ? normalizeStudentId(code) : nextFreeCode(usedCodes));
  };

  const choice = (label: string, on: boolean, onPress: () => void, picture?: boolean) => (
    <Squish key={label} label={label} onPress={onPress} style={[styles.card, styles.row, { gap: 14, paddingVertical: picture ? 12 : 16, paddingHorizontal: 22, borderRadius: 20, borderWidth: on ? 3 : 2, borderColor: on ? role.action.stroke : surface.line, backgroundColor: on ? role.action.fill : surface.card }]}>
      {picture && <ReaderPicture nickname={label} size={64} />}
      <Text style={{ fontFamily: font.uiBold, fontSize: 20, color: on ? role.action.stroke : ink.base }}>{label}</Text>
    </Squish>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 40, gap: 22, maxWidth: 860 }}>
        <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>ADD A READER</Text>
        <Text style={{ fontFamily: font.uiBold, fontSize: 40, color: ink.base }}>Pick a fun nickname</Text>
        <Text style={{ fontSize: 17, color: ink.soft }}>We never store real names. Each nickname comes with an animal picture. We offer animals nobody on this device has yet, so your reader can spot their own picture.</Text>
        <View style={[styles.row, { flexWrap: "wrap", gap: 12 }]}>
          {options.map((o) => choice(o, name === o, () => setName(o), true))}
          <BigButton label="More names" icon="refresh" quiet onPress={() => { setSeed(seed + 7); setName(null); }} />
        </View>
        {options.length === 0 && <Text style={{ color: ink.soft }}>Every animal picture is in use on this device. Remove a reader in Grown-ups to free one.</Text>}

        <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: ink.base, marginTop: 10 }}>Student number (digits only)</Text>
        <Text style={{ fontSize: 15, color: ink.soft }}>Up to 6 digits. Keep your own list of who is who; the app never stores names or initials. Leave blank to get the next free number.</Text>
        <TextInput value={code} onChangeText={(t) => setCode(studentDigits(t))} placeholder={nextFreeCode(usedCodes)}
          accessibilityLabel="Student number (digits only)" keyboardType="number-pad" inputMode="numeric" autoCorrect={false} maxLength={STUDENT_ID_MAX}
          style={{ fontFamily: font.uiBold, fontSize: 28, color: ink.base, borderWidth: 2, borderColor: taken ? role.sound.stroke : surface.line, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, maxWidth: 280, backgroundColor: surface.card }} />
        {taken && <Text style={{ color: role.sound.stroke }}>Another reader on this device already uses number {normalizeStudentId(code)}. Pick a different number.</Text>}

        <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: ink.base, marginTop: 10 }}>Age (optional)</Text>
        <Text style={{ fontSize: 15, color: ink.soft }}>Makes tracing more forgiving for younger kids.</Text>
        <View style={[styles.row, { flexWrap: "wrap", gap: 12 }]}>
          {([4, 5, 6, 7] as const).map((a) => choice(`${a}`, age === a, () => setAge(age === a ? null : a)))}
        </View>
        <View style={[styles.row, { gap: 16, marginTop: 16, flexWrap: "wrap" }]}>
          <BigButton label="Start the reading check" icon="map-marker-path" r="success" disabled={!ready}
            onPress={() => { if (create()) router.replace("/placement"); }} />
          <BigButton label="Start from the beginning" quiet disabled={!ready}
            onPress={() => { const id = create(); if (id) { useProfiles.getState().update(id, () => placementWrite(1)); router.replace("/home"); } }} />
          <BigButton label="Cancel" quiet onPress={() => router.back()} />
        </View>
      </ScrollView>
    </Screen>
  );
}
