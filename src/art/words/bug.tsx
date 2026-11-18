// bug: a red ladybug with black spots.
import { Art, Cut, Dot } from "../cut";
import { cutBlob, cutStrip } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";

export default function ArtBug({ size }: { size: number }) {
  return (
    <Art size={size} label="bug">
      {[[44, 70, 30, 82], [60, 74, 60, 92], [76, 70, 90, 82], [44, 58, 28, 50], [76, 58, 92, 50]].map(([a, b, c, d], i) => (
        <Cut key={i} d={cutStrip([[a, b], [c, d]], 3, `bug-leg${i}`)} fill={ink.base} />
      ))}
      <Cut d={cutStrip([[52, 34], [46, 22], [40, 18]], 2.4, "bug-f1")} fill={ink.base} />
      <Cut d={cutStrip([[68, 34], [74, 22], [80, 18]], 2.4, "bug-f2")} fill={ink.base} />
      <Cut d={cutBlob(60, 40, 14, 11, "bug-head", { n: 9 })} fill={ink.base} />
      <Cut d={cutBlob(60, 68, 30, 30, "bug-body", { n: 12 })} fill={tone.tomato} />
      <Cut d={cutStrip([[60, 40], [60, 97]], 2.6, "bug-line")} fill={ink.base} />
      {[[46, 56, 5.6], [74, 58, 5.6], [44, 78, 5], [76, 80, 5], [56, 90, 3.6], [66, 66, 3.6]].map(([x, y, r], i) => (
        <Cut key={`s${i}`} d={cutBlob(x, y, r, r, `bug-sp${i}`, { n: 7 })} fill={ink.base} />
      ))}
      <Dot x={54} y={38} r={2.4} color={paper.white} /><Dot x={66} y={38} r={2.4} color={paper.white} />
    </Art>
  );
}
