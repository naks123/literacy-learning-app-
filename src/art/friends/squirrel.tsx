// The Storybook Squirrel: a russet paper squirrel with a big tail and an open book.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Squirrel() {
  return (
    <>
      <Cut d={cutPoly([[74, 104], [98, 98], [110, 70], [104, 40], [86, 30], [76, 46], [92, 56], [94, 80], [80, 90]], "sq-tail", { jitter: 1.2, round: 6, smooth: true })} fill={tone.tomato} />
      <Cut d={cutPoly([[86, 96], [100, 88], [104, 64], [96, 44], [88, 42], [94, 60], [94, 84]], "sq-tail-in", { jitter: 1, round: 5, smooth: true })} fill={toneTint.tomato} />
      <Cut d={cutBlob(54, 90, 25, 23, "sq-body", { n: 12 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(54, 94, 14, 15, "sq-belly", { n: 10 })} fill={paper.kraft} />
      <Cut d={cutBlob(42, 113, 9, 5, "sq-foot-l", { n: 8 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(66, 113, 9, 5, "sq-foot-r", { n: 8 })} fill={toneDeep.marigold} />
      <Cut d={cutPoly([[36, 40], [38, 22], [48, 36]], "sq-ear-l", { jitter: 0.5, round: 3 })} fill={toneDeep.marigold} />
      <Cut d={cutPoly([[72, 40], [70, 22], [60, 36]], "sq-ear-r", { jitter: 0.5, round: 3 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(54, 56, 22, 20, "sq-head", { n: 12 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(54, 64, 11, 8, "sq-muzzle", { n: 9 })} fill={paper.kraft} />
      <Dot x={46} y={53} r={3.4} /><Dot x={62} y={53} r={3.4} />
      <Dot x={47.1} y={51.9} r={1.1} color={paper.white} /><Dot x={63.1} y={51.9} r={1.1} color={paper.white} />
      <Cut d={cutBlob(54, 61, 3.2, 2.4, "sq-nose", { n: 6 })} fill={ink.base} />
      <Ink stroke d="M50 66 Q54 69 58 66" w={2} color={ink.base} />
      {/* open book */}
      <Cut d={cutPoly([[30, 80], [54, 84], [78, 80], [78, 100], [54, 104], [30, 100]], "sq-cover", { jitter: 0.6, round: 2 })} fill={tone.pond} />
      <Cut d={cutPoly([[33, 79], [53, 83], [53, 100], [33, 97]], "sq-page-l", { jitter: 0.4, round: 1.5 })} fill={paper.white} />
      <Cut d={cutPoly([[55, 83], [75, 79], [75, 97], [55, 100]], "sq-page-r", { jitter: 0.4, round: 1.5 })} fill={paper.white} />
      <Ink stroke d="M37 85 L49 87 M37 90 L49 92 M59 87 L71 85 M59 92 L71 90" w={1.4} color={ink.faint} />
      <Cut d={cutBlob(31, 92, 5, 5, "sq-paw-l", { n: 7 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(77, 92, 5, 5, "sq-paw-r", { n: 7 })} fill={toneDeep.marigold} />
    </>
  );
}
