// bus: a yellow school bus.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone, toneTint } from "../../theme/tokens";

export default function ArtBus({ size }: { size: number }) {
  return (
    <Art size={size} label="bus">
      <Cut d={cutPoly([[10, 34], [100, 34], [110, 52], [110, 88], [10, 88]], "bus-body", { jitter: 0.8, round: 6 })} fill={tone.marigold} />
      {[16, 36, 56, 76].map((x, i) => <Cut key={i} d={cutPoly([[x, 42], [x + 16, 42], [x + 16, 58], [x, 58]], `bus-w${i}`, { jitter: 0.5, round: 2 })} fill={toneTint.pond} />)}
      <Cut d={cutPoly([[96, 42], [104, 52], [104, 58], [96, 58]], "bus-wind", { jitter: 0.4, round: 2 })} fill={toneTint.pond} />
      <Cut d={cutPoly([[10, 66], [110, 66], [110, 71], [10, 71]], "bus-stripe", { jitter: 0.4, round: 1 })} fill={ink.base} />
      <Cut d={cutBlob(106, 78, 3.4, 3.4, "bus-light", { n: 6 })} fill={paper.white} />
      <Cut d={cutBlob(30, 90, 11, 11, "bus-wh1", { n: 10 })} fill={ink.base} />
      <Cut d={cutBlob(88, 90, 11, 11, "bus-wh2", { n: 10 })} fill={ink.base} />
      <Cut d={cutBlob(30, 90, 4.4, 4.4, "bus-hub1", { n: 7 })} fill={tone.sand} />
      <Cut d={cutBlob(88, 90, 4.4, 4.4, "bus-hub2", { n: 7 })} fill={tone.sand} />
    </Art>
  );
}
