// pot: a cooking pot with a lid and two handles.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip, smoothClosed } from "../paper";
import { ink, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function ArtPot({ size }: { size: number }) {
  return (
    <Art size={size} label="pot">
      <Cut d={cutStrip([[10, 58], [24, 58]], 7, "pot-h1")} fill={ink.base} />
      <Cut d={cutStrip([[96, 58], [110, 58]], 7, "pot-h2")} fill={ink.base} />
      <Cut d={cutPoly([[20, 50], [100, 50], [96, 102], [24, 102]], "pot-body", { jitter: 0.8, round: 6 })} fill={tone.pond} />
      <Cut d={cutPoly([[20, 66], [100, 66], [99, 72], [21, 72]], "pot-band", { jitter: 0.5, round: 1.5 })} fill={toneDeep.pond} />
      <Cut d={smoothClosed([[16, 50], [30, 36], [60, 30], [90, 36], [104, 50]], 0.8)} fill={toneTint.pond} />
      <Cut d={cutBlob(60, 26, 8, 5, "pot-knob", { n: 8 })} fill={tone.tomato} />
    </Art>
  );
}
