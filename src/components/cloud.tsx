// Cloud backup UI for the grown-up area: sign in card (Settings) and cloud roster (Classroom).
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { AvatarBadge, styles, tierShortName } from "./kit";
import { lesson } from "../lib/curriculum/data";
import { tierForLesson } from "../lib/progression/xp";
import { isSupabaseConfigured } from "../lib/supabase";
import { deleteCloudData, fetchRoster, pushNow, restoreStudent, signIn, signOut, signUp } from "../lib/sync/engine";
import { remoteToProfile, type RemoteStudent } from "../lib/sync/mapping";
import { useProfiles, type Profile, type Skill } from "../store/profiles";
import { useSync } from "../store/sync";
import { font, ink, role, surface } from "../theme/tokens";

const SKILLS: Skill[] = ["letterSounds", "blending", "handwriting", "spelling", "sentences", "heartWords"];

const lastPlayed = (p: Profile) => [...p.daysPlayed].sort().pop() ?? null;
function firstTry(p: Profile): number | null {
  const all = Object.values(p.skills).reduce((a, k) => ({ t: a.t + k.attempts, f: a.f + k.firstTry }), { t: 0, f: 0 });
  return all.t ? all.f / all.t : null;
}
const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);
const shortDay = (d: string | null) => (d ? new Date(d + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" }) : "-");
function downloadCsv(name: string, rows: (string | number)[][]) {
  if (Platform.OS !== "web") return;
  const text = rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n");
  const doc = (globalThis as unknown as { document: Document }).document;
  const a = doc.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
}

/** True when a grown-up has a cloud session. */
export function useCloudSignedIn(): boolean {
  const status = useSync((s) => s.status);
  return isSupabaseConfigured && status !== "off" && status !== "signedOut";
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={[styles.card, { borderRadius: 28, padding: 24, gap: 14, flexGrow: 1, flexBasis: 420, backgroundColor: surface.card }]}>
      {title && <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: ink.base }}>{title}</Text>}
      {children}
    </View>
  );
}

function Btn({ label, onPress, danger, primary, disabled }: { label: string; onPress: () => void; danger?: boolean; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: "center", borderRadius: 14, borderWidth: 2, opacity: disabled ? 0.5 : 1,
        borderColor: danger ? role.sound.stroke : primary ? role.action.stroke : surface.line, backgroundColor: primary ? role.action.fill : surface.card }}>
      <Text style={{ fontWeight: "600", fontSize: 15, color: danger ? role.sound.stroke : primary ? role.action.stroke : ink.base }}>{label}</Text>
    </Pressable>
  );
}

