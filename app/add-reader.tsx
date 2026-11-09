import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { BigButton, Screen, Squish, styles } from "../src/components/kit";
import { cleanCode, nicknameOptions, useProfiles, type Profile } from "../src/store/profiles";
import { font, ink, role, surface } from "../src/theme/tokens";

// Grown-up screen: pick a generated nickname (never a real name) and an optional age band.
export default function AddReader() {
  const [seed, setSeed] = useState(() => Date.now());
  const options = useMemo(() => nicknameOptions(seed), [seed]);
  const [name, setName] = useState<string | null>(null);
  const [age, setAge] = useState<Profile["ageBand"]>(null);
  const [code, setCode] = useState("");
  const taken = useProfiles((s) => s.profiles.some((p) => p.code === code && code !== ""));
  const add = useProfiles((s) => s.add);

  const choice = (label: string, on: boolean, onPress: () => void) => (
    <Squish key={label} label={label} onPress={onPress} style={[styles.card, { paddingVertical: 16, paddingHorizontal: 22, borderRadius: 20, borderWidth: on ? 3 : 2, borderColor: on ? role.action.stroke : "#E4DCCD", backgroundColor: on ? role.action.fill : "#FFFDF8" }]}>
      <Text style={{ fontFamily: font.uiBold, fontSize: 20, color: on ? role.action.stroke : ink.base }}>{label}</Text>
    </Squish>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 40, gap: 22, maxWidth: 820 }}>
        <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>ADD A READER</Text>
        <Text style={{ fontFamily: font.uiBold, fontSize: 40, color: ink.base }}>Pick a fun nickname</Text>
        <Text style={{ fontSize: 17, color: ink.soft }}>We never store real names. The nickname is how your reader shows up on this device and in reports.</Text>
        <View style={[styles.row, { flexWrap: "wrap", gap: 12 }]}>
          {options.map((o) => choice(o, name === o, () => setName(o)))}
          <BigButton label="More names" icon="refresh" quiet onPress={() => setSeed(seed + 7)} />
        </View>
        <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: ink.base, marginTop: 10 }}>Student ID</Text>
        <Text style={{ fontSize: 15, color: ink.soft }}>Teachers: type a student number or initials (up to 8 letters or numbers). Keep your own list of who is who; the app never stores real names. Leave blank to get one like S001.</Text>
        <TextInput value={code} onChangeText={(t) => setCode(cleanCode(t))} placeholder="e.g. 12 or JD" autoCapitalize="characters" autoCorrect={false} maxLength={8}
          style={{ fontFamily: font.uiBold, fontSize: 28, color: ink.base, borderWidth: 2, borderColor: taken ? role.sound.stroke : surface.line, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, maxWidth: 280, backgroundColor: surface.card }} />
        {taken && <Text style={{ color: role.sound.stroke }}>Another reader on this device already uses {code}. Pick a different ID.</Text>}
        <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: ink.base, marginTop: 10 }}>Age (optional)</Text>
        <Text style={{ fontSize: 15, color: ink.soft }}>Only used to make tracing more forgiving for younger kids.</Text>
        <View style={[styles.row, { flexWrap: "wrap", gap: 12 }]}>
          {([4, 5, 6, 7] as const).map((a) => choice(`${a}`, age === a, () => setAge(age === a ? null : a)))}
        </View>
        <View style={[styles.row, { gap: 16, marginTop: 16, flexWrap: "wrap" }]}>
          <BigButton label="Start the reading check" icon="map-marker-path" r="success" disabled={!name || taken}
            onPress={() => { if (name) { add(name, age, code); router.replace("/placement"); } }} />
          <BigButton label="Start from the beginning" quiet disabled={!name || taken}
            onPress={() => { if (name) { const id = add(name, age, code); useProfiles.getState().update(id, () => ({ placementLesson: 1 })); router.replace("/home"); } }} />
          <BigButton label="Cancel" quiet onPress={() => router.back()} />
        </View>
      </ScrollView>
    </Screen>
  );
}
