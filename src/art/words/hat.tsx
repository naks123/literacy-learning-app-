// hat: a round straw sun hat with a wide brim and a red band (not a cap: no peak).
import { Art, Cut, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtHat({ size }: { size: number }) {
  return (
    <Art size={size} label="hat">
      <Cut d={cutBlob(60, 80, 52, 15, "hat-brim", { n: 16, wob: 0.03 })} fill={tone.marigold} />
      <Cut d={cutPoly([[30, 80], [32, 50], [44, 36], [76, 36], [88, 50], [90, 80]], "hat-crown", { jitter: 0.8, round: 10, smooth: true })} fill={tone.marigold} />
      <Cut d={cutStrip([[31, 70], [60, 73], [89, 70]], 9, "hat-band")} fill={tone.tomato} />
      <Cut d={cutBlob(82, 66, 7, 7, "hat-flower", { n: 7 })} fill={toneTint.rose} />
      <Cut d={cutBlob(82, 66, 2.6, 2.6, "hat-flower-c", { n: 5 })} fill={toneDeep.marigold} />
      <Ink stroke d="M40 48 Q60 42 80 48 M18 84 Q60 94 102 84" w={1.3} color={toneDeep.marigold} />
    </Art>
  );
}
