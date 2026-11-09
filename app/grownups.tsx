import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, Switch, Text, TextInput, View, useWindowDimensions } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import { AvatarBadge, PurdueStamp, inked, styles, tierShortName } from "../src/components/kit";
import { TeacherAccount } from "../src/components/TeacherAccount";
import { APP_NAME } from "../src/config/app";
import { MASTERY, STUCK } from "../src/config/learning";
import { loadVoices, say, type VoiceOption } from "../src/lib/audio/audio";
import { LESSONS, lesson, lessonBlurb } from "../src/lib/curriculum/data";
import { firstTryAccuracy, localDate, masteryMap, stuckReason, weeklyAccuracy } from "../src/lib/progress/metrics";
import type { MasteryStatus } from "../src/lib/progress/types";
import { TIERS, tierForLesson } from "../src/lib/progression/xp";
import { deleteStudentRemote } from "../src/lib/sync/sync";
import { daysFor, eventsFor, logLevelChange, schoolDaysThisWeek, useEvents } from "../src/store/events";
import { cleanCode, useProfiles, type Profile } from "../src/store/profiles";
import { useSettings } from "../src/store/settings";
import { font, handCorners, paper } from "../src/theme/tokens";

const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);
const shortDate = (d: string | null) => (d ? new Date(d + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" }) : "-");
/** Every grapheme in UFLI order, once. */
const ALL_GRAPHEMES = [...new Set(LESSONS.flatMap((l) => l.targetGraphemes.map((g) => g.toLowerCase())))];
const showG = (g: string) => g.replace(/^[-_]/, "").replace(/_/, "‿");

function downloadCsv(name: string, rows: (string | number | boolean)[][]) {
  if (Platform.OS !== "web") return;
  const text = rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",")).join("\n");
  const doc = (globalThis as unknown as { document: Document }).document;
  const a = doc.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
}

/** Everything the teacher screens show for one reader, computed from the event log. */
function summary(p: Profile, st = useEvents.getState()) {
  const ev = eventsFor(p.id, st);
  const days = daysFor(p, st);
  const gm = masteryMap(ev.attempts, "grapheme");
  return {
    ev, days, gm,
    mastered: [...gm.values()].filter((v) => v === "mastered").length,
    week: schoolDaysThisWeek(days),
    last: days[days.length - 1] ?? null,
    acc: firstTryAccuracy(ev.attempts),
    stuck: stuckReason(ev.sessions, ev.attempts, p.currentLesson),
    tier: tierForLesson(p.currentLesson),
  };
}

// ---------- small grown-up building blocks (paper style, quieter than kid mode) ----------

function Panel({ title, note, children, half }: { title?: string; note?: string; children: React.ReactNode; half?: boolean }) {
  return (
    <View style={[inked(paper.card, 4), handCorners(18), { padding: 20, gap: 12, borderWidth: 2.5 }, half && { flexGrow: 1, flexBasis: 420 }]}>
      {title && <Text style={{ fontFamily: font.uiBold, fontSize: 22, color: paper.ink }}>{title}</Text>}
      {note && <Text style={{ fontSize: 14, color: paper.inkSoft, marginTop: -6 }}>{note}</Text>}
      {children}
    </View>
  );
}

function Btn({ label, onPress, kind = "plain", icon }: { label: string; onPress: () => void; kind?: "plain" | "primary" | "danger"; icon?: keyof typeof MaterialCommunityIcons.glyphMap }) {
  const fill = kind === "primary" ? paper.mustard : kind === "danger" ? paper.blush : paper.card;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.row, { gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: paper.ink, backgroundColor: fill,
        shadowColor: paper.ink, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height: pressed ? 0 : 3 }, transform: [{ translateY: pressed ? 3 : 0 }] }]}>
      {icon && <MaterialCommunityIcons name={icon} size={18} color={paper.ink} />}
      <Text style={{ fontFamily: font.ui, fontSize: 15, color: paper.ink }}>{label}</Text>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={{ minWidth: 120, gap: 0 }}>
      <Text style={{ fontFamily: font.uiBold, fontSize: 30, color: paper.ink }}>{value}</Text>
      <Text style={{ fontSize: 14, color: paper.inkSoft }}>{label}</Text>
    </View>
  );
}

