// cat: a grey cat sitting, with stripes and a curly tail.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneTint } from "../../theme/tokens";

export default function ArtCat({ size }: { size: number }) {
  return (
    <Art size={size} label="cat">
      <Cut d={cutStrip([[78, 102], [98, 98], [104, 80], [96, 70]], 7, "cat-tail")} fill={toneTint.night} />
      <Cut d={cutBlob(58, 86, 25, 22, "cat-body", { n: 12 })} fill={toneTint.night} />
      <Cut d={cutBlob(58, 92, 12, 13, "cat-chest", { n: 9 })} fill={paper.white} />
      <Cut d={cutBlob(46, 106, 8, 4.4, "cat-p1", { n: 7 })} fill={paper.white} />
      <Cut d={cutBlob(70, 106, 8, 4.4, "cat-p2", { n: 7 })} fill={paper.white} />
      <Cut d={cutPoly([[34, 46], [36, 18], [54, 34]], "cat-ear-l", { jitter: 0.5, round: 3 })} fill={toneTint.night} />
      <Cut d={cutPoly([[82, 46], [80, 18], [62, 34]], "cat-ear-r", { jitter: 0.5, round: 3 })} fill={toneTint.night} />
      <Cut d={cutPoly([[39, 38], [40, 25], [48, 33]], "cat-in-l", { jitter: 0.3, round: 1.5 })} fill={tone.rose} />
      <Cut d={cutPoly([[77, 38], [76, 25], [68, 33]], "cat-in-r", { jitter: 0.3, round: 1.5 })} fill={tone.rose} />
      <Cut d={cutBlob(58, 50, 25, 21, "cat-head", { n: 12 })} fill={toneTint.night} />
      <Cut d={cutStrip([[54, 30], [55, 38]], 3, "cat-st1")} fill={tone.night} />
      <Cut d={cutStrip([[62, 30], [61, 38]], 3, "cat-st2")} fill={tone.night} />
      <Dot x={49} y={50} r={3.4} /><Dot x={67} y={50} r={3.4} />
      <Dot x={50} y={49} r={1.1} color={paper.white} /><Dot x={68} y={49} r={1.1} color={paper.white} />
      <Cut d={cutPoly([[55, 57], [61, 57], [58, 61]], "cat-nose", { jitter: 0.3, round: 1 })} fill={tone.rose} />
      <Ink stroke d="M58 61 L58 63 M53 64 Q58 67 63 64 M44 58 L32 56 M44 62 L33 64 M72 58 L84 56 M72 62 L83 64" w={1.4} color={ink.base} />
    </Art>
  );
}
