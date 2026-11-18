// Duckling: a round marigold head with a tuft and a tomato bill.
import { Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { tone, toneDeep, toneTint } from "../../theme/tokens";
import { Cheeks, Eyes } from "./parts";

export default function Duckling() {
  return (
    <>
      <Cut d={cutBlob(60, 114, 38, 28, "du-body")} fill={tone.marigold} />
      <Cut d={cutPoly([[24, 108], [40, 96], [44, 118]], "du-wing-l", { jitter: 1, round: 4, smooth: true })} fill={toneDeep.marigold} />
      <Cut d={cutPoly([[96, 108], [80, 96], [76, 118]], "du-wing-r", { jitter: 1, round: 4, smooth: true })} fill={toneDeep.marigold} />
      <Cut d={cutBlob(60, 60, 28, 27, "du-head", { n: 12 })} fill={tone.marigold} />
      <Cut d={cutPoly([[54, 36], [52, 24], [60, 31], [66, 22], [66, 36]], "du-tuft", { jitter: 0.6, round: 2, smooth: true })} fill={tone.marigold} />
      <Eyes y={55} dx={12} />
      <Cut d={cutBlob(60, 70, 13, 6, "du-bill", { n: 9 })} fill={tone.tomato} />
      <Cut d={cutBlob(60, 68, 10, 2.4, "du-bill2", { n: 8 })} fill={toneTint.tomato} />
      <Cheeks y={64} dx={20} fill={toneTint.tomato} />
    </>
  );
}