function Flag({ text }: { text: string }) {
  return (
    <View style={[styles.row, { gap: 4, backgroundColor: paper.cream, borderWidth: 1.5, borderColor: "#8A5A00", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" }]}>
      <MaterialCommunityIcons name="flag-outline" size={14} color="#8A5A00" />
      <Text style={{ fontSize: 13, color: "#6B4500" }}>{text}</Text>
    </View>
  );
}

// ---------- charts ----------

/** First-try accuracy by week. One series, so no legend; the hovered/tapped bar shows its numbers. */
function WeeklyChart({ data }: { data: ReturnType<typeof weeklyAccuracy> }) {
  const [hi, setHi] = useState<number | null>(null);
  const W = 460, H = 180, padL = 36, padB = 26, bw = (W - padL) / data.length;
  const padT = 10;
  const y = (v: number) => padT + (H - padB - padT) * (1 - v);
  const any = data.some((d) => d.accuracy !== null);
  const sel = hi !== null ? data[hi] : null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 14, color: paper.inkSoft, minHeight: 20 }}>
        {sel ? `Week of ${shortDate(sel.weekStart)}: ${pct(sel.accuracy)} right on first try (${sel.count} answers)` : any ? "Tap or point at a week to see its numbers." : "No answers yet."}
      </Text>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel="First try accuracy by week">
        {[0, 0.5, 1].map((t) => (
          <Line key={t} x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke={paper.line} strokeWidth={1} />
        ))}
        {[0, 0.5, 1].map((t) => <SvgText key={`l${t}`} x={padL - 6} y={y(t) + 4} fontSize={11} fill={paper.inkSoft} textAnchor="end">{`${t * 100}%`}</SvgText>)}
        <Line x1={padL} x2={W} y1={y(STUCK.lowAccuracy)} y2={y(STUCK.lowAccuracy)} stroke={paper.inkFaint} strokeWidth={1} strokeDasharray="4 4" />
        {data.map((d, i) => {
          const x = padL + i * bw;
          return (
            <Rect key={d.weekStart} x={x} y={0} width={bw} height={H - padB} fill="transparent"
              onPress={() => setHi(i)} />
          );
        })}
        {data.map((d, i) => {
          if (d.accuracy === null) return null;
          const x = padL + i * bw + bw * 0.22, w = bw * 0.56, top = y(d.accuracy);
          return <Rect key={`b${d.weekStart}`} x={x} y={top} width={w} height={Math.max(2, H - padB - top)} rx={4} fill={hi === i ? "#1F6F65" : paper.teal} pointerEvents="none" />;
        })}
        {data.map((d, i) => (i % 2 === data.length % 2 ? null :
          <SvgText key={`x${d.weekStart}`} x={padL + i * bw + bw / 2} y={H - 8} fontSize={11} fill={paper.inkSoft} textAnchor="middle">{shortDate(d.weekStart)}</SvgText>))}
      </Svg>
      <Text style={{ fontSize: 13, color: paper.inkSoft }}>Dashed line: {Math.round(STUCK.lowAccuracy * 100)}%, where we flag a reader for a closer look.</Text>
    </View>
  );
}

const CELL: Record<MasteryStatus, { bg: string; border: string; text: string; dashed?: boolean }> = {
  mastered: { bg: paper.leaf, border: paper.ink, text: paper.ink },
  inProgress: { bg: paper.cream, border: "#8A5A00", text: paper.ink, dashed: true },
  notStarted: { bg: "transparent", border: paper.line, text: paper.inkFaint },
};
const STATUS_WORD: Record<MasteryStatus, string> = { mastered: "Mastered", inProgress: "Practicing", notStarted: "Not started" };

