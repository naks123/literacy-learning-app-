// The Scribbler: a fluffy blue paper monster holding a tomato crayon.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Scribbler() {
  return (
    <>
      <Cut d={cutBlob(44, 110, 9, 6, "sc-foot-l", { n: 8 })} fill={toneDeep.pond} />
      <Cut d={cutBlob(76, 110, 9, 6, "sc-foot-r", { n: 8 })} fill={toneDeep.pond} />
      <Cut d={cutPoly([[38, 30], [34, 14], [46, 24]], "sc-horn-l", { jitter: 0.6, round: 2 })} fill={tone.marigold} />
      <Cut d={cutPoly([[82, 30], [86, 14], [74, 24]], "sc-horn-r", { jitter: 0.6, round: 2 })} fill={tone.marigold} />
      <Cut d={cutBlob(60, 66, 38, 44, "sc-body", { n: 22, wob: 0.07 })} fill={tone.pond} />
      <Cut d={cutBlob(60, 80, 24, 24, "sc-belly", { n: 16, wob: 0.08 })} fill={toneTint.pond} />
      {/* crayon in the right paw */}
      <Cut d={cutStrip([[84, 82], [100, 62]], 9, "sc-crayon")} fill={tone.tomato} />
      <Cut d={cutPoly([[97, 58], [106, 52], [104, 63]], "sc-tip", { jitter: 0.4, round: 1 })} fill={tone.tomato} />
      <Cut d={cutStrip([[88, 77], [94, 69]], 9.6, "sc-wrap")} fill={paper.white} />
      <Cut d={cutBlob(86, 80, 7, 6.5, "sc-paw-r", { n: 8 })} fill={tone.pond} />
      <Cut d={cutBlob(26, 76, 7, 6.5, "sc-paw-l", { n: 8 })} fill={tone.pond} />
      {/* eyes: two big paper discs */}
      <Cut d={cutBlob(48, 48, 10, 10.5, "sc-eye-l", { n: 10 })} fill={paper.white} />
      <Cut d={cutBlob(72, 48, 10, 10.5, "sc-eye-r", { n: 10 })} fill={paper.white} />
      <Dot x={50} y={50} r={4.4} /><Dot x={70} y={50} r={4.4} />
      <Dot x={51.5} y={48.5} r={1.4} color={paper.white} /><Dot x={71.5} y={48.5} r={1.4} color={paper.white} />
      <Ink fill d="M46 64 Q60 76 74 64 Q60 70 46 64 Z" />
      <Cut d={cutPoly([[56, 66.5], [62, 66.8], [59, 71]], "sc-tooth", { jitter: 0.3, round: 0.8 })} fill={paper.white} />
      <Ink stroke d="M46 64 Q60 74 74 64" w={2.6} color={ink.base} />
    </>
  );
}
