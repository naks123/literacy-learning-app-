// The Word Caterpillar: leaf-green paper segments and a scholar's cap.
import { Fragment } from "react";
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Caterpillar() {
  const segs: [number, number, number][] = [[18, 96, 12], [34, 90, 13], [51, 94, 14]];
  return (
    <>
      {segs.map(([x, y, r], i) => (
        <Fragment key={i}>
          <Cut d={cutBlob(x, y + r - 1, 3, 4, `ca-leg${i}`, { n: 6 })} fill={toneDeep.leaf} />
          <Cut d={cutBlob(x, y, r, r, `ca-seg${i}`, { n: 10 })} fill={i % 2 ? toneTint.leaf : tone.leaf} />
          <Cut d={cutBlob(x - r * 0.3, y - r * 0.2, r * 0.25, r * 0.25, `ca-spot${i}`, { n: 6 })} fill={tone.marigold} />
        </Fragment>
      ))}
      <Cut d={cutBlob(68, 96, 3, 4, "ca-leg3", { n: 6 })} fill={toneDeep.leaf} />
      <Cut d={cutBlob(68, 84, 15, 15, "ca-neck", { n: 10 })} fill={toneTint.leaf} />
      <Cut d={cutStrip([[72, 40], [70, 28], [62, 20]], 2.6, "ca-ant-l")} fill={toneDeep.leaf} />
      <Cut d={cutStrip([[88, 40], [92, 28], [100, 22]], 2.6, "ca-ant-r")} fill={toneDeep.leaf} />
      <Cut d={cutBlob(62, 20, 3.6, 3.6, "ca-bob-l", { n: 6 })} fill={tone.tomato} />
      <Cut d={cutBlob(100, 22, 3.6, 3.6, "ca-bob-r", { n: 6 })} fill={tone.tomato} />
      <Cut d={cutBlob(82, 60, 22, 21, "ca-head", { n: 12 })} fill={tone.leaf} />
      {/* mortarboard */}
      <Cut d={cutPoly([[70, 46], [94, 46], [92, 38], [72, 38]], "ca-cap", { jitter: 0.5, round: 2 })} fill={tone.night} />
      <Cut d={cutPoly([[60, 37], [82, 28], [104, 37], [82, 45]], "ca-board", { jitter: 0.6, round: 1.5 })} fill={tone.night} />
      <Cut d={cutStrip([[82, 36], [98, 40], [100, 50]], 2, "ca-tassel")} fill={tone.marigold} />
      <Cut d={cutBlob(100, 52, 2.4, 3.6, "ca-tassel-end", { n: 6 })} fill={tone.marigold} />
      <Dot x={75} y={60} r={3.4} /><Dot x={91} y={60} r={3.4} />
      <Dot x={76} y={59} r={1.1} color={paper.white} /><Dot x={92} y={59} r={1.1} color={paper.white} />
      <Ink stroke d="M77 69 Q83 74 89 69" w={2.2} color={ink.base} />
      <Cut d={cutBlob(70, 67, 3.6, 2.6, "ca-ck-l", { n: 6 })} fill={toneTint.rose} />
      <Cut d={cutBlob(95, 67, 3.6, 2.6, "ca-ck-r", { n: 6 })} fill={toneTint.rose} />
    </>
  );
}
