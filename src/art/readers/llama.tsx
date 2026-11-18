// Llama: a long cream face, banana ears, a woolly tuft, and a bright woven blanket.
import { Cut, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";
import { Cheeks, Eyes } from "./parts";

export default function Llama() {
  return (
    <>
      <Cut d={cutBlob(60, 116, 38, 24, "ll-body")} fill={paper.white} />
      <Cut d={cutPoly([[26, 100], [94, 100], [98, 120], [22, 120]], "ll-blanket", { jitter: 1, round: 3 })} fill={tone.tomato} />
      <Cut d={cutPoly([[24, 106], [96, 106], [97, 111], [23, 111]], "ll-stripe", { jitter: 0.8, round: 1.5 })} fill={tone.marigold} />
      <Cut d={cutPoly([[44, 74], [76, 74], [74, 102], [46, 102]], "ll-neck", { jitter: 1, round: 5 })} fill={paper.white} />
      <Cut d={cutPoly([[38, 38], [42, 14], [48, 36]], "ll-ear-l", { jitter: 0.8, round: 4, smooth: true })} fill={paper.kraft} />
      <Cut d={cutPoly([[72, 36], [78, 14], [82, 38]], "ll-ear-r", { jitter: 0.8, round: 4, smooth: true })} fill={paper.kraft} />
      <Cut d={cutBlob(60, 58, 22, 25, "ll-head", { n: 12 })} fill={paper.white} />
      <Cut d={cutBlob(60, 37, 16, 9, "ll-tuft", { n: 11, wob: 0.12 })} fill={paper.kraft} />
      <Cut d={cutBlob(60, 72, 13, 10, "ll-snout", { n: 9 })} fill={paper.kraft} />
      <Eyes y={56} dx={10} />
      <Ink stroke d="M56 70 L58 72 M64 70 L62 72 M55 77 Q60 80 65 77" w={2} color={ink.base} />
      <Cheeks y={64} dx={16} />
    </>
  );
}
