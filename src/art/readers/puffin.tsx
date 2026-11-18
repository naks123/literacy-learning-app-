// Puffin: black head, a white face, and a big striped tomato and marigold beak.
import { Cut } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";
import { Eyes } from "./parts";

export default function Puffin() {
  return (
    <>
      <Cut d={cutBlob(60, 114, 40, 28, "pu-body")} fill={ink.base} />
      <Cut d={cutBlob(60, 114, 22, 22, "pu-chest")} fill={paper.white} />
      <Cut d={cutBlob(60, 58, 30, 30, "pu-head", { n: 12 })} fill={ink.base} />
      <Cut d={cutBlob(60, 62, 23, 20, "pu-face", { n: 11 })} fill={paper.white} />
      <Eyes y={55} dx={12} r={3.4} />
      <Cut d={cutPoly([[50, 64], [70, 64], [66, 84], [60, 88], [54, 84]], "pu-beak", { jitter: 0.7, round: 3 })} fill={tone.tomato} />
      <Cut d={cutPoly([[50, 64], [70, 64], [69, 70], [51, 70]], "pu-beak-top", { jitter: 0.5, round: 2 })} fill={tone.marigold} />
      <Cut d={cutPoly([[55, 77], [65, 77], [63, 81], [57, 81]], "pu-beak-band", { jitter: 0.4, round: 1.5 })} fill={tone.marigold} />
    </>
  );
}
