// Otter: brown head, a pale kraft face, little round ears, whiskers.
import { Cut, Ink } from "../cut";
import { cutBlob } from "../paper";
import { ink, paper } from "../../theme/tokens";
import { Cheeks, Eyes } from "./parts";

export default function Otter() {
  return (
    <>
      <Cut d={cutBlob(60, 112, 40, 26, "ot-body")} fill={ink.soft} />
      <Cut d={cutBlob(60, 108, 22, 18, "ot-chest")} fill={paper.kraft} />
      <Cut d={cutBlob(34, 40, 7, 7, "ot-ear-l", { n: 7 })} fill={ink.soft} />
      <Cut d={cutBlob(86, 40, 7, 7, "ot-ear-r", { n: 7 })} fill={ink.soft} />
      <Cut d={cutBlob(60, 60, 29, 27, "ot-head", { n: 12 })} fill={ink.soft} />
      <Cut d={cutBlob(60, 70, 21, 15, "ot-face", { n: 10 })} fill={paper.kraft} />
      <Eyes y={56} dx={11} />
      <Cut d={cutBlob(60, 66, 5.4, 3.8, "ot-nose", { n: 7 })} fill={ink.base} />
      <Ink stroke d="M55 73 Q60 77 65 73" w={2.2} />
      <Ink stroke d="M44 68 L32 66 M44 72 L33 73 M76 68 L88 66 M76 72 L87 73" w={1.3} color={ink.soft} />
      <Cheeks y={70} dx={19} />
    </>
  );
}
