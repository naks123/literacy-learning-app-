// dog: a brown dog standing, with a red collar.
import { Art, Cut, Dot } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";

export default function ArtDog({ size }: { size: number }) {
  return (
    <Art size={size} label="dog">
      <Cut d={cutStrip([[94, 56], [104, 44], [108, 34]], 6, "dog-tail", { taper: 0.6 })} fill={ink.soft} />
      <Cut d={cutPoly([[36, 52], [96, 52], [100, 78], [34, 80]], "dog-body", { jitter: 1, round: 10, smooth: true })} fill={ink.soft} />
      {[[40, 76], [52, 78], [80, 78], [92, 76]].map(([x, y], i) => <Cut key={i} d={cutStrip([[x, y], [x, y + 24]], 8, `dog-leg${i}`)} fill={ink.soft} />)}
      {[[40, 102], [52, 103], [80, 103], [92, 102]].map(([x, y], i) => <Cut key={`p${i}`} d={cutBlob(x + 2, y, 6, 3.4, `dog-paw${i}`, { n: 6 })} fill={paper.kraft} />)}
      <Cut d={cutBlob(68, 66, 18, 8, "dog-belly", { n: 9 })} fill={paper.kraft} />
      <Cut d={cutBlob(30, 40, 19, 17, "dog-head", { n: 11 })} fill={ink.soft} />
      <Cut d={cutBlob(18, 48, 11, 8, "dog-snout", { n: 9 })} fill={paper.kraft} />
      <Cut d={cutBlob(11, 44, 4.4, 3.4, "dog-nose", { n: 6 })} fill={ink.base} />
      <Cut d={cutPoly([[36, 26], [50, 28], [48, 52], [40, 50]], "dog-ear", { jitter: 0.6, round: 4, smooth: true })} fill={ink.base} />
      <Dot x={27} y={36} r={3} /><Dot x={27.8} y={35.2} r={1} color={paper.white} />
      <Cut d={cutStrip([[34, 54], [42, 46]], 5, "dog-collar")} fill={tone.tomato} />
      <Cut d={cutBlob(36, 57, 3.4, 3.4, "dog-tag", { n: 6 })} fill={tone.marigold} />
    </Art>
  );
}
