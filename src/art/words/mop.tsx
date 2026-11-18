// mop: a mop with a long handle and white strands.
import { Art, Cut } from "../cut";
import { cutPoly, cutStrip } from "../paper";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtMop({ size }: { size: number }) {
  return (
    <Art size={size} label="mop">
      <Cut d={cutStrip([[60, 8], [60, 72]], 6, "mop-handle")} fill={toneDeep.sand} />
      <Cut d={cutPoly([[48, 70], [72, 70], [74, 80], [46, 80]], "mop-band", { jitter: 0.5, round: 2 })} fill={tone.tomato} />
      {[-22, -14, -6, 2, 10, 18, 26].map((dx, i) => (
        <Cut key={i} d={cutStrip([[56 + dx * 0.3, 78], [58 + dx * 0.7, 94], [60 + dx, 110]], 7, `mop-s${i}`, { taper: 0.8 })} fill={i % 2 ? paper.white : toneTint.pond} />
      ))}
    </Art>
  );
}
