// pig: a pink pig face with a round snout.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtPig({ size }: { size: number }) {
  return (
    <Art size={size} label="pig">
      <Cut d={cutPoly([[24, 42], [26, 14], [48, 30]], "pig-ear-l", { jitter: 0.6, round: 4 })} fill={toneTint.rose} />
      <Cut d={cutPoly([[96, 42], [94, 14], [72, 30]], "pig-ear-r", { jitter: 0.6, round: 4 })} fill={toneTint.rose} />
      <Cut d={cutPoly([[29, 34], [30, 21], [40, 29]], "pig-in-l", { jitter: 0.3, round: 2 })} fill={tone.rose} />
      <Cut d={cutPoly([[91, 34], [90, 21], [80, 29]], "pig-in-r", { jitter: 0.3, round: 2 })} fill={tone.rose} />
      <Cut d={cutBlob(60, 64, 42, 38, "pig-head", { n: 13 })} fill={toneTint.rose} />
      <Cut d={cutBlob(60, 74, 17, 12, "pig-snout", { n: 10 })} fill={tone.rose} />
      <Cut d={cutBlob(54, 74, 3, 4.4, "pig-n1", { n: 6 })} fill={toneDeep.rose} />
      <Cut d={cutBlob(66, 74, 3, 4.4, "pig-n2", { n: 6 })} fill={toneDeep.rose} />
      <Dot x={45} y={54} r={3.8} /><Dot x={75} y={54} r={3.8} />
      <Dot x={46.2} y={52.8} r={1.2} color={paper.white} /><Dot x={76.2} y={52.8} r={1.2} color={paper.white} />
      <Ink stroke d="M52 91 Q60 96 68 91" w={2.2} color={ink.base} />
    </Art>
  );
}
