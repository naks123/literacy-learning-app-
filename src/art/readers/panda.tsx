// Panda: white head, black ears and eye patches, black shoulders.
import { Cut, Dot } from "../cut";
import { cutBlob } from "../paper";
import { ink, paper } from "../../theme/tokens";
import { Cheeks } from "./parts";

export default function Panda() {
  return (
    <>
      <Cut d={cutBlob(60, 114, 42, 26, "pa-body")} fill={ink.base} />
      <Cut d={cutBlob(60, 112, 18, 16, "pa-chest")} fill={paper.white} />
      <Cut d={cutBlob(35, 37, 10, 10, "pa-ear-l", { n: 8 })} fill={ink.base} />
      <Cut d={cutBlob(85, 37, 10, 10, "pa-ear-r", { n: 8 })} fill={ink.base} />
      <Cut d={cutBlob(60, 60, 31, 28, "pa-head", { n: 12 })} fill={paper.white} />
      <Cut d={cutBlob(48, 57, 7.5, 9.5, "pa-patch-l", { n: 8, rot: 0.5 })} fill={ink.base} />
      <Cut d={cutBlob(72, 57, 7.5, 9.5, "pa-patch-r", { n: 8, rot: -0.5 })} fill={ink.base} />
      <Dot x={49} y={56} r={2.6} color={paper.white} />
      <Dot x={71} y={56} r={2.6} color={paper.white} />
      <Dot x={49.6} y={56.6} r={1.5} />
      <Dot x={71.6} y={56.6} r={1.5} />
      <Cut d={cutBlob(60, 68, 4.8, 3.4, "pa-nose", { n: 7 })} fill={ink.base} />
      <Cheeks y={71} dx={18} />
    </>
  );
}
