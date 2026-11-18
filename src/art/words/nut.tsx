// nut: an acorn nut with a bumpy cap.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip, smoothClosed } from "../paper";
import { ink, tone, toneDeep } from "../../theme/tokens";

export default function ArtNut({ size }: { size: number }) {
  return (
    <Art size={size} label="nut">
      <Cut d={cutStrip([[60, 26], [62, 14], [68, 10]], 4.4, "nut-stem")} fill={ink.soft} />
      <Cut d={smoothClosed([[30, 52], [60, 46], [90, 52], [86, 82], [72, 104], [60, 110], [48, 104], [34, 82]], 0.9)} fill={toneDeep.marigold} />
      <Cut d={cutBlob(48, 70, 4, 10, "nut-shine", { n: 6, rot: 0.2 })} fill={tone.marigold} />
      <Cut d={cutPoly([[22, 52], [28, 32], [60, 22], [92, 32], [98, 52], [60, 58]], "nut-cap", { jitter: 0.8, round: 8, smooth: true })} fill={ink.soft} />
      {[[38, 38], [52, 32], [68, 32], [82, 38], [46, 46], [60, 42], [74, 46]].map(([x, y], i) => <Cut key={i} d={cutBlob(x, y, 3.4, 2.6, `nut-b${i}`, { n: 6 })} fill={toneDeep.sand} />)}
    </Art>
  );
}
