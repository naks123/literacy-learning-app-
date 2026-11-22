// Lesson 1 picture tap: tap every picture that starts with the sound. Misses are recorded: the
// step counts as first try only when no non-match was tapped.

import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { pipLine } from "../../lib/copy/pip";
import { picture } from "../../lib/curriculum/data";
import { shuffle, type PictureTapCfg } from "../../lib/progression/lessonPlan";
import { celebrate } from "../feedback";
import { CueRow } from "../cues";
import { ContinueButton, useScale } from "../kit";
import { phonemeItem, sfx, wordItem } from "./audio";
import { ChoiceCard, useIdlePrompt, type GameProps } from "./shared";

export function PictureTapGame({ cfg, phoneme, seed, talk, onResult, onDone, lead }: GameProps & { cfg: PictureTapCfg; phoneme: string; seed: string }) {
  const s = useScale();
  const items = useMemo(() => shuffle([...cfg.matches, ...cfg.nonMatches], seed), [cfg, seed]);
  const [found, setFound] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [wob, setWob] = useState<Record<string, number>>({});
  const all = found.length === cfg.matches.length;
  const prompt = (prefix?: string) => {
    const l = pipLine("pictureTapStart");
    talk(l, "listening", [...(prefix ? [prefix] : []), { text: l }, phonemeItem(phoneme), phonemeItem(phoneme)]);
  };
  const idle = useIdlePrompt(() => prompt(pipLine("idleNudge")), !all, seed);
  useEffect(() => { prompt(lead); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (w: string) => {
    if (found.includes(w) || all) return;
    idle.touch();
    if (cfg.matches.includes(w)) {
      const nf = [...found, w];
      setFound(nf);
      const last = nf.length === cfg.matches.length;
      celebrate(last ? "big" : "small");
      if (last) {
        onResult(misses === 0 && !idle.hinted());
        const l = pipLine("pictureTapDone");
        talk(l, "cheering", [wordItem(w), { text: l }, phonemeItem(phoneme)]);
      } else {
        const praise = pipLine("praise");
        talk(praise, "cheering", [wordItem(w), { text: praise }]);
      }
      return;
    }
    sfx("tryAgain");
    setMisses(misses + 1);
    setWob({ ...wob, [w]: (wob[w] ?? 0) + 1 });
    const l = pipLine("listenAgain");
    talk(l, "thinking", [wordItem(w), { text: l }, phonemeItem(phoneme)]);
  };

  return (
    <View style={{ flex: 1 }}>
      <CueRow active={!all} outer={{ paddingLeft: 480 * s, paddingRight: 40 * s, paddingTop: 30 * s }} row={{ flexWrap: "wrap", gap: 26 * s }}>
        {items.map((w, k) => (
          <ChoiceCard key={w} testID={`option-${w}`} order={k} label={`Picture ${k + 1}`} w={210 * s} h={230 * s} wobbleKey={wob[w] ?? 0}
            attention={idle.pulse && cfg.matches.includes(w) && !found.includes(w)}
            state={found.includes(w) ? "correct" : all ? "faded" : "rest"} onPress={() => tap(w)}>
            <Text style={{ fontSize: 110 * s }}>{picture(w) ?? "❓"}</Text>
          </ChoiceCard>
        ))}
      </CueRow>
      {all && <ContinueButton onPress={onDone} />}
    </View>
  );
}
