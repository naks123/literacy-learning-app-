// tub: a bathtub full of bubbles.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { paper, tone, toneTint } from "../../theme/tokens";

export default function ArtTub({ size }: { size: number }) {
  return (
    <Art size={size} label="tub">
      <Cut d={cutStrip([[22, 54], [22, 30], [32, 22], [40, 26]], 5, "tub-tap")} fill={tone.night} />
      {[[30, 52, 9], [44, 46, 11], [60, 48, 10], [76, 44, 11], [90, 52, 9], [52, 38, 6], [70, 36, 5]].map(([x, y, r], i) => (
        <Cut key={i} d={cutBlob(x, y, r, r, `tub-b${i}`, { n: 9 })} fill={i % 3 ? paper.white : toneTint.pond} />
      ))}
      <Cut d={cutPoly([[10, 56], [110, 56], [104, 86], [88, 96], [32, 96], [16, 86]], "tub-tub", { jitter: 0.8, round: 6 })} fill={toneTint.pond} />
      <Cut d={cutPoly([[8, 54], [112, 54], [112, 62], [8, 62]], "tub-rim", { jitter: 0.5, round: 3 })} fill={tone.pond} />
      <Cut d={cutBlob(32, 100, 6, 6, "tub-f1", { n: 7 })} fill={tone.marigold} />
      <Cut d={cutBlob(88, 100, 6, 6, "tub-f2", { n: 7 })} fill={tone.marigold} />
    </Art>
  );
}
