import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Switch, Text, View, useWindowDimensions } from "react-native";
import { AvatarBadge, PawRow, PurdueStamp, styles, tierShortName } from "../src/components/kit";
import { lessonBlurb, lesson } from "../src/lib/curriculum/data";
import { loadVoices, say, type VoiceOption } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { useProfiles, type Profile, type Skill } from "../src/store/profiles";
import { useSettings } from "../src/store/settings";
import { font, ink, role, surface } from "../src/theme/tokens";

const APP_NAME: string = String(process.env.EXPO_PUBLIC_APP_NAME || "Lit Labs");
const SKILL_LABEL: Record<Skill, string> = {
  letterSounds: "Hear It (sounds)", blending: "Hear It (blending)", handwriting: "Trace It", spelling: "Build It", sentences: "Word Bubbles", heartWords: "Heart words",
};

// Seeded demo classroom for Demo Mode (no Supabase configured). TODO(team): replace with Supabase queries.
const DEMO = [
  ["S001", "Sunny Otter 27", 6, 6, 48, 0.86], ["S002", "Brave Koala 14", 22, 9, 61, 0.81], ["S003", "Zippy Fox 52", 45, 11, 75, 0.9],
  ["S004", "Cozy Seal 33", 3, 1, 12, 0.52], ["S005", "Jolly Lamb 71", 19, 7, 55, 0.77], ["S006", "Lucky Robin 08", 12, 0, 0, 0.7],
  ["S007", "Merry Hippo 45", 55, 12, 80, 0.88], ["S008", "Giggly Puffin 19", 9, 5, 40, 0.58],
] as const;

function Card({ title, children, tint }: { title?: string; children: React.ReactNode; tint?: string }) {
  return (
    <View style={[styles.card, { borderRadius: 28, padding: 24, gap: 14, flexGrow: 1, flexBasis: 420, backgroundColor: tint ?? surface.card }]}>
      {title && <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: ink.base }}>{title}</Text>}
      {children}
    </View>
  );
}

function Bar({ label, value, color }: { label: string; value: number | null; color: string }) {
  return (
    <View style={[styles.row, { gap: 12 }]}>
      <Text style={{ width: 170, fontSize: 16, color: ink.base }}>{label}</Text>
      <View style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: surface.lineSoft }}>
        <View style={{ width: `${Math.round((value ?? 0) * 100)}%`, height: 12, borderRadius: 6, backgroundColor: color }} />
      </View>
      <Text style={{ width: 52, textAlign: "right", fontSize: 16, fontWeight: "600", color: ink.base }}>{value === null ? "–" : `${Math.round(value * 100)}%`}</Text>
    </View>
  );
}

