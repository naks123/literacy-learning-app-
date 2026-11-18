// The Champion Cheetah: marigold paper with ink spots, a white muzzle and a gold medal.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Cheetah() {
  const spots: [number, number, number][] = [[44, 84, 2.6], [70, 80, 2.2], [76, 96, 2.6], [40, 100, 2.2], [48, 44, 1.8], [72, 42, 2], [60, 38, 1.6], [86, 104, 2]];
  return (
    <>
      <Cut d={cutStrip([[82, 104], [100, 98], [106, 80], [102, 66]], 7, "ch-tail", { taper: 0.6 })} fill={tone.marigold} />
      <Cut d={cutStrip([[103, 74], [104, 68]], 7.4, "ch-tail-ring")} fill={ink.base} />
      <Cut d={cutBlob(60, 92, 27, 23, "ch-body", { n: 13 })} fill={tone.marigold} />
      <Cut d={cutBlob(60, 96, 14, 15, "ch-belly", { n: 10 })} fill={paper.white} />
      <Cut d={cutBlob(45, 113, 9, 5, "ch-foot-l", { n: 8 })} fill={tone.marigold} />
      <Cut d={cutBlob(75, 113, 9, 5, "ch-foot-r", { n: 8 })} fill={tone.marigold} />
      <Cut d={cutBlob(40, 36, 7, 7, "ch-ear-l", { n: 7 })} fill={tone.marigold} />
      <Cut d={cutBlob(80, 36, 7, 7, "ch-ear-r", { n: 7 })} fill={tone.marigold} />
      <Cut d={cutBlob(40, 37, 3.4, 3.4, "ch-in-l", { n: 6 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(80, 37, 3.4, 3.4, "ch-in-r", { n: 6 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(60, 54, 25, 22, "ch-head", { n: 12 })} fill={tone.marigold} />
      <Cut d={cutBlob(60, 65, 13, 9, "ch-muzzle", { n: 9 })} fill={paper.white} />
      {spots.map(([x, y, r], i) => <Dot key={i} x={x} y={y} r={r} color={toneDeep.sand} />)}
      <Ink stroke d="M49 56 Q47 63 50 67 M71 56 Q73 63 70 67" w={2} color={ink.base} />
      <Dot x={50} y={51} r={3.6} /><Dot x={70} y={51} r={3.6} />
      <Dot x={51.2} y={49.8} r={1.2} color={paper.white} /><Dot x={71.2} y={49.8} r={1.2} color={paper.white} />
      <Cut d={cutPoly([[56, 61], [64, 61], [60, 65.5]], "ch-nose", { jitter: 0.3, round: 1.2 })} fill={ink.base} />
      <Ink stroke d="M55 69 Q60 72 65 69" w={2} color={ink.base} />
      {/* medal */}
      <Cut d={cutPoly([[48, 74], [56, 74], [62, 90], [58, 92]], "ch-rib-l", { jitter: 0.4, round: 1 })} fill={tone.tomato} />
      <Cut d={cutPoly([[72, 74], [64, 74], [58, 90], [62, 92]], "ch-rib-r", { jitter: 0.4, round: 1 })} fill={tone.pond} />
      <Cut d={cutBlob(60, 96, 8.5, 8.5, "ch-medal", { n: 10 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(60, 96, 6, 6, "ch-medal-in", { n: 9 })} fill={toneTint.marigold} />
    </>
  );
}
