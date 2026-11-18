// can: a tin can with a red label.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { paper, tone, toneTint } from "../../theme/tokens";

export default function ArtCan({ size }: { size: number }) {
  return (
    <Art size={size} label="can">
      <Cut d={cutPoly([[32, 30], [88, 30], [88, 100], [32, 100]], "can-body", { jitter: 0.6, round: 3 })} fill={toneTint.night} />
      <Cut d={cutBlob(60, 100, 28, 6, "can-bottom", { n: 10 })} fill={toneTint.night} />
      <Cut d={cutPoly([[32, 44], [88, 44], [88, 88], [32, 88]], "can-label", { jitter: 0.5, round: 1.5 })} fill={tone.tomato} />
      <Cut d={cutBlob(60, 66, 12, 12, "can-badge", { n: 9 })} fill={paper.white} />
      <Cut d={cutBlob(60, 66, 6, 6, "can-badge2", { n: 8 })} fill={tone.leaf} />
      <Cut d={cutBlob(60, 30, 28, 7, "can-top", { n: 12 })} fill={tone.sand} />
      <Cut d={cutBlob(60, 30, 22, 4.4, "can-lid", { n: 10 })} fill={toneTint.night} />
    </Art>
  );
}
