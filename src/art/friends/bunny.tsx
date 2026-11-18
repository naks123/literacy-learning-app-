// The Babbling Bunny: a pink paper bunny with round glasses and a carrot.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Bunny() {
  return (
    <>
      <Cut d={cutPoly([[42, 46], [36, 8], [48, 4], [54, 44]], "bu-ear-l", { jitter: 0.8, round: 6, smooth: true })} fill={toneTint.rose} />
      <Cut d={cutPoly([[66, 44], [74, 6], [86, 10], [78, 46]], "bu-ear-r", { jitter: 0.8, round: 6, smooth: true })} fill={toneTint.rose} />
      <Cut d={cutPoly([[44, 40], [41, 14], [47, 12], [50, 40]], "bu-in-l", { jitter: 0.5, round: 3, smooth: true })} fill={tone.rose} />
      <Cut d={cutPoly([[70, 40], [76, 14], [81, 16], [76, 40]], "bu-in-r", { jitter: 0.5, round: 3, smooth: true })} fill={tone.rose} />
      <Cut d={cutBlob(60, 92, 30, 24, "bu-body", { n: 13 })} fill={toneTint.rose} />
      <Cut d={cutBlob(60, 96, 17, 16, "bu-belly", { n: 10 })} fill={paper.white} />
      <Cut d={cutBlob(44, 113, 10, 5.5, "bu-foot-l", { n: 8 })} fill={toneTint.rose} />
      <Cut d={cutBlob(76, 113, 10, 5.5, "bu-foot-r", { n: 8 })} fill={toneTint.rose} />
      <Cut d={cutBlob(60, 58, 26, 23, "bu-head", { n: 12 })} fill={toneTint.rose} />
      {/* carrot */}
      <Cut d={cutPoly([[78, 86], [96, 80], [84, 104]], "bu-carrot", { jitter: 0.6, round: 3 })} fill={tone.marigold} />
      <Cut d={cutPoly([[92, 80], [100, 70], [98, 82], [106, 76], [100, 84]], "bu-leaf", { jitter: 0.5, round: 1.5 })} fill={tone.leaf} />
      <Cut d={cutBlob(80, 92, 6.5, 6, "bu-paw", { n: 8 })} fill={toneTint.rose} />
      {/* glasses */}
      <Ink stroke d="M38.5 55 A9.5 9.5 0 1 0 57.5 55 A9.5 9.5 0 1 0 38.5 55 M62.5 55 A9.5 9.5 0 1 0 81.5 55 A9.5 9.5 0 1 0 62.5 55 M57.5 54 Q60 52 62.5 54" w={2.8} color={toneDeep.plum} />
      <Dot x={48} y={56} r={3.4} /><Dot x={72} y={56} r={3.4} />
      <Dot x={49.2} y={54.8} r={1.1} color={paper.white} /><Dot x={73.2} y={54.8} r={1.1} color={paper.white} />
      <Cut d={cutBlob(60, 66, 3.6, 2.6, "bu-nose", { n: 6 })} fill={tone.rose} />
      <Ink stroke d="M60 68 L60 71 M55 72 Q60 75 65 72" w={2} color={ink.base} />
      <Cut d={cutBlob(42, 68, 4.4, 3, "bu-ck-l", { n: 6 })} fill={tone.rose} />
      <Cut d={cutBlob(78, 68, 4.4, 3, "bu-ck-r", { n: 6 })} fill={tone.rose} />
    </>
  );
}