function ParentView({ p }: { p: Profile }) {
  const st = useProfiles.getState();
  const tier = tierForLesson(p.currentLesson);
  const next = TIERS[tier.level];
  const done = p.currentLesson - tier.startingLesson;
  const l = lesson(p.currentLesson);
  const mastered = [...new Set(p.completed.flatMap((n) => lesson(n).targetGraphemes))].slice(-14);
  const week = p.daysPlayed.filter((d) => Date.now() - new Date(d).getTime() < 7 * 864e5).length;
  const acc = (k: Skill) => (p.skills[k].attempts ? p.skills[k].firstTry / p.skills[k].attempts : null);
  const g = l.targetGraphemes[0] ?? l.decodableWords[0]?.[0] ?? "a";
  const [confirmDel, setConfirmDel] = useState(false);
  return (
    <View style={{ gap: 20 }}>
      <Card>
        <View style={[styles.row, { gap: 24, flexWrap: "wrap" }]}>
          <AvatarBadge level={tier.level} size={150} />
          <View style={{ flex: 1, minWidth: 260, gap: 6 }}>
            <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>ZOO FRIEND · {p.nickname.toUpperCase()} · {p.code}</Text>
            <Text style={{ fontFamily: font.uiBold, fontSize: 36, color: ink.base }}>{tierShortName(tier.level)}</Text>
            <Text style={{ fontSize: 17, color: ink.soft }}>Lesson {p.currentLesson} of 128 · {l.unitName}. {lessonBlurb(p.currentLesson)}</Text>
            <Text style={{ fontSize: 16, color: ink.base }}>{next ? `${done} of ${tier.lessonCount} stops on the way to ${tierShortName(next.level)}` : "Final friend reached"} · {p.xp} XP (grown-ups only)</Text>
            <View style={[styles.row, { gap: 10 }]}><PawRow filled={week} /><Text style={{ color: ink.soft }}>Played {week} {week === 1 ? "day" : "days"} this week</Text></View>
          </View>
        </View>
      </Card>
      <View style={[styles.row, { gap: 20, flexWrap: "wrap", alignItems: "stretch" }]}>
        <Card title="Skills">
          <Text style={{ fontWeight: "700", color: role.success.stroke }}>Mastered</Text>
          <View style={[styles.row, { flexWrap: "wrap", gap: 8 }]}>
            {mastered.length ? mastered.map((m) => <Text key={m} style={{ backgroundColor: role.success.fill, color: role.success.stroke, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, fontSize: 16 }}>{m}</Text>)
              : <Text style={{ color: ink.soft }}>Nothing yet. Play a lesson to start.</Text>}
          </View>
          <Text style={{ fontWeight: "700", color: role.focus.stroke }}>Practicing now</Text>
          <Text style={{ fontSize: 16, color: ink.base }}>{l.concept} ({l.phoneme})</Text>
          {next && <Text style={{ color: ink.soft }}>Up next at {tierShortName(next.level)}: {next.literacyStage.toLowerCase()}</Text>}
        </Card>
        <Card title="Accuracy by activity">
          <Text style={{ color: ink.soft }}>First-try answers. Hints are normal and part of learning.</Text>
          {(Object.keys(SKILL_LABEL) as Skill[]).map((k, i) => <Bar key={k} label={SKILL_LABEL[k]} value={acc(k)} color={[role.sound.stroke, role.success.stroke, role.action.stroke, role.focus.stroke, "#6C5CFF", "#FF3B5C"][i]} />)}
        </Card>
      </View>
      <View style={[styles.row, { gap: 20, flexWrap: "wrap", alignItems: "stretch" }]}>
        <Card title="Recent activity">
          {p.activity.length ? p.activity.slice(0, 6).map((a) => (
            <View key={a.at} style={[styles.row, { justifyContent: "space-between", gap: 10 }]}>
              <Text style={{ flex: 1, fontSize: 16, color: ink.base }}>{a.text}</Text>
              <Text style={{ color: ink.soft }}>{new Date(a.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</Text>
            </View>
          )) : <Text style={{ color: ink.soft }}>No activity yet.</Text>}
        </Card>
        <Card title="Try this together" tint={role.focus.fill}>
          <Text style={{ fontSize: 16, color: ink.base }}><Text style={{ fontWeight: "700" }}>I spy a sound. </Text>"I spy something that starts with {l.phoneme}." Say the sound, not the letter name.</Text>
          <Text style={{ fontSize: 16, color: ink.base }}><Text style={{ fontWeight: "700" }}>Feel the sound. </Text>Say {l.phoneme} together in a mirror and notice your mouth.</Text>
          <Text style={{ fontSize: 16, color: ink.base }}><Text style={{ fontWeight: "700" }}>Letter hunt. </Text>Find "{g}" on cereal boxes, signs and books.</Text>
        </Card>
      </View>
      <Card title="Settings for this reader">
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <Text style={{ fontSize: 16, color: ink.base }}>Move lesson:</Text>
          {[[-1, "Back 1"], [1, "Forward 1"]].map(([d, label]) => (
            <Btn key={label as string} label={label as string} onPress={() => st.moveLesson(p.id, Math.min(128, Math.max(1, p.currentLesson + (d as number))))} />
          ))}
          <Btn label={`Jump to end of ${tierShortName(tier.level)} (demo level-up)`} onPress={() => st.moveLesson(p.id, tier.endingLesson)} />
          <Btn label="Rerun reading check" onPress={() => { st.setActive(p.id); router.push("/placement"); }} />
          <Btn label={confirmDel ? "Tap again to delete all data" : "Delete reader"} danger onPress={() => (confirmDel ? st.remove(p.id) : setConfirmDel(true))} />
        </View>
      </Card>
    </View>
  );
}

function Btn({ label, onPress, danger, primary }: { label: string; onPress: () => void; danger?: boolean; primary?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: "center", borderRadius: 14, borderWidth: 2,
      borderColor: danger ? role.sound.stroke : primary ? role.action.stroke : surface.line, backgroundColor: primary ? role.action.fill : surface.card }}>
      <Text style={{ fontWeight: "600", fontSize: 15, color: danger ? role.sound.stroke : primary ? role.action.stroke : ink.base }}>{label}</Text>
    </Pressable>
  );
}

