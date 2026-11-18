// ax: a wooden ax with a grey head.
import { Art, Cut } from "../cut";
import { cutPoly, cutStrip } from "../paper";
import { tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtAx({ size }: { size: number }) {
  return (
    <Art size={size} label="ax">
      <Cut d={cutStrip([[38, 106], [58, 66], [78, 24]], 9, "ax-handle")} fill={toneDeep.sand} />
      <Cut d={cutPoly([[64, 22], [80, 26], [98, 18], [104, 44], [92, 52], [76, 42], [62, 40]], "ax-head", { jitter: 0.8, round: 3 })} fill={tone.night} />
      <Cut d={cutPoly([[96, 20], [104, 44], [98, 48], [92, 24]], "ax-edge", { jitter: 0.5, round: 2 })} fill={toneTint.night} />
      <Cut d={cutStrip([[42, 96], [46, 88]], 10, "ax-grip")} fill={tone.tomato} />
    </Art>
  );
}
