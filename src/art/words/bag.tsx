// bag: a blue shopping bag with two handles.
import { Art, Cut } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { tone, toneDeep } from "../../theme/tokens";

export default function ArtBag({ size }: { size: number }) {
  return (
    <Art size={size} label="bag">
      <Cut d={cutStrip([[42, 48], [44, 24], [58, 20], [62, 46]], 4.4, "bag-h1")} fill={toneDeep.pond} />
      <Cut d={cutStrip([[60, 48], [64, 24], [78, 20], [80, 46]], 4.4, "bag-h2")} fill={toneDeep.pond} />
      <Cut d={cutPoly([[28, 44], [92, 44], [98, 106], [22, 106]], "bag-body", { jitter: 1, round: 4 })} fill={tone.pond} />
      <Cut d={cutPoly([[28, 44], [92, 44], [93, 54], [27, 54]], "bag-fold", { jitter: 0.6, round: 2 })} fill={toneDeep.pond} />
      <Cut d={cutBlob(60, 80, 12, 12, "bag-dot", { n: 9 })} fill={tone.marigold} />
    </Art>
  );
}
