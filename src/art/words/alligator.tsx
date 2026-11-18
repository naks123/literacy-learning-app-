// alligator: a green reptile with a long snout, four legs and a ridged tail.
import { Art, Cut, Dot } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { paper, tone } from "../../theme/tokens";

export default function ArtAlligator({ size }: { size: number }) {
  return <Art size={size} label="alligator">
    <Cut d={cutPoly([[46, 62], [14, 53], [5, 40], [15, 73], [47, 85]], "alligator-tail", { jitter: 1, round: 3 })} fill={tone.leaf} />
    <Cut d={cutBlob(62, 70, 36, 17, "alligator-body")} fill={tone.leaf} />
    {[40, 70].map((x) => <Cut key={x} d={cutStrip([[x, 78], [x - 4, 95], [x + 8, 95]], 8, `alligator-leg-${x}`)} fill={tone.leaf} />)}
    <Cut d={cutPoly([[78, 55], [116, 59], [121, 71], [77, 75]], "alligator-snout", { jitter: 0.5, round: 4 })} fill={tone.leaf} />
    {[35, 48, 61, 74].map((x) => <Cut key={x} d={cutPoly([[x, 57], [x + 5, 47], [x + 10, 58]], `alligator-ridge-${x}`)} fill={tone.teal} />)}
    <Cut d={cutBlob(85, 54, 8, 8, "alligator-eye")} fill={tone.leaf} />
    <Dot x={87} y={53} r={3} />
    <Cut d={cutStrip([[89, 69], [116, 69]], 2, "alligator-smile")} fill={tone.teal} />
    {[97, 109].map((x) => <Cut key={x} d={cutPoly([[x, 69], [x + 3, 74], [x + 6, 69]], `alligator-tooth-${x}`)} fill={paper.white} />)}
  </Art>;
}
