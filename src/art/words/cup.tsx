// cup: a teacup on a saucer.
import { Art, Cut } from "../cut";
import { cutBlob, cutStrip, smoothClosed } from "../paper";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtCup({ size }: { size: number }) {
  return (
    <Art size={size} label="cup">
      <Cut d={cutBlob(58, 92, 42, 8, "cup-saucer", { n: 12 })} fill={paper.white} />
      <Cut d={cutBlob(58, 91, 20, 3.6, "cup-saucer-in", { n: 9 })} fill={toneTint.pond} />
      <Cut d={cutStrip([[84, 54], [98, 54], [100, 66], [88, 76], [80, 76]], 6, "cup-handle")} fill={tone.pond} />
      <Cut d={smoothClosed([[22, 46], [94, 46], [90, 68], [76, 86], [40, 86], [26, 68]], 0.8)} fill={tone.pond} />
      <Cut d={cutBlob(58, 46, 36, 6, "cup-rim", { n: 12 })} fill={toneDeep.pond} />
      <Cut d={cutBlob(58, 47, 32, 4, "cup-tea", { n: 10 })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(56, 66, 7, 7, "cup-dot", { n: 8 })} fill={paper.white} />
    </Art>
  );
}
