// gum: a gumball machine full of colored gumballs.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { paper, tone, toneDeep } from "../../theme/tokens";

export default function ArtGum({ size }: { size: number }) {
  return (
    <Art size={size} label="gum">
      <Cut d={cutPoly([[38, 76], [82, 76], [90, 108], [30, 108]], "gum-base", { jitter: 0.8, round: 4 })} fill={tone.tomato} />
      <Cut d={cutPoly([[54, 86], [66, 86], [66, 98], [54, 98]], "gum-slot", { jitter: 0.4, round: 2 })} fill={toneDeep.tomato} />
      <Cut d={cutBlob(60, 46, 34, 33, "gum-globe", { n: 13, wob: 0.02 })} fill={paper.white} />
      {[[46, 40, "tomato"], [60, 34, "marigold"], [74, 42, "leaf"], [50, 56, "pond"], [66, 56, "rose"], [58, 46, "plum"], [40, 54, "marigold"], [78, 56, "tomato"], [62, 66, "leaf"], [48, 68, "rose"], [74, 68, "pond"]].map(([x, y, c], i) => (
        <Cut key={i} d={cutBlob(x as number, y as number, 7, 7, `gum-b${i}`, { n: 8 })} fill={tone[c as "tomato"]} />
      ))}
      <Cut d={cutBlob(60, 13, 7, 4.4, "gum-cap", { n: 7 })} fill={tone.tomato} />
      <Cut d={cutBlob(44, 34, 3, 6, "gum-shine", { n: 6, rot: 0.5 })} fill={paper.white} />
    </Art>
  );
}
