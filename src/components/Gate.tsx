import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useReducer, useRef } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { stopAll } from "../lib/audio/audio";
import { useKeyDown } from "../lib/platform/keys";
import { useSettings } from "../store/settings";
import { dim, font, ink, role, surface } from "../theme/tokens";

// Grown-up gate (plan WS4, audit A-P1-7). A multiplication written in words ("seven times six"),
// answered as a number on an on-screen number pad, so no system keyboard appears. A physical
// keyboard works too on web. A miss locks the gate for 30 seconds, and the lock survives closing
// and reopening. The gate never speaks: it is for grown-ups, and a young child cannot read the
// question, nor (at 7 and under) usually do times tables.

export const GATE_LOCK_MS = 30_000;
const MAX_DIGITS = 3;

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

export interface GateQuestion { a: number; b: number; answer: number; text: string }

/** Deterministic per seed: `a` is 6 to 9 and `b` is 3 to 9, written in words. */
export function makeGateQuestion(seed: number): GateQuestion {
  let t = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  const rand = () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const a = 6 + Math.floor(rand() * 4);   // 6..9
  const b = 3 + Math.floor(rand() * 7);   // 3..9
  return { a, b, answer: a * b, text: `${WORDS[a]} times ${WORDS[b]}` };
}

export interface GateState { question: GateQuestion; typed: string; lockedUntil: number; passed: boolean; seed: number; now: number }
export type GateAction =
  | { type: "open"; seed: number; lockedUntil: number; now: number }
  | { type: "digit"; digit: string; now: number }
  | { type: "erase"; now: number }
  | { type: "submit"; now: number }
  | { type: "tick"; now: number };

/**
 * A lock never runs longer than GATE_LOCK_MS from `now`. A saved lock that sits further out (the
 * device clock jumped back) is cut down to that, so nothing can lock the gate for an hour.
 */
export const clampLock = (lockedUntil: number, now: number) => Math.min(lockedUntil, now + GATE_LOCK_MS);

export const isGateLocked = (st: GateState, now: number) => clampLock(st.lockedUntil, now) > now;

/** Whole seconds left on the lock, for display. */
export const lockSecondsLeft = (st: GateState) => Math.max(0, Math.ceil((clampLock(st.lockedUntil, st.now) - st.now) / 1000));

export const initialGate = (seed: number, lockedUntil = 0, now = 0): GateState => {
  const lock = clampLock(lockedUntil, now);
  return { question: makeGateQuestion(seed), typed: "", lockedUntil: lock > now ? lock : 0, passed: false, seed, now };
};

export function gateReducer(st: GateState, a: GateAction): GateState {
  switch (a.type) {
    case "open":
      return initialGate(a.seed, a.lockedUntil, a.now);
    case "tick": {
      // Always a new object, so the countdown re-renders every second.
      const lock = clampLock(st.lockedUntil, a.now);
      return { ...st, now: a.now, lockedUntil: lock > a.now ? lock : 0 };
    }
    case "digit":
      if (st.passed || isGateLocked(st, a.now) || !/^[0-9]$/.test(a.digit) || st.typed.length >= MAX_DIGITS) return st;
      return { ...st, now: a.now, typed: st.typed + a.digit };
    case "erase":
      if (st.passed || isGateLocked(st, a.now)) return st;
      return { ...st, now: a.now, typed: st.typed.slice(0, -1) };
    case "submit": {
      if (st.passed || isGateLocked(st, a.now) || st.typed === "") return st;
      if (Number(st.typed) === st.question.answer) return { ...st, now: a.now, passed: true };
      const seed = st.seed + 1;
      return { question: makeGateQuestion(seed), typed: "", lockedUntil: a.now + GATE_LOCK_MS, passed: false, seed, now: a.now };
    }
  }
}

/** The reducer action for a pad key or a physical key, or null for keys the gate ignores. */
export function keyAction(key: string, now: number): GateAction | null {
  if (/^[0-9]$/.test(key)) return { type: "digit", digit: key, now };
  if (key === "Backspace" || key === "erase") return { type: "erase", now };
  if (key === "Enter" || key === "ok") return { type: "submit", now };
  return null;
}

// Atkinson Hyperlegible arrives with WS2 as `font.adult`; until then the system font is used.
const adultFont = (font as Record<string, string | undefined>).adult;
const adultBold = (font as Record<string, string | undefined>).adultBold ?? adultFont;

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "erase", "0", "ok"] as const;

