// mug: a tall red mug with steam.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { paper, tone, toneDeep } from "../../theme/tokens";

export default function ArtMug({ size }: { size: number }) {
  return (
    <Art size={size} label="mug">
      <Cut d={cutStrip([[46, 30], [42, 20], [48, 10]], 3.6, "mug-st1")} fill={paper.line} />
      <Cut d={cutStrip([[62, 30], [58, 20], [64, 10]], 3.6, "mug-st2")} fill={paper.line} />
      <Cut d={cutStrip([[82, 48], [98, 50], [98, 74], [82, 80]], 8, "mug-handle")} fill={tone.tomato} />
      <Cut d={cutPoly([[28, 36], [84, 36], [82, 104], [30, 104]], "mug-body", { jitter: 0.8, round: 6 })} fill={tone.tomato} />
      <Cut d={cutBlob(56, 37, 28, 4.4, "mug-rim", { n: 10 })} fill={toneDeep.tomato} />
      <Cut d={cutPoly([[38, 56], [52, 56], [56, 70], [44, 82], [32, 70]], "mug-heart", { jitter: 0.4, round: 4, smooth: true })} fill={paper.white} />
    </Art>
  );
}
