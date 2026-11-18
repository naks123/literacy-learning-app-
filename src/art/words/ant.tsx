// ant: a dark ant with six legs and two feelers.
import { Art, Cut, Dot } from "../cut";
import { cutBlob, cutStrip } from "../paper";
import { ink, paper } from "../../theme/tokens";

export default function ArtAnt({ size }: { size: number }) {
  return (
    <Art size={size} label="ant">
      {[[52, 66, 38, 86], [58, 68, 56, 90], [64, 66, 76, 88], [52, 62, 34, 46], [58, 61, 60, 42], [64, 62, 84, 46]].map(([a, b, c, d], i) => (
        <Cut key={i} d={cutStrip([[a, b], [(a + c) / 2 + (i % 3 - 1) * 4, (b + d) / 2 - 4], [c, d]], 3, `ant-leg${i}`)} fill={ink.base} />
      ))}
      <Cut d={cutStrip([[30, 50], [24, 36], [16, 32]], 2.4, "ant-f1")} fill={ink.base} />
      <Cut d={cutStrip([[36, 48], [36, 34], [30, 26]], 2.4, "ant-f2")} fill={ink.base} />
      <Cut d={cutBlob(86, 66, 20, 15, "ant-abd", { n: 11, rot: 0.15 })} fill={ink.base} />
      <Cut d={cutBlob(60, 64, 10, 8, "ant-thx", { n: 9 })} fill={ink.base} />
      <Cut d={cutBlob(36, 56, 13, 12, "ant-head", { n: 10 })} fill={ink.base} />
      <Dot x={32} y={54} r={3} color={paper.white} /><Dot x={31.4} y={54.6} r={1.5} />
      <Cut d={cutBlob(82, 61, 6, 3, "ant-glint", { n: 6, rot: 0.3 })} fill={ink.soft} />
    </Art>
  );
}