/** Every UFLI grapheme as a cell; fill + border style + a check mark mean status (not color alone). */
function MasteryGrid({ gm, upTo }: { gm: Map<string, MasteryStatus>; upTo: number }) {
  const [hi, setHi] = useState<string | null>(null);
  const reached = new Set(LESSONS.filter((l) => l.lessonNumber <= upTo).flatMap((l) => l.targetGraphemes.map((g) => g.toLowerCase())));
  return (
    <View style={{ gap: 10 }}>
      <View style={[styles.row, { gap: 14, flexWrap: "wrap" }]}>
        {(["mastered", "inProgress", "notStarted"] as const).map((k) => (
          <View key={k} style={[styles.row, { gap: 6 }]}>
            <View style={{ width: 18, height: 18, borderRadius: 4, backgroundColor: CELL[k].bg, borderWidth: 2, borderColor: CELL[k].border, borderStyle: CELL[k].dashed ? "dashed" : "solid" }} />
            <Text style={{ fontSize: 13, color: paper.inkSoft }}>{STATUS_WORD[k]}</Text>
          </View>
        ))}
        <Text style={{ fontSize: 13, color: paper.inkSoft }}>Faded cells are lessons not reached yet.</Text>
      </View>
      <View style={[styles.row, { flexWrap: "wrap", gap: 5 }]}>
        {ALL_GRAPHEMES.map((g) => {
          const s = gm.get(g) ?? "notStarted";
          const c = CELL[s];
          return (
            <Pressable key={g} accessibilityLabel={`${showG(g)}: ${STATUS_WORD[s]}`} onPress={() => setHi(g)} onHoverIn={() => setHi(g)}
              style={{ minWidth: 40, height: 34, paddingHorizontal: 4, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: c.bg, borderWidth: 2, borderColor: c.border,
                borderStyle: c.dashed ? "dashed" : "solid", opacity: reached.has(g) || s !== "notStarted" ? 1 : 0.4 }}>
              <Text style={{ fontFamily: font.readBold, fontSize: 15, color: c.text }}>{showG(g)}{s === "mastered" ? " ✓" : ""}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ fontSize: 14, color: paper.inkSoft, minHeight: 20 }}>{hi ? `"${showG(hi)}" is ${STATUS_WORD[gm.get(hi) ?? "notStarted"].toLowerCase()}.` : " "}</Text>
    </View>
  );
}

/** Last 4 weeks of school days, one square per day; filled = played. */
function DaysStrip({ days }: { days: string[] }) {
  const set = new Set(days);
  const out: string[] = [];
  const d = new Date();
  while (out.length < 20) { if (d.getDay() % 6) out.unshift(localDate(d.getTime())); d.setDate(d.getDate() - 1); }
  return (
    <View style={{ gap: 6 }}>
      <View style={[styles.row, { gap: 4, flexWrap: "wrap" }]}>
        {out.map((x, i) => (
          <View key={x} accessibilityLabel={`${shortDate(x)}: ${set.has(x) ? "played" : "did not play"}`}
            style={{ width: 18, height: 18, borderRadius: 4, marginRight: i % 5 === 4 ? 6 : 0, backgroundColor: set.has(x) ? paper.teal : "transparent", borderWidth: 2, borderColor: set.has(x) ? paper.ink : paper.line }} />
        ))}
      </View>
      <Text style={{ fontSize: 13, color: paper.inkSoft }}>Last 4 school weeks, Monday to Friday. Filled square = played that day.</Text>
    </View>
  );
}

// ---------- student detail ----------

function StudentDetail({ p, onBack }: { p: Profile; onBack: () => void }) {
  useEvents((e) => e.attempts.length + e.sessions.length + e.levelChanges.length); // re-render on new events
  const st = useProfiles.getState();
  const sm = summary(p);
  const l = lesson(p.currentLesson);
  const next = TIERS[sm.tier.level];
  const weekly = useMemo(() => weeklyAccuracy(sm.ev.attempts, 8), [sm.ev.attempts.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [jump, setJump] = useState(String(p.currentLesson));
  const [reason, setReason] = useState("");
  const [code, setCode] = useState(p.code);
  const [confirmDel, setConfirmDel] = useState(false);
  const codeTaken = useProfiles((x) => x.profiles.some((o) => o.id !== p.id && o.code === code));
  const n = Number(jump);
  const ok = Number.isInteger(n) && n >= 1 && n <= 128 && n !== p.currentLesson;
  const move = (to: number) => {
    if (to === p.currentLesson) return;
    logLevelChange(p.id, p.currentLesson, to, "teacher", reason.trim() || undefined);
    st.moveLesson(p.id, to);
    setJump(String(to));
    setReason("");
  };
  const sessions = [...sm.ev.sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 8);
  const changes = [...sm.ev.levelChanges].sort((a, b) => b.at - a.at).slice(0, 8);
  const remove = () => {
    void deleteStudentRemote(p.id);
    useEvents.getState().removeStudent(p.id);
    st.remove(p.id);
    onBack();
  };

  return (
    <View style={{ gap: 18 }}>
      <View style={[styles.row, { gap: 10 }]}><Btn label="All readers" icon="arrow-left" onPress={onBack} /></View>
      <Panel>
        <View style={[styles.row, { gap: 20, flexWrap: "wrap" }]}>
          <AvatarBadge level={sm.tier.level} size={110} />
          <View style={{ flex: 1, minWidth: 260, gap: 4 }}>
            <Text style={{ fontFamily: font.uiBold, fontSize: 32, color: paper.ink }}>{p.code} <Text style={{ fontFamily: font.ui, fontSize: 20, color: paper.inkSoft }}>{p.nickname}</Text></Text>
            <Text style={{ fontSize: 16, color: paper.ink }}>Lesson {p.currentLesson} of 128, {l.unitName}. {tierShortName(sm.tier.level)} level{next ? `, next friend at lesson ${next.startingLesson}` : ""}.</Text>
            <Text style={{ fontSize: 14, color: paper.inkSoft }}>{lessonBlurb(p.currentLesson)}</Text>
            {sm.stuck && <Flag text={sm.stuck} />}
          </View>
        </View>
        <View style={[styles.row, { gap: 22, flexWrap: "wrap", borderTopWidth: 1.5, borderColor: paper.line, paddingTop: 12 }]}>
          <Stat value={sm.days.length} label="days played" />
          <Stat value={`${sm.week}/5`} label="school days this week" />
          <Stat value={shortDate(sm.last)} label="last played" />
          <Stat value={sm.mastered} label="sounds mastered" />
          <Stat value={pct(sm.acc)} label="right on first try" />
          <Stat value={p.completed.length} label="lessons finished" />
        </View>
      </Panel>

      <Panel title="Sounds" note={`Mastered = right on the first try in ${MASTERY.needCorrect} of the last ${MASTERY.window} tries, across ${MASTERY.minSessions} or more days.`}>
        <MasteryGrid gm={sm.gm} upTo={p.currentLesson} />
      </Panel>

      <View style={[styles.row, { gap: 18, flexWrap: "wrap", alignItems: "stretch" }]}>
        <Panel half title="Right on the first try, by week" note="Before any hint. Hints are normal and help kids learn."><WeeklyChart data={weekly} /></Panel>
        <Panel half title="Days played"><DaysStrip days={sm.days} /></Panel>
      </View>

      <View style={[styles.row, { gap: 18, flexWrap: "wrap", alignItems: "stretch" }]}>
        <Panel half title="Recent sessions">
          {sessions.length ? sessions.map((s) => {
            const a = sm.ev.attempts.filter((x) => x.sessionId === s.id);
            const mins = s.endedAt ? Math.max(1, Math.round((s.endedAt - s.startedAt) / 6e4)) : null;
            return (
              <View key={s.id} style={[styles.row, { gap: 10, borderTopWidth: 1, borderColor: paper.line, paddingTop: 8 }]}>
                <Text style={{ width: 120, fontSize: 15, color: paper.ink }}>{new Date(s.startedAt).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</Text>
                <Text style={{ width: 80, fontSize: 15, color: paper.ink }}>Lesson {s.lesson}</Text>
                <Text style={{ flex: 1, fontSize: 15, color: paper.inkSoft }}>{s.completed ? "Finished" : "Stopped early"}{mins ? `, ${mins} min` : ""}{a.length ? `, ${pct(firstTryAccuracy(a))} first try` : ""}</Text>
              </View>
            );
          }) : <Text style={{ color: paper.inkSoft }}>No sessions yet.</Text>}
        </Panel>
        <Panel half title="Level changes" note="Every move is saved with who made it and why.">
          {changes.length ? changes.map((c) => (
            <View key={c.id} style={{ borderTopWidth: 1, borderColor: paper.line, paddingTop: 8 }}>
              <Text style={{ fontSize: 15, color: paper.ink }}>{new Date(c.at).toLocaleDateString([], { month: "short", day: "numeric" })}: lesson {c.from} to {c.to} ({c.by === "teacher" ? "teacher" : "reading check"})</Text>
              {c.note && <Text style={{ fontSize: 14, color: paper.inkSoft }}>{c.note}</Text>}
            </View>
          )) : <Text style={{ color: paper.inkSoft }}>No changes yet.</Text>}
        </Panel>
      </View>

      <Panel title="Set the level">
        <Text style={{ color: paper.inkSoft }}>Lessons before the new one count as done. Add a short reason so the log makes sense later (no names).</Text>
        <View style={[styles.row, { gap: 10, flexWrap: "wrap" }]}>
          <Btn label="Back 1" onPress={() => move(Math.max(1, p.currentLesson - 1))} />
          <Btn label="Forward 1" onPress={() => move(Math.min(128, p.currentLesson + 1))} />
          <TextInput value={jump} onChangeText={(t) => setJump(t.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" accessibilityLabel="Lesson number" style={inputStyle(80)} />
          <Btn label={ok ? `Go to lesson ${n}` : "Pick 1 to 128"} kind="primary" onPress={() => ok && move(n)} />
        </View>
        <TextInput value={reason} onChangeText={(t) => setReason(t.slice(0, 120))} placeholder="Reason, for example: reads CVC words well in small group" placeholderTextColor={paper.inkFaint}
          accessibilityLabel="Reason for the change" style={inputStyle(undefined)} />
        <View style={[styles.row, { gap: 8, flexWrap: "wrap" }]}>
          {TIERS.map((t) => <Btn key={t.level} label={`${tierShortName(t.level)} (L${t.startingLesson})`} kind={t.level === sm.tier.level ? "primary" : "plain"} onPress={() => move(t.startingLesson)} />)}
        </View>
      </Panel>

      <Panel title="Reader settings">
        <View style={[styles.row, { gap: 10, flexWrap: "wrap" }]}>
          <TextInput value={code} onChangeText={(t) => setCode(cleanCode(t))} autoCapitalize="characters" maxLength={8} accessibilityLabel="Student ID" style={inputStyle(140)} />
          <Btn label={codeTaken ? "ID already used" : "Save ID"} kind="primary" onPress={() => { if (code && !codeTaken) st.update(p.id, () => ({ code })); }} />
          <Text style={{ color: paper.inkSoft, flexShrink: 1 }}>Numbers or initials only. Keep your own list of which ID is which child.</Text>
        </View>
        <View style={[styles.row, { gap: 10, flexWrap: "wrap" }]}>
          <Btn label="Redo reading check" icon="clipboard-text-outline" onPress={() => { st.setActive(p.id); router.push("/placement"); }} />
          <Btn label={confirmDel ? "Tap again: delete this reader and all their data" : "Delete reader"} kind="danger" icon="trash-can-outline" onPress={() => (confirmDel ? remove() : setConfirmDel(true))} />
        </View>
      </Panel>
    </View>
  );
}

const inputStyle = (w?: number) => ({ width: w, minHeight: 44, borderWidth: 2, borderColor: paper.ink, borderRadius: 12, paddingHorizontal: 12, fontSize: 16, color: paper.ink, backgroundColor: paper.card, fontFamily: font.ui });

// ---------- roster ----------

function Roster({ onOpen }: { onOpen: (id: string) => void }) {
  const profiles = useProfiles((x) => x.profiles);
  useEvents((e) => e.attempts.length + e.sessions.length);
  const rows = [...profiles].sort((x, y) => x.code.localeCompare(y.code, undefined, { numeric: true })).map((p) => ({ p, sm: summary(p) }));
  const flagged = rows.filter((r) => r.sm.stuck).length;

  const exportSummary = () => downloadCsv(`readnest-summary-${localDate(Date.now())}.csv`, [
    ["student_id", "current_lesson", "level", "lessons_finished", "sounds_mastered", "days_played", "school_days_this_week", "last_played", "first_try_pct", "flag"],
    ...rows.map(({ p, sm }) => [p.code, p.currentLesson, tierShortName(sm.tier.level), p.completed.length, sm.mastered, sm.days.length, sm.week, sm.last ?? "", sm.acc === null ? "" : Math.round(sm.acc * 100), sm.stuck ?? ""]),
  ]);
  const exportRaw = () => {
    const code = new Map(profiles.map((p) => [p.id, p.code]));
    const e = useEvents.getState();
    downloadCsv(`readnest-attempts-${localDate(Date.now())}.csv`, [
      ["student_id", "session_id", "time", "activity", "lesson", "target", "target_kind", "attempt", "correct", "response_ms"],
      ...e.attempts.filter((a) => code.has(a.studentId)).map((a) => [code.get(a.studentId)!, a.sessionId, new Date(a.at).toISOString(), a.activity, a.lesson, a.target, a.targetKind, a.attempt, a.correct, a.responseMs ?? ""]),
    ]);
  };

  return (
    <Panel>
      <View style={[styles.row, { justifyContent: "space-between", flexWrap: "wrap", gap: 12 }]}>
        <View style={{ gap: 2 }}>
          <Text style={{ fontFamily: font.uiBold, fontSize: 28, color: paper.ink }}>{rows.length} {rows.length === 1 ? "reader" : "readers"}</Text>
          <Text style={{ color: paper.inkSoft }}>{flagged ? `${flagged} flagged for a closer look. ` : ""}Tap a reader for sounds, sessions and level.</Text>
        </View>
        <View style={[styles.row, { gap: 8, flexWrap: "wrap" }]}>
          <Btn label="Add a reader" icon="account-plus-outline" onPress={() => router.push("/add-reader")} />
          <Btn label="Summary CSV" icon="download" kind="primary" onPress={exportSummary} />
          <Btn label="All answers CSV" icon="download" onPress={exportRaw} />
        </View>
      </View>
      {rows.length ? <ScrollView horizontal>
        <View>
          <View style={[styles.row, { gap: 14, paddingVertical: 6 }]}>
            {([["ID", 70], ["Level", 150], ["Lesson", 64], ["Mastered", 80], ["Days", 56], ["This week", 80], ["Last played", 96], ["First try", 76]] as const)
              .map(([c, w]) => <Text key={c} style={{ width: w, fontFamily: font.ui, fontSize: 14, color: paper.inkSoft }}>{c}</Text>)}
          </View>
          {rows.map(({ p, sm }) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Open ${p.code}`} onPress={() => onOpen(p.id)}
              style={({ pressed }) => [styles.row, { gap: 14, borderTopWidth: 1.5, borderColor: paper.line, paddingVertical: 8, backgroundColor: pressed ? paper.cream : "transparent" }]}>
              <Text style={{ width: 70, fontFamily: font.uiBold, fontSize: 17, color: paper.ink }}>{p.code}</Text>
              <View style={[styles.row, { width: 150, gap: 8 }]}><AvatarBadge level={sm.tier.level} size={32} /><Text style={{ color: paper.ink }}>{tierShortName(sm.tier.level)}</Text></View>
              <Text style={{ width: 64, color: paper.ink }}>{p.currentLesson}</Text>
              <Text style={{ width: 80, color: paper.ink }}>{sm.mastered}</Text>
              <Text style={{ width: 56, color: paper.ink }}>{sm.days.length}</Text>
              <Text style={{ width: 80, color: paper.ink }}>{sm.week}/5</Text>
              <Text style={{ width: 96, color: paper.ink }}>{shortDate(sm.last)}</Text>
              <Text style={{ width: 76, color: paper.ink }}>{pct(sm.acc)}</Text>
              {sm.stuck && <Flag text={sm.stuck} />}
            </Pressable>
          ))}
        </View>
      </ScrollView> : <Text style={{ color: paper.inkSoft }}>No readers on this device yet. Add one to start tracking.</Text>}
    </Panel>
  );
}

// ---------- settings ----------

function VoicePicker() {
  const [list, setList] = useState<VoiceOption[]>([]);
  const voiceId = useSettings((st) => st.voiceId);
  const set = useSettings((st) => st.set);
  useEffect(() => { void loadVoices().then(setList); }, []);
  const choose = (id: string | null) => { set({ voiceId: id }); setTimeout(() => say("Hi friend! I'm Pip. Let's read together!"), 50); };
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: font.ui, fontSize: 17, color: paper.ink }}>Backup voice</Text>
      <Text style={{ color: paper.inkSoft }}>Used only for lines without a recorded audio file. Voices come from this device.</Text>
      <View style={[styles.row, { flexWrap: "wrap", gap: 8 }]}>
        <Btn label={`Automatic${voiceId === null && list[0] ? ` (${list[0].name})` : ""}`} kind={voiceId === null ? "primary" : "plain"} onPress={() => choose(null)} />
        {list.slice(0, 12).map((v) => <Btn key={v.id} label={v.name} kind={voiceId === v.id ? "primary" : "plain"} onPress={() => choose(v.id)} />)}
      </View>
    </View>
  );
}

function SettingsTab() {
  const settings = useSettings();
  return (
    <View style={[styles.row, { gap: 18, flexWrap: "wrap", alignItems: "stretch" }]}>
      <Panel half title="Class sync" note="Sign in once per device to keep each reader's progress in your class. Students never sign in."><TeacherAccount /></Panel>
      <Panel half title="This device">
        {([["soundOn", "Sound on"], ["slowVoice", "Slower voice"], ["calmMode", "Calm mode (less motion)"]] as const).map(([k, label]) => (
          <View key={k} style={[styles.row, { gap: 12 }]}>
            <Switch value={settings[k]} onValueChange={(v) => settings.set({ [k]: v })} />
            <Text style={{ fontSize: 16, color: paper.ink }}>{label}</Text>
          </View>
        ))}
        <VoicePicker />
      </Panel>
      <Panel half title="Privacy">
        <Text style={{ fontSize: 15, color: paper.ink }}>Only the student ID, lesson and answers are stored. No names, birthdays, photos, audio or typed text leave this device.</Text>
        <Text style={{ fontSize: 15, color: paper.ink }}>You keep the list of which ID belongs to which child. {APP_NAME} never sees it.</Text>
      </Panel>
    </View>
  );
}

// ---------- page ----------

export default function GrownUps() {
  const profiles = useProfiles((s) => s.profiles);
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"class" | "settings">("class");
  const { width } = useWindowDimensions();
  const p = profiles.find((x) => x.id === sel);
  return (
    <View style={{ flex: 1, backgroundColor: paper.bg }}>
      <View style={[styles.row, { paddingHorizontal: 24, paddingVertical: 12, gap: 18, borderBottomWidth: 3, borderColor: paper.ink, backgroundColor: paper.card, flexWrap: "wrap" }]}>
        <Text style={{ fontFamily: font.uiBold, fontSize: 24, color: paper.ink }}>{APP_NAME} <Text style={{ fontFamily: font.ui, color: paper.inkSoft }}>for grown-ups</Text></Text>
        {(["class", "settings"] as const).map((t) => (
          <Pressable key={t} accessibilityRole="tab" onPress={() => { setTab(t); setSel(null); }} style={{ paddingVertical: 6, borderBottomWidth: 3, borderColor: tab === t ? paper.tomato : "transparent" }}>
            <Text style={{ fontFamily: font.ui, fontSize: 17, color: tab === t ? paper.ink : paper.inkSoft }}>{t === "class" ? "Readers" : "Settings and sync"}</Text>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <Btn label="Back to kid mode" icon="arrow-left" kind="primary" onPress={() => router.replace("/")} />
      </View>
      <ScrollView contentContainerStyle={{ padding: width < 700 ? 14 : 26, gap: 18, maxWidth: 1240, width: "100%", alignSelf: "center" }}>
        {tab === "class" && (p ? <StudentDetail key={p.id} p={p} onBack={() => setSel(null)} /> : <Roster onOpen={setSel} />)}
        {tab === "settings" && <SettingsTab />}
        <View style={[styles.row, { gap: 12, flexWrap: "wrap" }]}>
          <PurdueStamp />
          <Text style={{ color: paper.inkSoft, fontSize: 13 }}>Made with the Boys & Girls Club of the Northern Indiana Corridor. Phonics order follows UFLI Foundations.</Text>
        </View>
      </ScrollView>
    </View>
  );
}
