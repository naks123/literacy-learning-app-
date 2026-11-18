// Robin: a round brown bird with a tomato breast and a marigold beak.
import { Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone, toneDeep } from "../../theme/tokens";
import { Eyes } from "./parts";

export default function Robin() {
  return (
    <>
      <Cut d={cutPoly([[22, 96], [40, 80], [44, 112], [18, 116]], "ro-wing-l", { jitter: 1, round: 4, smooth: true })} fill={ink.soft} />
      <Cut d={cutPoly([[98, 96], [80, 80], [76, 112], [102, 116]], "ro-wing-r", { jitter: 1, round: 4, smooth: true })} fill={ink.soft} />
      <Cut d={cutBlob(60, 74, 36, 40, "ro-body", { n: 13 })} fill={ink.soft} />
      <Cut d={cutBlob(60, 88, 25, 26, "ro-breast", { n: 11 })} fill={tone.tomato} />
      <Cut d={cutBlob(60, 92, 13, 14, "ro-belly", { n: 9 })} fill={paper.white} opacity={1} />
      <Cut d={cutPoly([[55, 38], [60, 28], [65, 38]], "ro-tuft", { jitter: 0.6, round: 1.5 })} fill={ink.soft} />
      <Eyes y={56} dx={11} r={3.8} />
      <Cut d={cutPoly([[52, 63], [68, 63], [60, 74]], "ro-beak", { jitter: 0.6, round: 2 })} fill={tone.marigold} />
      <Cut d={cutPoly([[53, 64], [67, 64], [60, 67]], "ro-beak2", { jitter: 0.3, round: 1 })} fill={toneDeep.marigold} />
    </>
  );
}
