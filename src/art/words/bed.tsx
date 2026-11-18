// bed: a bed with a pillow and a striped blanket.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { paper, tone, toneDeep } from "../../theme/tokens";

export default function ArtBed({ size }: { size: number }) {
  return (
    <Art size={size} label="bed">
      <Cut d={cutPoly([[14, 34], [30, 34], [30, 102], [14, 102]], "bed-head", { jitter: 0.8, round: 4 })} fill={tone.pond} />
      <Cut d={cutPoly([[96, 58], [108, 58], [108, 102], [96, 102]], "bed-foot", { jitter: 0.8, round: 3 })} fill={tone.pond} />
      <Cut d={cutPoly([[28, 62], [100, 62], [100, 84], [28, 84]], "bed-mat", { jitter: 0.8, round: 3 })} fill={paper.white} />
      <Cut d={cutBlob(42, 58, 12, 7, "bed-pillow", { n: 9 })} fill={paper.white} />
      <Cut d={cutPoly([[54, 54], [100, 58], [100, 86], [50, 86]], "bed-blanket", { jitter: 0.8, round: 4 })} fill={tone.tomato} />
      <Cut d={cutPoly([[64, 55], [72, 56], [70, 86], [62, 86]], "bed-stripe1", { jitter: 0.4, round: 1 })} fill={tone.marigold} />
      <Cut d={cutPoly([[82, 57], [90, 57], [90, 86], [82, 86]], "bed-stripe2", { jitter: 0.4, round: 1 })} fill={tone.marigold} />
      <Cut d={cutPoly([[26, 84], [100, 84], [100, 92], [26, 92]], "bed-rail", { jitter: 0.5, round: 1.5 })} fill={toneDeep.pond} />
    </Art>
  );
}
