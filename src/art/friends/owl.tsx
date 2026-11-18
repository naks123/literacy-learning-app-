// The Wise Owl: a plum paper owl with scalloped feathers and a mortarboard.
import { Cut, Dot } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Owl() {
  const scallops: [number, number][] = [[52, 82], [68, 82], [44, 92], [60, 92], [76, 92], [52, 102], [68, 102]];
  return (
    <>
      <Cut d={cutPoly([[30, 64], [22, 90], [34, 104], [40, 80]], "ow-wing-l", { jitter: 0.8, round: 5, smooth: true })} fill={toneDeep.plum} />
      <Cut d={cutPoly([[90, 64], [98, 90], [86, 104], [80, 80]], "ow-wing-r", { jitter: 0.8, round: 5, smooth: true })} fill={toneDeep.plum} />
      <Cut d={cutBlob(60, 74, 31, 40, "ow-body", { n: 14 })} fill={tone.plum} />
      <Cut d={cutBlob(60, 92, 21, 20, "ow-belly", { n: 11 })} fill={toneTint.plum} />
      {scallops.map(([x, y], i) => <Cut key={i} d={cutPoly([[x - 6, y], [x, y + 5], [x + 6, y]], `ow-sc${i}`, { jitter: 0.4, round: 1.5 })} fill={tone.plum} />)}
      <Cut d={cutBlob(48, 114, 6, 3.4, "ow-foot-l", { n: 7 })} fill={tone.marigold} />
      <Cut d={cutBlob(72, 114, 6, 3.4, "ow-foot-r", { n: 7 })} fill={tone.marigold} />
      <Cut d={cutBlob(47, 56, 12, 12, "ow-ring-l", { n: 11 })} fill={tone.marigold} />
      <Cut d={cutBlob(73, 56, 12, 12, "ow-ring-r", { n: 11 })} fill={tone.marigold} />
      <Cut d={cutBlob(47, 56, 8.5, 8.5, "ow-eye-l", { n: 10 })} fill={paper.white} />
      <Cut d={cutBlob(73, 56, 8.5, 8.5, "ow-eye-r", { n: 10 })} fill={paper.white} />
      <Dot x={48} y={57} r={4.2} /><Dot x={72} y={57} r={4.2} />
      <Dot x={49.4} y={55.6} r={1.3} color={paper.white} /><Dot x={73.4} y={55.6} r={1.3} color={paper.white} />
      <Cut d={cutPoly([[55, 64], [65, 64], [60, 73]], "ow-beak", { jitter: 0.4, round: 1.5 })} fill={tone.marigold} />
      {/* mortarboard */}
      <Cut d={cutPoly([[46, 38], [74, 38], [72, 28], [48, 28]], "ow-cap", { jitter: 0.5, round: 2 })} fill={tone.night} />
      <Cut d={cutPoly([[30, 27], [60, 16], [90, 27], [60, 37]], "ow-board", { jitter: 0.6, round: 1.5 })} fill={tone.night} />
      <Cut d={cutStrip([[60, 26], [82, 30], [84, 44]], 2, "ow-tassel")} fill={tone.marigold} />
      <Cut d={cutBlob(84, 46, 2.4, 3.6, "ow-tassel-end", { n: 6 })} fill={tone.marigold} />
    </>
  );
}
