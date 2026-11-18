// map: a folded treasure map with a dotted path and an X.
import { Art, Cut, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone } from "../../theme/tokens";

export default function ArtMap({ size }: { size: number }) {
  return (
    <Art size={size} label="map">
      <Cut d={cutPoly([[12, 28], [44, 20], [76, 28], [108, 20], [108, 94], [76, 102], [44, 94], [12, 102]], "map-paper", { jitter: 0.8, round: 2 })} fill={paper.kraft} />
      <Cut d={cutPoly([[44, 20], [76, 28], [76, 102], [44, 94]], "map-mid", { jitter: 0.5, round: 1 })} fill={tone.sand} />
      <Cut d={cutBlob(28, 52, 12, 10, "map-island", { n: 9, wob: 0.12 })} fill={tone.leaf} />
      <Cut d={cutBlob(92, 76, 10, 9, "map-island2", { n: 9, wob: 0.12 })} fill={tone.leaf} />
      <Ink stroke d="M30 66 Q46 82 60 64 T90 60" w={2.6} color={ink.soft} />
      <Cut d={cutStrip([[84, 36], [98, 50]], 4, "map-x1")} fill={tone.tomato} />
      <Cut d={cutStrip([[98, 36], [84, 50]], 4, "map-x2")} fill={tone.tomato} />
    </Art>
  );
}