const inputStyle = { minHeight: 44, minWidth: 240, flexGrow: 1, borderWidth: 2, borderColor: surface.line, borderRadius: 14, paddingHorizontal: 12, fontSize: 17, color: ink.base, backgroundColor: surface.card } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function CloudCard() {
  const status = useSync((s) => s.status);
  const email = useSync((s) => s.email);
  const error = useSync((s) => s.error);
  const lastSyncedAt = useSync((s) => s.lastSyncedAt);
  const paused = useSync((s) => s.paused);
  const [mail, setMail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  if (!isSupabaseConfigured) {
    return <Card title="Cloud backup"><Text style={{ color: ink.soft, fontSize: 16 }}>Cloud backup is off on this build. Everything stays on this device.</Text></Card>;
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch { setMsg("Could not reach the cloud. Please try again."); } finally { setBusy(false); }
  };

  if (status === "signedOut" || status === "off") {
    const ready = EMAIL_RE.test(mail.trim()) && password.length >= 8 && !busy;
    return (
      <Card title="Cloud backup">
        <Text style={{ color: ink.soft, fontSize: 16 }}>Sign in to back up your readers and see every device in one place. Only student IDs and progress are saved. Nicknames stay on this device.</Text>
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <TextInput value={mail} onChangeText={setMail} inputMode="email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
            placeholder="Email" placeholderTextColor={ink.faint} accessibilityLabel="Email" style={inputStyle} />
          <TextInput value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false}
            placeholder="Password (8 or more characters)" placeholderTextColor={ink.faint} accessibilityLabel="Password" style={inputStyle} />
        </View>
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <Btn label={busy ? "One moment..." : "Sign in"} primary disabled={!ready} onPress={() => void run(async () => {
            const e = await signIn(mail.trim(), password);
            if (e) setMsg(e); else setPassword("");
          })} />
          <Btn label="Create account" disabled={!ready} onPress={() => void run(async () => {
            const r = await signUp(mail.trim(), password);
            if (r.error) setMsg(r.error);
            else if (r.needsConfirm) setMsg("Check your email for a link to confirm, then sign in.");
            else setPassword("");
          })} />
        </View>
        {msg && <Text style={{ color: role.focus.stroke, fontSize: 16 }}>{msg}</Text>}
      </Card>
    );
  }

  const line = paused ? "Cloud backup is paused. Press Sync now to start again."
    : status === "syncing" ? "Saving to the cloud..."
    : status === "error" ? (error || "Could not reach the cloud. Your readers are safe on this device. We will try again.")
    : `All saved${lastSyncedAt ? ` · last saved ${new Date(lastSyncedAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}` : ""}`;
  const lineColor = paused || status === "error" ? role.focus.stroke : status === "syncing" ? role.action.stroke : role.success.stroke;
  return (
    <Card title="Cloud backup">
      <Text style={{ fontSize: 16, color: ink.base }}>Signed in as <Text style={{ fontWeight: "700" }}>{email ?? ""}</Text></Text>
      <Text style={{ fontSize: 16, color: lineColor }}>{line}</Text>
      <Text style={{ color: ink.soft }}>The cloud copy keeps only the first two letters and the digits of each Student ID. Use IDs like S001, never a name.</Text>
      <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
        <Btn label="Sync now" primary disabled={busy || status === "syncing"} onPress={() => void run(() => pushNow({ resume: true }))} />
        <Btn label="Sign out" disabled={busy} onPress={() => void run(async () => { await signOut(); setConfirmDel(false); })} />
        <Btn label={confirmDel ? "Tap again to delete the cloud copy" : "Delete cloud data"} danger disabled={busy} onPress={() => {
          if (!confirmDel) { setConfirmDel(true); return; }
          setConfirmDel(false);
          void run(async () => { const e = await deleteCloudData(); setMsg(e ?? "The cloud copy is deleted."); });
        }} />
      </View>
      <Text style={{ color: ink.soft }}>Deleting the cloud copy keeps every reader on this device.</Text>
      {msg && <Text style={{ color: role.focus.stroke, fontSize: 16 }}>{msg}</Text>}
    </Card>
  );
}

export function CloudRoster({ onOpen }: { onOpen: (localId: string) => void }) {
  const signedIn = useCloudSignedIn();
  const remoteIds = useSync((s) => s.remoteIds);
  const profiles = useProfiles((s) => s.profiles);
  const [rows, setRows] = useState<RemoteStudent[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    try { setRows(await fetchRoster()); } catch { setErr("Could not reach the cloud. Your readers are safe on this device. Try Refresh in a moment."); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (signedIn) void load(); }, [signedIn, load]);
  if (!signedIn) return null;

  const localFor = (studentId: string) => {
    const hit = Object.entries(remoteIds).find(([lid, rid]) => rid === studentId && profiles.some((p) => p.id === lid));
    return hit ? hit[0] : null;
  };
  const list = [...(rows ?? [])].sort((x, y) => x.code.localeCompare(y.code, undefined, { numeric: true }));
  const conv = list.map((r) => ({ r, p: remoteToProfile(r, r.id, "") }));

  const csv = () => downloadCsv("classroom-cloud.csv", [
    ["student_id", "current_lesson", "lessons_finished", "zoo_friend", "sounds_learned", "days_played_total", "last_played", "first_try_pct", ...SKILLS.map((k) => `${k}_first_try_pct`)],
    ...conv.map(({ p }) => {
      const sounds = new Set(p.completed.flatMap((n) => lesson(n).targetGraphemes)).size;
      const sk = (k: Skill) => (p.skills[k].attempts ? Math.round((p.skills[k].firstTry / p.skills[k].attempts) * 100) : "");
      const ft = firstTry(p);
      return [p.code, p.currentLesson, p.completed.length, tierShortName(tierForLesson(p.currentLesson).level), sounds, p.daysPlayed.length, lastPlayed(p) ?? "",
        ft === null ? "" : Math.round(ft * 100), ...SKILLS.map(sk)];
    }),
  ]);
  const cols = [["ID", 70], ["Zoo friend", 130], ["Lesson", 70], ["Finished", 80], ["Days in all", 90], ["Last played", 100], ["First try", 80]] as const;

  return (
    <Card>
      <View style={[styles.row, { justifyContent: "space-between", flexWrap: "wrap", gap: 12 }]}>
        <View style={{ gap: 4 }}>
          <Text style={{ color: role.action.stroke, fontWeight: "700", letterSpacing: 1.5 }}>CLASSROOM · ALL DEVICES</Text>
          <Text style={{ fontFamily: font.uiBold, fontSize: 32, color: ink.base }}>{rows ? `${list.length} ${list.length === 1 ? "reader" : "readers"}` : "Cloud readers"}</Text>
          <Text style={{ color: ink.soft }}>Readers saved to the cloud from every device. Nicknames stay on each device.</Text>
        </View>
        <View style={[styles.row, { gap: 10 }]}>
          <Btn label={loading ? "Loading..." : "Refresh"} disabled={loading} onPress={() => void load()} />
          {Platform.OS === "web" && <Btn label="Export CSV" primary disabled={!list.length} onPress={csv} />}
        </View>
      </View>
      {err && <Text style={{ color: role.focus.stroke, fontSize: 16 }}>{err}</Text>}
      {loading && !rows && <Text style={{ color: ink.soft }}>Loading cloud readers...</Text>}
      {rows && !list.length && <Text style={{ color: ink.soft }}>Nothing in the cloud yet. Readers appear here after the first sync.</Text>}
      {list.length > 0 && <ScrollView horizontal>
        <View>
          <View style={[styles.row, { gap: 14, paddingVertical: 8 }]}>
            {cols.map(([c, w]) => <Text key={c} style={{ width: w, fontWeight: "700", color: ink.soft }}>{c}</Text>)}
          </View>
          {conv.map(({ r, p }) => {
            const t = tierForLesson(p.currentLesson);
            const localId = localFor(r.id);
            return (
              <Pressable key={r.id} disabled={!localId} onPress={() => { if (localId) onOpen(localId); }}
                style={[styles.row, { gap: 14, minHeight: 44, borderTopWidth: 1, borderColor: surface.lineSoft, paddingVertical: 8 }]}>
                <Text style={{ width: 70, fontWeight: "700", color: role.action.stroke }}>{p.code}</Text>
                <View style={[styles.row, { width: 130, gap: 6 }]}><AvatarBadge level={t.level} size={30} /><Text style={{ color: ink.base }}>{tierShortName(t.level)}</Text></View>
                <Text style={{ width: 70, color: ink.base }}>{p.currentLesson}</Text>
                <Text style={{ width: 80, color: ink.base }}>{p.completed.length}</Text>
                <Text style={{ width: 90, color: ink.base }}>{p.daysPlayed.length}</Text>
                <Text style={{ width: 100, color: ink.base }}>{shortDay(lastPlayed(p))}</Text>
                <Text style={{ width: 80, color: ink.base }}>{pct(firstTry(p))}</Text>
                {localId
                  ? <Text style={{ backgroundColor: role.success.fill, color: role.success.stroke, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>This device</Text>
                  : <Btn label="Add to this device" onPress={() => onOpen(restoreStudent(r))} />}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>}
    </Card>
  );
}
