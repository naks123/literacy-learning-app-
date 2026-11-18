// Koala: grey head, big fluffy ears with pale insides, a big dark nose.
import { Cut } from "../cut";
import { cutBlob } from "../paper";
import { ink, paper, toneTint } from "../../theme/tokens";
import { Cheeks, Eyes } from "./parts";

export default function Koala() {
  return (
    <>
      <Cut d={cutBlob(60, 114, 40, 26, "ko-body")} fill={toneTint.night} />
      <Cut d={cutBlob(60, 112, 16, 15, "ko-chest")} fill={paper.white} />
      <Cut d={cutBlob(31, 44, 15, 14, "ko-ear-l", { n: 11, wob: 0.09 })} fill={toneTint.night} />
      <Cut d={cutBlob(89, 44, 15, 14, "ko-ear-r", { n: 11, wob: 0.09 })} fill={toneTint.night} />
      <Cut d={cutBlob(32, 46, 8, 8, "ko-in-l", { n: 9, wob: 0.08 })} fill={paper.white} />
      <Cut d={cutBlob(88, 46, 8, 8, "ko-in-r", { n: 9, wob: 0.08 })} fill={paper.white} />
      <Cut d={cutBlob(60, 62, 27, 26, "ko-head", { n: 12 })} fill={toneTint.night} />
      <Eyes y={57} dx={12} />
      <Cut d={cutBlob(60, 68, 7, 9, "ko-nose", { n: 9 })} fill={ink.base} />
      <Cheeks y={72} dx={18} />
    </>
  );
}
