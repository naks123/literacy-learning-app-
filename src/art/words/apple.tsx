// apple: a red apple with a stem and a leaf.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip, smoothClosed } from "../paper";
import { ink, tone, toneTint } from "../../theme/tokens";

export default function ArtApple({ size }: { size: number }) {
  return (
    <Art size={size} label="apple">
      <Cut d={cutStrip([[59, 42], [60, 30], [64, 22]], 4.4, "ap-stem")} fill={ink.soft} />
      <Cut d={cutPoly([[62, 32], [76, 20], [92, 22], [80, 34]], "ap-leaf", { jitter: 0.8, round: 4, smooth: true })} fill={tone.leaf} />
      <Cut d={smoothClosed([[60, 44], [74, 36], [92, 44], [98, 66], [88, 94], [72, 104], [60, 100], [48, 104], [32, 94], [22, 66], [28, 44], [46, 36]], 0.9)} fill={tone.tomato} />
      <Cut d={cutBlob(40, 60, 6, 10, "ap-shine", { n: 7, rot: 0.4 })} fill={toneTint.tomato} />
    </Art>
  );
}
