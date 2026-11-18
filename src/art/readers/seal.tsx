// Seal: a smooth grey-blue head, white whisker pads, a dark nose.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob } from "../paper";
import { ink, paper, tone, toneTint } from "../../theme/tokens";
import { Eyes } from "./parts";

export default function Seal() {
  return (
    <>
      <Cut d={cutBlob(60, 112, 34, 30, "se-body")} fill={tone.pond} />
      <Cut d={cutBlob(60, 60, 29, 28, "se-head", { n: 12 })} fill={toneTint.pond} />
      <Eyes y={54} dx={12} r={4} />
      <Cut d={cutBlob(53, 71, 8, 6.5, "se-pad-l", { n: 8 })} fill={paper.white} />
      <Cut d={cutBlob(67, 71, 8, 6.5, "se-pad-r", { n: 8 })} fill={paper.white} />
      <Cut d={cutBlob(60, 65, 5, 3.6, "se-nose", { n: 7 })} fill={ink.base} />
      <Dot x={51} y={71} r={0.9} /><Dot x={55} y={73} r={0.9} /><Dot x={65} y={73} r={0.9} /><Dot x={69} y={71} r={0.9} />
      <Ink stroke d="M46 70 L34 67 M46 74 L35 76 M74 70 L86 67 M74 74 L85 76" w={1.2} color={ink.soft} />
    </>
  );
}
