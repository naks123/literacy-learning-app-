// hen: a plump white hen with a red comb, standing on kraft straw.
import { Art, Cut, Dot } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { paper, tone, toneDeep, toneTint } from "../../theme/tokens";

/** The hen's shapes on a 120 grid, facing left; shared with "hens". */
export function HenShape({ k = "" }: { k?: string }) {
  return (
    <>
      <Cut d={cutStrip([[50, 92], [48, 108]], 3.4, `hen-leg1${k}`)} fill={tone.marigold} />
      <Cut d={cutStrip([[64, 92], [66, 108]], 3.4, `hen-leg2${k}`)} fill={tone.marigold} />
      <Cut d={cutPoly([[40, 108], [56, 108], [50, 104]], `hen-ft1${k}`, { jitter: 0.3, round: 1 })} fill={tone.marigold} />
      <Cut d={cutPoly([[60, 108], [74, 108], [66, 104]], `hen-ft2${k}`, { jitter: 0.3, round: 1 })} fill={tone.marigold} />
      <Cut d={cutPoly([[78, 64], [98, 34], [106, 50], [100, 68], [90, 84]], `hen-tail${k}`, { jitter: 0.8, round: 5, smooth: true })} fill={toneTint.night} />
      <Cut d={cutBlob(60, 74, 32, 24, `hen-body${k}`, { n: 13 })} fill={paper.white} />
      <Cut d={cutPoly([[52, 66], [80, 64], [74, 84], [56, 82]], `hen-wing${k}`, { jitter: 0.6, round: 6, smooth: true })} fill={paper.line} />
      <Cut d={cutBlob(36, 46, 15, 16, `hen-head${k}`, { n: 10 })} fill={paper.white} />
      <Cut d={cutPoly([[26, 34], [28, 24], [33, 30], [36, 20], [41, 30], [46, 24], [46, 36]], `hen-comb${k}`, { jitter: 0.5, round: 2, smooth: true })} fill={tone.tomato} />
      <Cut d={cutPoly([[22, 44], [10, 49], [22, 53]], `hen-beak${k}`, { jitter: 0.3, round: 1.5 })} fill={tone.marigold} />
      <Cut d={cutBlob(24, 59, 4, 6, `hen-wattle${k}`, { n: 7 })} fill={tone.tomato} />
      <Dot x={31} y={43} r={2.8} />
      <Cut d={cutBlob(38, 52, 4, 2.6, `hen-ck${k}`, { n: 6 })} fill={toneTint.rose} />
      <Cut d={cutBlob(60, 110, 34, 4.4, `hen-straw${k}`, { n: 10, wob: 0.12 })} fill={toneDeep.sand} />
    </>
  );
}

export default function ArtHen({ size }: { size: number }) {
  return <Art size={size} label="hen"><HenShape /></Art>;
}
