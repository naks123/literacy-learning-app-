// pin: a red push pin.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtPin({ size }: { size: number }) {
  return (
    <Art size={size} label="pin">
      <Cut d={cutStrip([[60, 70], [60, 112]], 4, "pin-needle", { taper: 0.3 })} fill={toneTint.night} />
      <Cut d={cutPoly([[36, 62], [84, 62], [80, 72], [40, 72]], "pin-plate", { jitter: 0.5, round: 3 })} fill={toneDeep.tomato} />
      <Cut d={cutPoly([[48, 64], [72, 64], [68, 34], [52, 34]], "pin-neck", { jitter: 0.5, round: 3 })} fill={tone.tomato} />
      <Cut d={cutBlob(60, 26, 20, 12, "pin-top", { n: 11 })} fill={tone.tomato} />
      <Cut d={cutBlob(52, 23, 5, 3, "pin-shine", { n: 6, rot: -0.3 })} fill={toneTint.tomato} />
    </Art>
  );
}