export function GrownUpGate({ visible, onPass, onCancel }: { visible: boolean; onPass: () => void; onCancel: () => void }) {
  const [st, dispatch] = useReducer(gateReducer, 0, (seed: number) => initialGate(seed));
  const latest = useRef(st);
  latest.current = st;
  const locked = isGateLocked(st, st.now);

  // Fresh question each time the gate opens; keep any lock that is still running.
  useEffect(() => {
    if (!visible) return;
    stopAll();
    const now = Date.now();
    const saved = useSettings.getState().gateLockedUntil;
    // A saved lock past now + 30 s (the clock went back) is cut down where it is stored too,
    // so the next open does not find it and lock again.
    const lock = clampLock(saved, now);
    if (lock !== saved) useSettings.getState().set({ gateLockedUntil: lock });
    dispatch({ type: "open", seed: now, lockedUntil: lock, now });
  }, [visible]);

  // Count down only while locked and open.
  useEffect(() => {
    if (!visible || st.lockedUntil === 0) return;
    const id = setInterval(() => dispatch({ type: "tick", now: Date.now() }), 1000);
    return () => clearInterval(id);
  }, [visible, st.lockedUntil]);

  const press = (key: string) => {
    const action = keyAction(key, Date.now());
    if (!action) return;
    const before = latest.current;
    const after = gateReducer(before, action);
    latest.current = after;
    dispatch(action);
    // Persist a new lock so closing and reopening the gate does not clear it.
    if (after.lockedUntil > before.lockedUntil) useSettings.getState().set({ gateLockedUntil: after.lockedUntil });
    if (after.passed && !before.passed) onPass();
  };
  useKeyDown((key) => { if (key === "Escape") onCancel(); else press(key); }, visible);

  const txt = (size: number, bold = false) => ({ fontFamily: bold ? adultBold : adultFont, fontWeight: bold ? ("700" as const) : ("400" as const), fontSize: size, color: ink.base });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      {/* Tapping outside the card closes the gate. */}
      <Pressable accessibilityLabel="Close" onPress={onCancel} style={{ flex: 1, backgroundColor: dim, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Pressable accessible={false} onPress={() => undefined} style={{ backgroundColor: surface.card, borderRadius: 8, borderWidth: 1, borderColor: surface.line, padding: 28, paddingTop: 24, width: 400, maxWidth: "100%", alignItems: "center", gap: 16 }}>
          <View style={{ alignSelf: "stretch", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={txt(24, true)}>For grown-ups</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close the grown-up gate" onPress={onCancel} hitSlop={8}
              style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 8, borderWidth: 1, borderColor: surface.line, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? surface.line : surface.card })}>
              <MaterialCommunityIcons name="close" size={34} color={ink.base} />
            </Pressable>
          </View>
          {locked ? (
            <Text accessibilityLiveRegion="polite" style={[txt(17), { color: ink.soft, textAlign: "center" }]}>
              Not quite. The gate is locked. Try again in {lockSecondsLeft(st)} seconds.
            </Text>
          ) : (
            <Text style={[txt(20, true), { textAlign: "center" }]}>Type the answer as a number: {st.question.text}</Text>
          )}
          <View accessibilityLabel="Your answer" style={{ width: 200, height: 56, borderRadius: 8, borderWidth: 2, borderColor: locked ? surface.line : role.action.stroke, alignItems: "center", justifyContent: "center", backgroundColor: surface.card }}>
            <Text style={txt(30, true)}>{st.typed || " "}</Text>
          </View>
          <View style={{ width: 252, flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {KEYS.map((k) => {
              const label = k === "erase" ? "Erase" : k === "ok" ? "OK" : k;
              const primary = k === "ok";
              return (
                <Pressable key={k} accessibilityRole="button" accessibilityLabel={k === "erase" ? "Erase a digit" : k === "ok" ? "Check answer" : k}
                  disabled={locked} onPress={() => press(k)}
                  style={({ pressed }) => ({
                    width: 76, height: 64, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center",
                    borderColor: primary ? role.action.stroke : surface.line,
                    backgroundColor: primary ? role.action.stroke : pressed ? surface.line : surface.card,
                    opacity: locked ? 0.4 : 1,
                  })}>
                  <Text style={[txt(k.length > 1 ? 17 : 26, true), primary ? { color: surface.card } : null]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
