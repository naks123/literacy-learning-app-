// pan: a frying pan with an egg in it.
import { Art, Cut } from "../cut";
import { cutBlob, cutStrip } from "../paper";
import { ink, paper, tone, toneTint } from "../../theme/tokens";

export default function ArtPan({ size }: { size: number }) {
  return (
    <Art size={size} label="pan">
      <Cut d={cutStrip([[76, 70], [112, 96]], 9, "pan-handle")} fill={ink.base} />
      <Cut d={cutBlob(50, 62, 42, 34, "pan-pan", { n: 14, wob: 0.02 })} fill={tone.night} />
      <Cut d={cutBlob(50, 60, 35, 27, "pan-in", { n: 13, wob: 0.02 })} fill={toneTint.night} />
      <Cut d={cutBlob(48, 60, 20, 16, "pan-egg", { n: 11, wob: 0.12 })} fill={paper.white} />
      <Cut d={cutBlob(50, 58, 7.5, 7, "pan-yolk", { n: 9 })} fill={tone.marigold} />
    </Art>
  );
}
