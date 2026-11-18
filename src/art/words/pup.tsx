// pup: a small white puppy with a brown patch, sitting.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";

export default function ArtPup({ size }: { size: number }) {
  return (
    <Art size={size} label="pup">
      <Cut d={cutBlob(60, 90, 24, 20, "pup-body", { n: 12 })} fill={paper.white} />
      <Cut d={cutBlob(48, 107, 8, 4.4, "pup-p1", { n: 7 })} fill={paper.white} />
      <Cut d={cutBlob(72, 107, 8, 4.4, "pup-p2", { n: 7 })} fill={paper.white} />
      <Cut d={cutStrip([[80, 98], [92, 92], [96, 82]], 6, "pup-tail", { taper: 0.6 })} fill={paper.white} />
      <Cut d={cutBlob(60, 52, 27, 24, "pup-head", { n: 12 })} fill={paper.white} />
      <Cut d={cutBlob(48, 48, 10, 11, "pup-patch", { n: 9 })} fill={tone.sand} />
      <Cut d={cutPoly([[34, 36], [24, 42], [26, 66], [36, 60]], "pup-ear-l", { jitter: 0.6, round: 5, smooth: true })} fill={ink.soft} />
      <Cut d={cutPoly([[86, 36], [96, 42], [94, 66], [84, 60]], "pup-ear-r", { jitter: 0.6, round: 5, smooth: true })} fill={ink.soft} />
      <Dot x={49} y={50} r={3.6} /><Dot x={71} y={50} r={3.6} />
      <Dot x={50.2} y={48.8} r={1.2} color={paper.white} /><Dot x={72.2} y={48.8} r={1.2} color={paper.white} />
      <Cut d={cutBlob(60, 61, 5, 3.6, "pup-nose", { n: 7 })} fill={ink.base} />
      <Ink stroke d="M60 64 L60 66 M55 67 Q60 71 65 67" w={2} color={ink.base} />
      <Cut d={cutStrip([[44, 74], [76, 74]], 4.4, "pup-collar")} fill={tone.pond} />
    </Art>
  );
}