function TeacherDemo() {
  const csv = () => {
    const rows = [["student_code", "nickname", "lesson", "tier", "stars_week", "minutes_week", "first_try_accuracy"],
      ...DEMO.map(([c, n, l, st, m, a]) => [c, n, l, tierForLesson(l).level, st, m, a])];
    const text = rows.map((r) => r.join(",")).join("\n");
    if (Platform.OS === "web") {
      const doc = (globalThis as unknown as { document: Document }).document;
      const a = doc.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
      a.download = "classroom.csv";
      a.click();
    }
  };
  return (
    <Card>
      <View style={[styles.row, { justifyContent: "space-between", flexWrap: "wrap", gap: 12 }]}>
        <View>
          <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>DEMO CLASSROOM · CLASS CODE TIGER-42</Text>
          <Text style={{ fontFamily: font.uiBold, fontSize: 32, color: ink.base }}>Club North, Room 1</Text>
        </View>
        <Btn label="Export CSV" primary onPress={csv} />
      </View>
      {DEMO.map(([code, nick, l, stars, mins, acc]) => {
        const t = tierForLesson(l);
        const flag = acc < 0.6 ? "Needs a boost" : mins === 0 ? "Quiet this week" : null;
        return (
          <View key={code} style={[styles.row, { gap: 14, borderTopWidth: 1, borderColor: surface.lineSoft, paddingVertical: 10, flexWrap: "wrap" }]}>
            <AvatarBadge level={t.level} size={44} />
            <Text style={{ width: 190, fontSize: 16, fontWeight: "600", color: ink.base }}>{nick}</Text>
            <Text style={{ width: 60, color: ink.soft }}>{code}</Text>
            <Text style={{ width: 150, color: role.action.stroke }}>{tierShortName(t.level)}</Text>
            <Text style={{ width: 90, color: ink.base }}>Lesson {l}</Text>
            <Text style={{ width: 90, color: ink.base }}>⭐ {stars}</Text>
            <Text style={{ width: 80, color: ink.base }}>{mins} min</Text>
            <Text style={{ width: 60, color: ink.base }}>{Math.round(acc * 100)}%</Text>
            {flag && <Text style={{ backgroundColor: role.focus.fill, color: role.focus.stroke, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>{flag}</Text>}
          </View>
        );
      })}
    </Card>
  );
}

function VoicePicker() {
  const [list, setList] = useState<VoiceOption[]>([]);
  const voiceId = useSettings((st) => st.voiceId);
  const set = useSettings((st) => st.set);
  useEffect(() => { void loadVoices().then(setList); }, []);
  const choose = (id: string | null) => { set({ voiceId: id }); setTimeout(() => say("Hi friend! I'm Pip. Let's read together!"), 50); };
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontSize: 17, fontWeight: "700", color: ink.base }}>Pip's voice</Text>
      <Text style={{ color: ink.soft }}>Tap a voice to hear it. Voices come from this device, so the list differs on Chromebooks, iPads and Macs.</Text>
      <View style={[styles.row, { flexWrap: "wrap", gap: 8 }]}>
        <Btn label={`Automatic${voiceId === null && list[0] ? ` (${list[0].name})` : ""}`} primary={voiceId === null} onPress={() => choose(null)} />
        {list.slice(0, 12).map((v) => <Btn key={v.id} label={v.name} primary={voiceId === v.id} onPress={() => choose(v.id)} />)}
      </View>
    </View>
  );
}

