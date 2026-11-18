// mud: a brown mud puddle with splashes.
import { Art, Cut } from "../cut";
import { cutBlob } from "../paper";
import { ink, tone, toneDeep } from "../../theme/tokens";

export default function ArtMud({ size }: { size: number }) {
  return (
    <Art size={size} label="mud">
      <Cut d={cutBlob(60, 88, 50, 16, "mud-pud", { n: 14, wob: 0.1 })} fill={ink.soft} />
      <Cut d={cutBlob(54, 86, 30, 8, "mud-in", { n: 11, wob: 0.12 })} fill={toneDeep.sand} />
      <Cut d={cutBlob(36, 54, 6, 7, "mud-d1", { n: 7, wob: 0.1 })} fill={ink.soft} />
      <Cut d={cutBlob(60, 42, 7, 8, "mud-d2", { n: 7, wob: 0.1 })} fill={ink.soft} />
      <Cut d={cutBlob(84, 52, 5, 6, "mud-d3", { n: 7, wob: 0.1 })} fill={ink.soft} />
      <Cut d={cutBlob(48, 66, 4, 4.4, "mud-d4", { n: 6, wob: 0.1 })} fill={toneDeep.sand} />
      <Cut d={cutBlob(74, 64, 4, 4.4, "mud-d5", { n: 6, wob: 0.1 })} fill={toneDeep.sand} />
      <Cut d={cutBlob(44, 82, 4, 2, "mud-shine", { n: 6 })} fill={tone.sand} />
    </Art>
  );
}
