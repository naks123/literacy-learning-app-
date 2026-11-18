// cab: a yellow taxi car with a roof sign and a checked stripe.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone, toneTint } from "../../theme/tokens";

export default function ArtCab({ size }: { size: number }) {
  return (
    <Art size={size} label="cab">
      <Cut d={cutPoly([[48, 26], [72, 26], [72, 36], [48, 36]], "cab-sign", { jitter: 0.5, round: 2 })} fill={paper.white} />
      <Cut d={cutPoly([[34, 38], [82, 38], [96, 60], [20, 60]], "cab-top", { jitter: 0.8, round: 6 })} fill={tone.marigold} />
      <Cut d={cutPoly([[38, 43], [56, 43], [56, 58], [28, 58]], "cab-w1", { jitter: 0.5, round: 2 })} fill={toneTint.pond} />
      <Cut d={cutPoly([[62, 43], [79, 43], [88, 58], [62, 58]], "cab-w2", { jitter: 0.5, round: 2 })} fill={toneTint.pond} />
      <Cut d={cutPoly([[8, 60], [112, 60], [114, 88], [6, 88]], "cab-body", { jitter: 0.8, round: 7 })} fill={tone.marigold} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Cut key={i} d={cutPoly([[14 + i * 9.4, 68 + (i % 2) * 5], [23.4 + i * 9.4, 68 + (i % 2) * 5], [23.4 + i * 9.4, 73 + (i % 2) * 5], [14 + i * 9.4, 73 + (i % 2) * 5]], `cab-ch${i}`, { jitter: 0.2, round: 0.5 })} fill={ink.base} />)}
      <Cut d={cutBlob(108, 66, 3.4, 3, "cab-light", { n: 6 })} fill={paper.white} />
      <Cut d={cutBlob(30, 88, 11, 11, "cab-wh1", { n: 10 })} fill={ink.base} />
      <Cut d={cutBlob(90, 88, 11, 11, "cab-wh2", { n: 10 })} fill={ink.base} />
      <Cut d={cutBlob(30, 88, 4.4, 4.4, "cab-hub1", { n: 7 })} fill={tone.sand} />
      <Cut d={cutBlob(90, 88, 4.4, 4.4, "cab-hub2", { n: 7 })} fill={tone.sand} />
    </Art>
  );
}
