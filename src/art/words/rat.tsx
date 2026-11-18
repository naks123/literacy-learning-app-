// rat: a grey rat side-on, pointed snout, round pink ears and a long thin pink tail.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, tone, toneTint } from "../../theme/tokens";

export default function ArtRat({ size }: { size: number }) {
  return (
    <Art size={size} label="rat">
      <Cut d={cutStrip([[84, 84], [102, 90], [112, 78], [106, 62]], 3.2, "rat-tail", { taper: 0.7 })} fill={toneTint.rose} />
      <Cut d={cutBlob(66, 76, 28, 18, "rat-body", { n: 12 })} fill={toneTint.night} />
      <Cut d={cutPoly([[48, 62], [14, 72], [46, 86]], "rat-snout", { jitter: 0.6, round: 6, smooth: true })} fill={toneTint.night} />
      <Cut d={cutBlob(46, 56, 10, 11, "rat-ear", { n: 9 })} fill={toneTint.night} />
      <Cut d={cutBlob(46, 57, 6, 7, "rat-ear-in", { n: 8 })} fill={toneTint.rose} />
      <Cut d={cutBlob(15, 73, 3.4, 3, "rat-nose", { n: 6 })} fill={tone.rose} />
      <Cut d={cutBlob(54, 94, 7, 3.6, "rat-f1", { n: 6 })} fill={toneTint.rose} />
      <Cut d={cutBlob(80, 94, 7, 3.6, "rat-f2", { n: 6 })} fill={toneTint.rose} />
      <Dot x={34} y={68} r={2.8} />
      <Ink stroke d="M20 72 L8 66 M20 75 L7 77" w={1.2} color={ink.base} />
    </Art>
  );
}
