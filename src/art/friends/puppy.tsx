// The Phonics Puppy: a golden paper pup wearing big headphones.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Puppy() {
  return (
    <>
      <Cut d={cutStrip([[88, 96], [100, 86], [104, 74]], 7, "pp-tail", { taper: 0.6 })} fill={tone.marigold} />
      <Cut d={cutBlob(60, 92, 28, 23, "pp-body", { n: 13 })} fill={tone.marigold} />
      <Cut d={cutBlob(60, 96, 15, 15, "pp-belly", { n: 10 })} fill={toneTint.marigold} />
      <Cut d={cutBlob(45, 113, 9, 5.5, "pp-foot-l", { n: 8 })} fill={toneTint.marigold} />
      <Cut d={cutBlob(75, 113, 9, 5.5, "pp-foot-r", { n: 8 })} fill={toneTint.marigold} />
      <Cut d={cutBlob(60, 54, 27, 25, "pp-head", { n: 12 })} fill={tone.marigold} />
      <Cut d={cutPoly([[36, 40], [26, 46], [28, 70], [38, 66]], "pp-ear-l", { jitter: 0.8, round: 5, smooth: true })} fill={toneDeep.marigold} />
      <Cut d={cutPoly([[84, 40], [94, 46], [92, 70], [82, 66]], "pp-ear-r", { jitter: 0.8, round: 5, smooth: true })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(60, 66, 14, 11, "pp-muzzle", { n: 10 })} fill={paper.white} />
      <Cut d={cutBlob(68, 46, 7, 6, "pp-patch", { n: 8 })} fill={toneDeep.marigold} />
      {/* headphones */}
      <Cut d={cutStrip([[33, 50], [38, 32], [60, 24], [82, 32], [87, 50]], 5.5, "pp-band")} fill={tone.pond} />
      <Cut d={cutBlob(33, 54, 7.5, 10, "pp-cup-l", { n: 9 })} fill={tone.tomato} />
      <Cut d={cutBlob(87, 54, 7.5, 10, "pp-cup-r", { n: 9 })} fill={tone.tomato} />
      <Dot x={50} y={52} r={3.6} /><Dot x={70} y={52} r={3.6} />
      <Dot x={51.2} y={50.8} r={1.2} color={paper.white} /><Dot x={71.2} y={50.8} r={1.2} color={paper.white} />
      <Cut d={cutBlob(60, 62, 5, 3.6, "pp-nose", { n: 7 })} fill={ink.base} />
      <Ink stroke d="M60 65 L60 68 M54 69 Q60 73 66 69" w={2} color={ink.base} />
      <Cut d={cutBlob(60, 73, 3.4, 3, "pp-tongue", { n: 6 })} fill={tone.rose} />
    </>
  );
}
