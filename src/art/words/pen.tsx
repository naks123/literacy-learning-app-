// pen: a blue pen with a cap and a clip.
import { Art, Cut } from "../cut";
import { cutPoly, cutStrip } from "../paper";
import { ink, tone, toneTint } from "../../theme/tokens";

export default function ArtPen({ size }: { size: number }) {
  return (
    <Art size={size} label="pen">
      <Cut d={cutStrip([[30, 98], [92, 26]], 14, "pen-barrel")} fill={tone.pond} />
      <Cut d={cutPoly([[24, 92], [36, 104], [16, 112]], "pen-nib", { jitter: 0.4, round: 1.5 })} fill={tone.sand} />
      <Cut d={cutPoly([[16, 112], [20, 106], [22, 110]], "pen-tip", { jitter: 0.2, round: 0.6 })} fill={ink.base} />
      <Cut d={cutStrip([[76, 46], [96, 22]], 15, "pen-cap")} fill={tone.tomato} />
      <Cut d={cutStrip([[84, 30], [74, 52]], 3.6, "pen-clip")} fill={toneTint.night} />
    </Art>
  );
}
