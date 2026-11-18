import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Switch, Text, TextInput, View, useWindowDimensions } from "react-native";
import { AvatarBadge, PawRow, styles, tierShortName } from "../src/components/kit";
import { PurdueLogo } from "../src/components/PurdueLogo";
import { lessonBlurb, lesson } from "../src/lib/curriculum/data";
import { loadVoices, say, type VoiceOption } from "../src/lib/audio/audio";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { cleanCode, useProfiles, type Profile, type Skill } from "../src/store/profiles";
import { useSettings } from "../src/store/settings";
import { CloudCard, CloudRoster, useCloudSignedIn } from "../src/components/cloud";
import { font, ink, role, surface } from "../src/theme/tokens";

const APP_NAME: string = String(process.env.EXPO_PUBLIC_APP_NAME || "Lit Labs");
const SKILL_LABEL: Record<Skill, string> = {
  letterSounds: "Letter sounds", blending: "Putting sounds together", handwriting: "Writing letters", spelling: "Spelling words", sentences: "Reading sentences", heartWords: "Heart words",
};

const WEEK = 7 * 864e5;
const weekDays = (p: Profile) => p.daysPlayed.filter((d) => Date.now() - new Date(d).getTime() < WEEK).length;
const lastPlayed = (p: Profile) => [...p.daysPlayed].sort().pop() ?? null;
function firstTry(p: Profile): number | null {
  const all = Object.values(p.skills).reduce((a, k) => ({ t: a.t + k.attempts, f: a.f + k.firstTry }), { t: 0, f: 0 });
  return all.t ? all.f / all.t : null;
}
const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);
function downloadCsv(name: string, rows: (string | number)[][]) {
  if (Platform.OS !== "web") return;
  const text = rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n");
  const doc = (globalThis as unknown as { document: Document }).document;
  const a = doc.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
}

