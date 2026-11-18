// bat: a little bat with its wings spread.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { paper, tone, toneTint } from "../../theme/tokens";

export default function ArtBat({ size }: { size: number }) {
  return (
    <Art size={size} label="bat">
      <Cut d={cutPoly([[58, 52], [36, 38], [12, 42], [6, 62], [18, 58], [24, 72], [36, 64], [44, 76], [56, 68]], "bat-wl", { jitter: 0.8, round: 2.5 })} fill={tone.night} />
      <Cut d={cutPoly([[62, 52], [84, 38], [108, 42], [114, 62], [102, 58], [96, 72], [84, 64], [76, 76], [64, 68]], "bat-wr", { jitter: 0.8, round: 2.5 })} fill={tone.night} />
      <Cut d={cutPoly([[48, 46], [48, 30], [56, 40]], "bat-el", { jitter: 0.4, round: 1.5 })} fill={tone.night} />
      <Cut d={cutPoly([[72, 46], [72, 30], [64, 40]], "bat-er", { jitter: 0.4, round: 1.5 })} fill={tone.night} />
      <Cut d={cutBlob(60, 62, 15, 19, "bat-body", { n: 10 })} fill={tone.night} />
      <Cut d={cutBlob(60, 70, 8, 9, "bat-belly", { n: 8 })} fill={toneTint.night} />
      <Dot x={54} y={54} r={3.4} color={paper.white} /><Dot x={66} y={54} r={3.4} color={paper.white} />
      <Dot x={54.6} y={54.6} r={1.7} /><Dot x={66.6} y={54.6} r={1.7} />
      <Ink stroke d="M56 61 Q60 64 64 61" w={1.8} color={paper.white} />
    </Art>
  );
}
