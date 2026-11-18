// The Reading Raccoon: grey paper, a dark mask, a ringed tail, and a magnifier.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Raccoon() {
  return (
    <>
      {/* ringed tail */}
      <Cut d={cutStrip([[78, 104], [96, 96], [106, 80]], 14, "ra-tail")} fill={toneTint.night} />
      <Cut d={cutStrip([[92, 99], [97, 94]], 15, "ra-ring1")} fill={tone.night} />
      <Cut d={cutStrip([[101, 89], [104, 83]], 14, "ra-ring2")} fill={tone.night} />
      <Cut d={cutBlob(58, 92, 27, 23, "ra-body", { n: 13 })} fill={toneTint.night} />
      <Cut d={cutBlob(58, 96, 15, 15, "ra-belly", { n: 10 })} fill={paper.white} />
      <Cut d={cutBlob(44, 113, 9, 5.5, "ra-foot-l", { n: 8 })} fill={tone.night} />
      <Cut d={cutBlob(72, 113, 9, 5.5, "ra-foot-r", { n: 8 })} fill={tone.night} />
      <Cut d={cutPoly([[36, 46], [36, 24], [52, 36]], "ra-ear-l", { jitter: 0.6, round: 4 })} fill={toneTint.night} />
      <Cut d={cutPoly([[80, 46], [80, 24], [64, 36]], "ra-ear-r", { jitter: 0.6, round: 4 })} fill={toneTint.night} />
      <Cut d={cutPoly([[30, 52], [58, 34], [86, 52], [74, 74], [58, 80], [42, 74]], "ra-head", { jitter: 1, round: 9, smooth: true })} fill={toneTint.night} />
      <Cut d={cutPoly([[34, 52], [50, 46], [58, 52], [66, 46], [82, 52], [76, 62], [58, 58], [40, 62]], "ra-mask", { jitter: 0.6, round: 4, smooth: true })} fill={tone.night} />
      <Cut d={cutBlob(58, 70, 11, 8, "ra-muzzle", { n: 9 })} fill={paper.white} />
      <Dot x={48} y={54} r={3.2} color={paper.white} /><Dot x={68} y={54} r={3.2} color={paper.white} />
      <Dot x={48.5} y={54.5} r={1.9} /><Dot x={68.5} y={54.5} r={1.9} />
      <Cut d={cutBlob(58, 66, 3.8, 2.8, "ra-nose", { n: 6 })} fill={ink.base} />
      <Ink stroke d="M54 72 Q58 75 62 72" w={2} color={ink.base} />
      {/* magnifier */}
      <Cut d={cutStrip([[28, 100], [18, 112]], 5, "ra-handle")} fill={toneDeep.marigold} />
      <Cut d={cutBlob(32, 92, 12, 12, "ra-ring", { n: 11 })} fill={tone.marigold} />
      <Cut d={cutBlob(32, 92, 8.5, 8.5, "ra-glass", { n: 10 })} fill={toneTint.pond} />
      <Cut d={cutBlob(29, 89, 2.4, 1.6, "ra-glint", { n: 6, rot: -0.6 })} fill={paper.white} />
      <Cut d={cutBlob(40, 98, 5.5, 5, "ra-paw", { n: 7 })} fill={tone.night} />
    </>
  );
}