function Stat({ value, label, color }: { value: string | number; label: string; color: string }) {
  return (
    <View style={{ minWidth: 130, gap: 2 }}>
      <Text style={{ fontFamily: font.uiBold, fontSize: 34, color }}>{value}</Text>
      <Text style={{ fontSize: 15, color: ink.soft }}>{label}</Text>
    </View>
  );
}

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
  const mastered = [...new Set([...p.completed].sort((a, b) => a - b).flatMap((n) => lesson(n).targetGraphemes))];
  const week = weekDays(p);
  const acc = (k: Skill) => (p.skills[k].attempts ? p.skills[k].firstTry / p.skills[k].attempts : null);
  const g = l.targetGraphemes[0] ?? l.decodableWords[0]?.[0] ?? "a";
  const [confirmDel, setConfirmDel] = useState(false);
  const [jump, setJump] = useState(String(p.currentLesson));
  const [code, setCode] = useState(p.code);
  const codeTaken = useProfiles((x) => x.profiles.some((o) => o.id !== p.id && o.code === code));
  const jumpN = Number(jump);
  const jumpOk = Number.isInteger(jumpN) && jumpN >= 1 && jumpN <= 128;
  const last = lastPlayed(p);
  return (
    <View style={{ gap: 20 }}>
      <Card>
        <View style={[styles.row, { gap: 24, flexWrap: "wrap" }]}>
          <AvatarBadge level={tier.level} size={150} />
          <View style={{ flex: 1, minWidth: 260, gap: 6 }}>
            <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>STUDENT {p.code} · {p.nickname.toUpperCase()}</Text>
            <Text style={{ fontFamily: font.uiBold, fontSize: 36, color: ink.base }}>{tierShortName(tier.level)}</Text>
            <Text style={{ fontSize: 17, color: ink.soft }}>Now on lesson {p.currentLesson} of 128 · {l.unitName}. {lessonBlurb(p.currentLesson)}</Text>
            <Text style={{ fontSize: 16, color: ink.base }}>{next ? `${done} of ${tier.lessonCount} lessons done on the way to ${tierShortName(next.level)}` : "Reached the last zoo friend"}</Text>
            <View style={{ height: 14, borderRadius: 7, backgroundColor: surface.lineSoft, marginTop: 4 }}>
              <View style={{ width: `${Math.round((p.completed.length / 128) * 100)}%`, height: 14, borderRadius: 7, backgroundColor: role.success.stroke }} />
            </View>
            <Text style={{ fontSize: 14, color: ink.soft }}>{p.completed.length} of 128 lessons finished in all</Text>
          </View>
        </View>
        <View style={[styles.row, { gap: 24, flexWrap: "wrap", borderTopWidth: 1, borderColor: surface.lineSoft, paddingTop: 14 }]}>
          <Stat value={p.daysPlayed.length} label="days played in all" color={role.sound.stroke} />
          <Stat value={week} label="days this week" color={role.focus.stroke} />
          <Stat value={p.completed.length} label="lessons finished" color={role.success.stroke} />
          <Stat value={mastered.length} label="sounds learned" color={role.action.stroke} />
          <Stat value={pct(firstTry(p))} label="right on first try" color="#8338EC" />
          <Stat value={last ? new Date(last + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" }) : "-"} label="last played" color={ink.base} />
        </View>
        <View style={[styles.row, { gap: 10 }]}><PawRow filled={week} /><Text style={{ color: ink.soft }}>Paws = days played this week</Text></View>
      </Card>
      <View style={[styles.row, { gap: 20, flexWrap: "wrap", alignItems: "stretch" }]}>
        <Card title="What they know">
          <Text style={{ fontWeight: "700", color: role.success.stroke }}>Sounds learned</Text>
          <View style={[styles.row, { flexWrap: "wrap", gap: 8 }]}>
            {mastered.length ? mastered.map((m) => <Text key={m} style={{ backgroundColor: role.success.fill, color: role.success.stroke, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, fontSize: 16 }}>{m}</Text>)
              : <Text style={{ color: ink.soft }}>Nothing yet. Play a lesson to start.</Text>}
          </View>
          <Text style={{ fontWeight: "700", color: role.focus.stroke }}>Working on now</Text>
          <Text style={{ fontSize: 16, color: ink.base }}>{l.concept} ({l.phoneme})</Text>
          {next && <Text style={{ color: ink.soft }}>Coming up: {next.literacyStage.toLowerCase()}</Text>}
        </Card>
        <Card title="Right on the first try">
          <Text style={{ color: ink.soft }}>How often they get it right before any hint. Hints are normal and help kids learn.</Text>
          {(Object.keys(SKILL_LABEL) as Skill[]).map((k, i) => <Bar key={k} label={SKILL_LABEL[k]} value={acc(k)} color={[role.sound.stroke, role.success.stroke, role.action.stroke, role.focus.stroke, "#8338EC", "#FF3B5C"][i]} />)}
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
          <Text style={{ fontSize: 16, color: ink.base }}><Text style={{ fontWeight: "700" }}>Show and tell. </Text>Ask them to open My Sounds and tap "Show a grown-up!"</Text>
        </Card>
      </View>
      <Card title="Teacher controls">
        <Text style={{ fontSize: 16, fontWeight: "700", color: ink.base }}>Set the lesson</Text>
        <Text style={{ color: ink.soft }}>Moves this reader to any lesson. Lessons before it count as done.</Text>
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <Btn label="Back 1" onPress={() => { const v = Math.max(1, p.currentLesson - 1); st.moveLesson(p.id, v); setJump(String(v)); }} />
          <Btn label="Forward 1" onPress={() => { const v = Math.min(128, p.currentLesson + 1); st.moveLesson(p.id, v); setJump(String(v)); }} />
          <TextInput value={jump} onChangeText={(t) => setJump(t.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" accessibilityLabel="Lesson number"
            style={{ width: 80, minHeight: 44, borderWidth: 2, borderColor: jumpOk ? surface.line : role.sound.stroke, borderRadius: 14, paddingHorizontal: 12, fontSize: 17, color: ink.base, backgroundColor: surface.card }} />
          <Btn label={jumpOk ? `Go to lesson ${jumpN}` : "Pick 1 to 128"} primary onPress={() => { if (jumpOk) st.moveLesson(p.id, jumpN); }} />
        </View>
        <Text style={{ color: ink.soft }}>Or start a zoo friend's section:</Text>
        <View style={[styles.row, { gap: 8, flexWrap: "wrap" }]}>
          {TIERS.map((t) => <Btn key={t.level} label={`${tierShortName(t.level)} (L${t.startingLesson})`} primary={t.level === tier.level}
            onPress={() => { st.moveLesson(p.id, t.startingLesson); setJump(String(t.startingLesson)); }} />)}
        </View>
        <Text style={{ fontSize: 16, fontWeight: "700", color: ink.base, marginTop: 8 }}>Student ID</Text>
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <TextInput value={code} onChangeText={(t) => setCode(cleanCode(t))} autoCapitalize="characters" maxLength={8} accessibilityLabel="Student ID"
            style={{ width: 140, minHeight: 44, borderWidth: 2, borderColor: codeTaken ? role.sound.stroke : surface.line, borderRadius: 14, paddingHorizontal: 12, fontSize: 17, color: ink.base, backgroundColor: surface.card }} />
          <Btn label={codeTaken ? "ID already used" : "Save ID"} primary onPress={() => { if (code && !codeTaken) st.update(p.id, () => ({ code })); }} />
          <Text style={{ color: ink.soft }}>Number or initials only. Keep your own list of who is who.</Text>
        </View>
        <View style={[styles.row, { gap: 12, flexWrap: "wrap", marginTop: 8 }]}>
          <Btn label="Redo reading check" onPress={() => { st.setActive(p.id); router.push("/placement"); }} />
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

function Classroom({ onOpen }: { onOpen: (id: string) => void }) {
  const profiles = useProfiles((x) => x.profiles);
  const rows = [...profiles].sort((x, y) => x.code.localeCompare(y.code, undefined, { numeric: true }));
  const csv = () => downloadCsv("classroom.csv", [
    ["student_id", "nickname", "current_lesson", "lessons_finished", "zoo_friend", "sounds_learned", "days_played_total", "days_this_week", "last_played", "first_try_pct",
      ...(Object.keys(SKILL_LABEL) as Skill[]).map((k) => `${k}_first_try_pct`)],
    ...rows.map((p) => {
      const sounds = new Set(p.completed.flatMap((n) => lesson(n).targetGraphemes)).size;
      const sk = (k: Skill) => (p.skills[k].attempts ? Math.round((p.skills[k].firstTry / p.skills[k].attempts) * 100) : "");
      const ft = firstTry(p);
      return [p.code, p.nickname, p.currentLesson, p.completed.length, tierShortName(tierForLesson(p.currentLesson).level), sounds, p.daysPlayed.length, weekDays(p), lastPlayed(p) ?? "",
        ft === null ? "" : Math.round(ft * 100), ...(Object.keys(SKILL_LABEL) as Skill[]).map(sk)];
    }),
  ]);
  const cols = [["ID", 70], ["Nickname", 170], ["Zoo friend", 130], ["Lesson", 70], ["Finished", 80], ["Days in all", 90], ["This week", 90], ["Last played", 100], ["First try", 80]] as const;
  return (
    <Card>
      <View style={[styles.row, { justifyContent: "space-between", flexWrap: "wrap", gap: 12 }]}>
        <View style={{ gap: 4 }}>
          <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>CLASSROOM · THIS DEVICE</Text>
          <Text style={{ fontFamily: font.uiBold, fontSize: 32, color: ink.base }}>{rows.length} {rows.length === 1 ? "reader" : "readers"}</Text>
          <Text style={{ color: ink.soft }}>Tap a row to see that reader and change their lesson.</Text>
        </View>
        <View style={[styles.row, { gap: 10 }]}>
          <Btn label="+ Add a reader" onPress={() => router.push("/add-reader")} />
          <Btn label="Export CSV" primary onPress={csv} />
        </View>
      </View>
      {rows.length ? <ScrollView horizontal>
        <View>
          <View style={[styles.row, { gap: 14, paddingVertical: 8 }]}>
            {cols.map(([c, w]) => <Text key={c} style={{ width: w, fontWeight: "700", color: ink.soft }}>{c}</Text>)}
          </View>
          {rows.map((p) => {
            const t = tierForLesson(p.currentLesson);
            const ft = firstTry(p);
            const last = lastPlayed(p);
            const quiet = !last || Date.now() - new Date(last).getTime() > WEEK;
            const flag = ft !== null && ft < 0.6 ? "Needs a boost" : quiet ? "Quiet this week" : null;
            return (
              <Pressable key={p.id} onPress={() => onOpen(p.id)} style={[styles.row, { gap: 14, borderTopWidth: 1, borderColor: surface.lineSoft, paddingVertical: 10 }]}>
                <Text style={{ width: 70, fontWeight: "700", color: role.action.stroke }}>{p.code}</Text>
                <Text style={{ width: 170, color: ink.base }}>{p.nickname}</Text>
                <View style={[styles.row, { width: 130, gap: 6 }]}><AvatarBadge level={t.level} size={30} /><Text style={{ color: ink.base }}>{tierShortName(t.level)}</Text></View>
                <Text style={{ width: 70, color: ink.base }}>{p.currentLesson}</Text>
                <Text style={{ width: 80, color: ink.base }}>{p.completed.length}</Text>
                <Text style={{ width: 90, color: ink.base }}>{p.daysPlayed.length}</Text>
                <Text style={{ width: 90, color: ink.base }}>{weekDays(p)}</Text>
                <Text style={{ width: 100, color: ink.base }}>{last ? new Date(last + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" }) : "-"}</Text>
                <Text style={{ width: 80, color: ink.base }}>{pct(ft)}</Text>
                {flag && <Text style={{ backgroundColor: role.focus.fill, color: role.focus.stroke, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>{flag}</Text>}
              </Pressable>
            );
          })}
        </View>
      </ScrollView> : <Text style={{ color: ink.soft }}>No readers on this device yet. Add one to start tracking.</Text>}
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
  const cloudOn = useCloudSignedIn();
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
        <Text style={{ backgroundColor: role.focus.fill, color: role.focus.stroke, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, fontWeight: "600" }}>{cloudOn ? "Cloud backup on" : "Demo Mode"}</Text>
        <Btn label="Back to kid mode" primary onPress={() => router.replace("/")} />
      </View>
      <ScrollView contentContainerStyle={{ padding: width < 700 ? 14 : 28, gap: 20 }}>
        {tab === "parent" && (profiles.length ? <>
          <View style={[styles.row, { gap: 10, flexWrap: "wrap" }]}>
            {profiles.map((x) => <Btn key={x.id} label={`${x.code} · ${x.nickname}`} primary={x.id === p?.id} onPress={() => setSel(x.id)} />)}
            <Btn label="+ Add a reader" onPress={() => router.push("/add-reader")} />
          </View>
          {p && <ParentView key={p.id} p={p} />}
        </> : <Card title="No readers yet"><Btn label="+ Add a reader" primary onPress={() => router.push("/add-reader")} /></Card>)}
        {tab === "teacher" && <Classroom onOpen={(id) => { setSel(id); setTab("parent"); }} />}
        {tab === "teacher" && <CloudRoster onOpen={(id) => { setSel(id); setTab("parent"); }} />}
        {tab === "settings" && (
          <Card title="Device settings">
            {([["soundOn", "Sound on"], ["playfulVoice", "Playful Pip voice (higher and brighter)"], ["slowVoice", "Slower voice"], ["calmMode", "Calm mode (less motion)"]] as const).map(([k, label]) => (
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
        {tab === "settings" && <CloudCard />}
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <PurdueLogo height={26} />
          <Text style={{ color: ink.soft, flexShrink: 1 }}>Made with the Boys & Girls Club of the Northern Indiana Corridor · Phonics sequence aligned with UFLI Foundations</Text>
        </View>
      </ScrollView>
    </View>
  );
}
