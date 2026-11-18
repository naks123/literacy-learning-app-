// Fox: tomato head with white cheeks, tall ears with dark tips.
import { Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";
import { Eyes } from "./parts";

export default function Fox() {
  return (
    <>
      <Cut d={cutBlob(60, 114, 38, 26, "fo-body")} fill={tone.tomato} />
      <Cut d={cutPoly([[48, 92], [72, 92], [60, 120]], "fo-bib", { jitter: 1, round: 5 })} fill={paper.white} />
      <Cut d={cutPoly([[30, 52], [32, 18], [52, 38]], "fo-ear-l", { jitter: 0.8, round: 3 })} fill={tone.tomato} />
      <Cut d={cutPoly([[90, 52], [88, 18], [68, 38]], "fo-ear-r", { jitter: 0.8, round: 3 })} fill={tone.tomato} />
      <Cut d={cutPoly([[31, 30], [32, 18], [40, 26]], "fo-tip-l", { jitter: 0.4, round: 1.5 })} fill={ink.base} />
      <Cut d={cutPoly([[89, 30], [88, 18], [80, 26]], "fo-tip-r", { jitter: 0.4, round: 1.5 })} fill={ink.base} />
      <Cut d={cutPoly([[28, 50], [60, 36], [92, 50], [84, 72], [60, 86], [36, 72]], "fo-head", { jitter: 1, round: 9, smooth: true })} fill={tone.tomato} />
      <Cut d={cutPoly([[32, 60], [52, 64], [60, 86], [40, 76]], "fo-cheek-l", { jitter: 0.8, round: 5, smooth: true })} fill={paper.white} />
      <Cut d={cutPoly([[88, 60], [68, 64], [60, 86], [80, 76]], "fo-cheek-r", { jitter: 0.8, round: 5, smooth: true })} fill={paper.white} />
      <Eyes y={58} dx={12} />
      <Cut d={cutBlob(60, 80, 4.6, 3.6, "fo-nose", { n: 7 })} fill={ink.base} />
    </>
  );
}
