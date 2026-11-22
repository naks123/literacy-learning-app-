// Build It (encoding). The first tap on a tile plays its sound and lifts it ("picked"); that is
// exploring and is never counted. A second tap on the same tile, or a tap on the next slot, places
// it. Feedback is queued after the tile's sound in one say() call.
// Mistakes: miss 1 replays the word's sounds, miss 2 takes the extra tiles out of play and says the
// next sound, miss 3 wiggles the right tile.

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import { picture } from "../../lib/curriculum/data";
import type { BuildWord } from "../../types/curriculum";
import { useProfiles } from "../../store/profiles";
import { font, ink, role, surface } from "../../theme/tokens";
import { celebrate, PopIn } from "../feedback";
import { CorrectBurst, CueRow } from "../cues";
import { Confetti, ContinueButton, Sparkles, styles, useScale } from "../kit";
import { phonemeItem, sfx, soundsOnly, speak, wordItem } from "./audio";
import { GLOW_AT, Tile, displayG, tileItem, useIdlePrompt, type GameProps } from "./shared";

export function BuildItGame({ word: w, lesson, seed, talk, onResult, onDone, lead }: GameProps & { word: BuildWord; lesson: number; seed: string }) {
  const s = useScale();
  const target = useMemo(() => w.tiles.map((t) => t.g.toLowerCase()), [w]);
  const sounds = useMemo(() => w.tiles.map((t) => t.p), [w]);
  const [filled, setFilled] = useState<number[]>([]); // pool indices, in slot order
  const [picked, setPicked] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const [helped, setHelped] = useState(false);
  const [wob, setWob] = useState<Record<number, number>>({});
  const doneW = filled.length === target.length;
  const word = w.word;
  const pos = filled.length;
  /** Pool tiles that are not part of the word: taken out of play from the second miss. */
  const extra = useMemo(() => {
    const need = [...target];
    const out = new Set<number>();
    w.tilePool.forEach((g, pi) => { const k = need.indexOf(g.toLowerCase()); if (k >= 0) need.splice(k, 1); else out.add(pi); });
    return out;
  }, [w, target]);
  const soundOf = (g: string) => tileItem(g, w.tiles.find((t) => t.g.toLowerCase() === g.toLowerCase())?.p);

  const prompt = (prefix?: string) => {
    const l = pipLine("buildStart", { word });
    talk(l, "listening", [...(prefix ? [prefix] : []), { text: l }]);
  };
  const idle = useIdlePrompt(() => prompt(pipLine("idleNudge")), !doneW, seed);
  useEffect(() => { setFilled([]); setPicked(null); setMisses(0); prompt(lead); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const hint = () => {
    idle.touch();
    setHelped(true);
    const l = pipLine("listenAgain");
    talk(l, "pointing", [{ text: l }, ...soundsOnly(sounds)]);
  };

  const place = (pi: number) => {
    const g = w.tilePool[pi].toLowerCase();
    setPicked(null);
    if (g === target[pos]) {
      sfx("pop");
      const nf = [...filled, pi];
      setFilled(nf);
      if (nf.length === target.length) {
        celebrate("big");
        onResult(misses === 0 && !helped && !idle.hinted());
        useProfiles.getState().log("spelling", `Built "${word}"${misses || helped ? " with a little help" : " on the first try"}`);
        const l = pipLine("buildDone", { word });
        talk(l, "cheering", [soundOf(g), { text: l }, ...soundsOnly(sounds), wordItem(word)]);
      } else speak(soundOf(g));
      return;
    }
    sfx("tryAgain");
    setWob({ ...wob, [pi]: (wob[pi] ?? 0) + 1 });
    // Honest evidence: the sound this slot needed was not matched to its spelling.
    useProfiles.getState().markItem(`g:${target[pos]}`, false, lesson);
    const m = misses + 1;
    setMisses(m);
    const l = pipLine("listenAgain");
    if (m === 1) talk(l, "thinking", [soundOf(g), { text: l }, ...soundsOnly(sounds)]);
    else talk(l, "pointing", [soundOf(g), { text: l }, phonemeItem(sounds[pos])]);
  };

  const tapTile = (pi: number) => {
    if (doneW || filled.includes(pi) || (misses >= 2 && extra.has(pi))) return;
    idle.touch();
    if (picked === pi) { place(pi); return; }
    setPicked(pi);
    speak(soundOf(w.tilePool[pi]));
  };
  const tapSlot = (k: number) => {
    if (doneW) return;
    idle.touch();
    if (k === pos && picked !== null) place(picked);
    else if (k < pos) speak(soundOf(w.tilePool[filled[k]]));
  };

  const nextIdx = w.tilePool.findIndex((g, pi) => !filled.includes(pi) && g.toLowerCase() === target[pos]);
  const T = 120 * s;
  const pic = picture(word);
  return (
    <View style={{ flex: 1, paddingLeft: 480 * s, paddingTop: 10 * s }}>
      <CorrectBurst trigger={doneW} spread={2.2} style={{ alignSelf: "flex-start" }}>
      <View style={[styles.row, { gap: 16 * s }]}>
        {target.map((g, k) => {
          const pi = filled[k];
          const has = pi !== undefined;
          const isNext = k === pos && !doneW;
          const linked = w.tiles[k].linkId !== undefined;
          return (
            <Pressable key={k} testID={`slot-${k}`} accessibilityRole="button" accessibilityLabel={has ? displayG(w.tilePool[pi]) : `Space ${k + 1}`} onPress={() => tapSlot(k)}
              style={{ width: T * Math.max(1, g.length * 0.6), height: T * 1.2, borderRadius: 26 * s, alignItems: "center", justifyContent: "center",
                borderWidth: 4 * s, borderStyle: has || isNext ? "solid" : "dashed",
                borderColor: doneW ? role.success.stroke : isNext ? role.focus.stroke : has ? role.action.stroke : surface.line,
                backgroundColor: doneW ? role.success.fill : isNext ? role.focus.fill : has ? role.action.fill : surface.card }}>
              {has && <PopIn><Text style={{ fontFamily: font.read, fontSize: 84 * s, color: ink.base }}>{displayG(w.tilePool[pi])}</Text></PopIn>}
              {linked && <View style={{ position: "absolute", top: -14 * s, width: "60%", height: 10 * s, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderWidth: 3, borderBottomWidth: 0, borderColor: role.focus.stroke }} />}
            </Pressable>
          );
        })}
        <View style={[styles.card, { width: T * 1.6, height: T * 1.2, borderRadius: 26 * s, alignItems: "center", justifyContent: "center", marginLeft: 20 * s, borderColor: doneW ? role.success.stroke : surface.line, borderWidth: doneW ? 4 : 2 }]}>
          {pic ? <Text style={{ fontSize: 90 * s }}>{pic}</Text> : <MaterialCommunityIcons name="puzzle" size={60 * s} color={role.action.stroke} />}
          {doneW && <Sparkles d={T * 1.6} />}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Hear the sounds" onPress={hint}
          style={[styles.circle, { width: 84 * s, height: 84 * s, marginLeft: 16 * s, borderWidth: 4, borderColor: misses ? role.focus.stroke : surface.line, backgroundColor: misses ? role.focus.fill : surface.card }]}>
          <MaterialCommunityIcons name="lightbulb-on-outline" size={44 * s} color={misses ? role.focus.stroke : ink.faint} />
        </Pressable>
      </View>
      </CorrectBurst>
      <CueRow active={!doneW} side="above" outer={{ position: "absolute", left: 480 * s, bottom: 40 * s, right: 220 * s }} row={{ flexWrap: "wrap", gap: 18 * s }}>
        {w.tilePool.map((g, pi) => (
          <PopIn key={`${seed}-${pi}`} delay={pi * 60}>
            <Tile testID={`tile-${pi}`} g={g} used={filled.includes(pi)} picked={picked === pi} faded={misses >= 2 && extra.has(pi)}
              wiggle={(misses >= GLOW_AT || idle.pulse) && pi === nextIdx} wobbleKey={wob[pi] ?? 0} onPress={() => tapTile(pi)} size={T} />
          </PopIn>
        ))}
      </CueRow>
      {doneW && <Confetti count={18} quick />}
      {doneW && <ContinueButton onPress={onDone} />}
    </View>
  );
}
