import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { supabase } from "../lib/sync/supabase";
import { startAutoSync, syncNow } from "../lib/sync/sync";
import { useAccount } from "../store/account";
import { useEvents } from "../store/events";
import { paper } from "../theme/tokens";

type Cls = { id: string; name: string };

/** Teacher login + class picker for Supabase sync. Lives in the grown-up area only. */
export function TeacherAccount() {
  const acct = useAccount();
  const pending = useEvents((e) => e.attempts.filter((a) => !a.synced).length + e.sessions.filter((s) => !s.synced).length);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [classes, setClasses] = useState<Cls[]>([]);
  const [newClass, setNewClass] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setUser(data.session?.user.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, sess) => setUser(sess?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!supabase || !user) return;
    void supabase.from("classes").select("id,name").order("created_at").then(({ data }) => setClasses(data ?? []));
  }, [user]);

  if (!supabase) {
    return (
      <View style={{ gap: 6 }}>
        <Text style={T.h}>Class sync is off</Text>
        <Text style={T.p}>Progress is saved on this device only. To see every device's students in one place, add your Supabase project URL and anon key to the .env file (see README, "Supabase setup").</Text>
      </View>
    );
  }

  const auth = async (mode: "in" | "up") => {
    setMsg(null);
    const r = mode === "in" ? await supabase!.auth.signInWithPassword({ email, password }) : await supabase!.auth.signUp({ email, password });
    if (r.error) setMsg(r.error.message);
    else if (mode === "up" && !r.data.session) setMsg("Check your email to confirm the account, then sign in.");
    setPassword("");
  };
  const choose = (c: Cls) => { acct.set({ classId: c.id, className: c.name, lastPullAt: null }); startAutoSync(); void syncNow(); };
  const create = async () => {
    const name = newClass.trim();
    if (!name) return;
    const { data, error } = await supabase!.from("classes").insert({ name }).select("id,name").single();
    if (error) { setMsg(error.message); return; }
    setClasses([...classes, data]); setNewClass(""); choose(data);
  };

  if (!user) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={T.h}>Teacher sign-in</Text>
        <Text style={T.p}>Sign in once on each classroom device. Students never need an account.</Text>
        <TextInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" inputMode="email" style={T.input} />
        <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry style={T.input} />
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          <Btn label="Sign in" primary onPress={() => void auth("in")} />
          <Btn label="Create teacher account" onPress={() => void auth("up")} />
        </View>
        {msg && <Text style={T.warn}>{msg}</Text>}
      </View>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={T.h}>Signed in as {user}</Text>
      {acct.classId ? (
        <>
          <Text style={T.p}>This device syncs to <Text style={{ fontWeight: "700" }}>{acct.className}</Text>.{" "}
            {acct.status === "syncing" ? "Syncing now..." : acct.status === "error" ? `Last sync failed: ${acct.error}` : acct.lastSyncAt ? `Last synced ${new Date(acct.lastSyncAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : "Not synced yet."}
            {pending ? ` ${pending} records waiting to upload.` : ""}</Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <Btn label="Sync now" primary onPress={() => void syncNow()} />
            <Btn label="Switch class" onPress={() => acct.set({ classId: null, className: null })} />
            <Btn label="Sign out" onPress={() => { void supabase!.auth.signOut(); acct.set({ classId: null, className: null, status: "off" }); }} />
          </View>
        </>
      ) : (
        <>
          <Text style={T.p}>Pick the class this device belongs to.</Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            {classes.map((c) => <Btn key={c.id} label={c.name} onPress={() => choose(c)} />)}
          </View>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <TextInput value={newClass} onChangeText={setNewClass} placeholder="New class name, e.g. Room 4" maxLength={60} style={[T.input, { minWidth: 240 }]} />
            <Btn label="Create class" primary onPress={() => void create()} />
          </View>
        </>
      )}
      {msg && <Text style={T.warn}>{msg}</Text>}
    </View>
  );
}

function Btn({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: "center", borderRadius: 10, borderWidth: 2, borderColor: paper.ink, backgroundColor: primary ? paper.ink : paper.card }}>
      <Text style={{ fontWeight: "700", fontSize: 15, color: primary ? paper.card : paper.ink }}>{label}</Text>
    </Pressable>
  );
}

const T = {
  h: { fontSize: 18, fontWeight: "700" as const, color: paper.ink },
  p: { fontSize: 15, color: paper.inkSoft, lineHeight: 21 },
  warn: { fontSize: 15, color: paper.tomato },
  input: { minHeight: 44, borderWidth: 2, borderColor: paper.line, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, color: paper.ink, backgroundColor: paper.card },
};
