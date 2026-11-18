// pet: a goldfish swimming in a round bowl.
import { Art, Cut, Dot } from "../cut";
import { cutBlob, cutPoly, tornEdge } from "../paper";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtPet({ size }: { size: number }) {
  return (
    <Art size={size} label="pet">
      <Cut d={cutBlob(60, 66, 44, 42, "pet-bowl", { n: 14, wob: 0.02 })} fill={toneTint.pond} />
      <Cut d={`M18 64 ${tornEdge(84, "pet-water", { amp: 2, tooth: 0.8, step: 8, waves: 3 }).map(([x, y]) => `L${18 + x} ${54 + y}`).join(" ")} L102 64 Q100 102 60 108 Q20 102 18 64 Z`} fill={tone.pond} />
      <Cut d={cutBlob(60, 26, 26, 5, "pet-rim", { n: 10 })} fill={toneDeep.pond} />
      <Cut d={cutPoly([[72, 76], [86, 66], [84, 88]], "pet-tail", { jitter: 0.6, round: 3, smooth: true })} fill={tone.marigold} />
      <Cut d={cutBlob(58, 77, 16, 10, "pet-fish", { n: 10 })} fill={tone.marigold} />
      <Cut d={cutPoly([[54, 68], [62, 62], [64, 70]], "pet-finf", { jitter: 0.4, round: 2 })} fill={tone.marigold} />
      <Dot x={50} y={75} r={2.4} />
      {[[40, 100], [52, 102], [70, 101], [82, 98]].map(([x, y], i) => <Cut key={i} d={cutBlob(x, y, 5, 3.4, `pet-st${i}`, { n: 6 })} fill={[tone.rose, paper.white, tone.leaf, tone.sand][i]} />)}
      <Cut d={cutBlob(36, 40, 3, 7, "pet-shine", { n: 6, rot: 0.6 })} fill={paper.white} />
    </Art>
  );
}
