// cap: a blue baseball cap.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip, smoothClosed } from "../paper";
import { tone, toneDeep } from "../../theme/tokens";

export default function ArtCap({ size }: { size: number }) {
  return (
    <Art size={size} label="cap">
      <Cut d={cutPoly([[58, 76], [104, 78], [112, 88], [96, 92], [56, 88]], "cap-brim", { jitter: 0.8, round: 5, smooth: true })} fill={toneDeep.pond} />
      <Cut d={smoothClosed([[14, 82], [16, 56], [34, 36], [60, 32], [80, 42], [88, 62], [90, 82], [52, 86]], 0.9)} fill={tone.pond} />
      <Cut d={cutStrip([[54, 34], [56, 58], [52, 84]], 2.2, "cap-seam")} fill={toneDeep.pond} />
      <Cut d={cutBlob(55, 33, 4.4, 3, "cap-button", { n: 6 })} fill={tone.tomato} />
      <Cut d={cutBlob(34, 64, 9, 9, "cap-badge", { n: 8 })} fill={tone.marigold} />
    </Art>
  );
}