export default function GrownUps() {
  const profiles = useProfiles((s) => s.profiles);
  const [sel, setSel] = useState<string | null>(profiles[0]?.id ?? null);
  const [tab, setTab] = useState<"parent" | "teacher" | "settings">("parent");
  const settings = useSettings();
  const { width } = useWindowDimensions();
  const p = profiles.find((x) => x.id === sel) ?? profiles[0];
  return (
    <View style={{ flex: 1, backgroundColor: surface.paper }}>
      <View style={[styles.row, { paddingHorizontal: 28, paddingVertical: 14, gap: 18, borderBottomWidth: 1, borderColor: surface.line, flexWrap: "wrap" }]}>
        <MaterialCommunityIcons name="bird" size={34} color={role.action.stroke} />
        <Text style={{ fontFamily: font.uiBold, fontSize: 26, color: ink.base }}>{APP_NAME}</Text>
        {(["parent", "teacher", "settings"] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={{ paddingVertical: 8, borderBottomWidth: 3, borderColor: tab === t ? role.action.stroke : "transparent" }}>
            <Text style={{ fontSize: 17, fontWeight: "600", color: tab === t ? role.action.stroke : ink.soft }}>{t === "parent" ? "My readers" : t === "teacher" ? "Classroom" : "Settings"}</Text>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <Text style={{ backgroundColor: role.focus.fill, color: role.focus.stroke, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, fontWeight: "600" }}>Demo Mode</Text>
        <Btn label="Back to kid mode" primary onPress={() => router.replace("/")} />
      </View>
      <ScrollView contentContainerStyle={{ padding: width < 700 ? 14 : 28, gap: 20 }}>
        {tab === "parent" && (profiles.length ? <>
          <View style={[styles.row, { gap: 10, flexWrap: "wrap" }]}>
            {profiles.map((x) => <Btn key={x.id} label={x.nickname} primary={x.id === p?.id} onPress={() => setSel(x.id)} />)}
            <Btn label="+ Add a reader" onPress={() => router.push("/add-reader")} />
          </View>
          {p && <ParentView key={p.id} p={p} />}
        </> : <Card title="No readers yet"><Btn label="+ Add a reader" primary onPress={() => router.push("/add-reader")} /></Card>)}
        {tab === "teacher" && <TeacherDemo />}
        {tab === "settings" && (
          <Card title="Device settings">
            {([["soundOn", "Sound on"], ["slowVoice", "Slower voice"], ["calmMode", "Calm mode (less motion)"]] as const).map(([k, label]) => (
              <View key={k} style={[styles.row, { gap: 14 }]}>
                <Switch value={settings[k]} onValueChange={(v) => settings.set({ [k]: v })} />
                <Text style={{ fontSize: 17, color: ink.base }}>{label}</Text>
              </View>
            ))}
            <Text style={{ color: ink.soft }}>Sounds use the device voice until recorded phoneme clips are added ("temporary sounds").</Text>
            <VoicePicker />
            <Btn label="All 128 lessons (dev)" onPress={() => router.push("/dev")} />
          </Card>
        )}
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <PurdueStamp />
          <Text style={{ color: ink.soft }}>Made with the Boys & Girls Club of the Northern Indiana Corridor · Phonics sequence aligned with UFLI Foundations</Text>
        </View>
      </ScrollView>
    </View>
  );
}
