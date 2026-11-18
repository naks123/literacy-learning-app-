// fin: a shark fin above blue water.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, tornEdge } from "../paper";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtFin({ size }: { size: number }) {
  return (
    <Art size={size} label="fin">
      <Cut d={cutPoly([[30, 82], [62, 18], [72, 30], [84, 82]], "fin-fin", { jitter: 0.8, round: 4, smooth: false })} fill={tone.night} />
      <Cut d={cutPoly([[58, 30], [62, 20], [70, 30], [66, 54]], "fin-light", { jitter: 0.4, round: 3, smooth: true })} fill={toneTint.night} />
      <Cut d={`M4 116 ${tornEdge(112, "fin-w1", { amp: 4, tooth: 1.2, step: 8, waves: 4 }).map(([x, y]) => `L${4 + x} ${80 + y}`).join(" ")} L116 116 Z`} fill={tone.pond} />
      <Cut d={`M4 116 ${tornEdge(112, "fin-w2", { amp: 3, tooth: 1, step: 8, waves: 5 }).map(([x, y]) => `L${4 + x} ${96 + y}`).join(" ")} L116 116 Z`} fill={toneDeep.pond} />
      <Cut d={cutBlob(26, 86, 6, 2, "fin-foam1", { n: 6 })} fill={paper.white} />
      <Cut d={cutBlob(90, 86, 7, 2, "fin-foam2", { n: 6 })} fill={paper.white} />
    </Art>
  );
}
