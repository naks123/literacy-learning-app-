// Hippo: a wide plum-grey head, a big muzzle with nostrils, little ears.
import { Cut, Dot } from "../cut";
import { cutBlob } from "../paper";
import { tone, toneDeep, toneTint } from "../../theme/tokens";
import { Eyes } from "./parts";

export default function Hippo() {
  return (
    <>
      <Cut d={cutBlob(60, 116, 44, 26, "hi-body")} fill={toneTint.plum} />
      <Cut d={cutBlob(37, 36, 7, 6, "hi-ear-l", { n: 7 })} fill={toneTint.plum} />
      <Cut d={cutBlob(83, 36, 7, 6, "hi-ear-r", { n: 7 })} fill={toneTint.plum} />
      <Cut d={cutBlob(37, 37, 3.4, 3, "hi-in-l", { n: 6 })} fill={tone.rose} />
      <Cut d={cutBlob(83, 37, 3.4, 3, "hi-in-r", { n: 6 })} fill={tone.rose} />
      <Cut d={cutBlob(60, 54, 26, 20, "hi-head", { n: 12 })} fill={toneTint.plum} />
      <Cut d={cutBlob(60, 77, 34, 21, "hi-muzzle", { n: 12 })} fill={toneTint.plum} />
      <Cut d={cutBlob(60, 79, 26, 14, "hi-muzzle-in", { n: 11 })} fill={toneTint.rose} />
      <Eyes y={50} dx={11} />
      <Dot x={51} y={74} r={2.8} color={toneDeep.plum} />
      <Dot x={69} y={74} r={2.8} color={toneDeep.plum} />
    </>
  );
}
