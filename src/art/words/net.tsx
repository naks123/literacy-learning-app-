// net: a butterfly net on a long handle.
import { Art, Cut, Ink } from "../cut";
import { cutStrip, smoothClosed } from "../paper";
import { ink, paper, tone, toneDeep } from "../../theme/tokens";

export default function ArtNet({ size }: { size: number }) {
  return (
    <Art size={size} label="net">
      <Cut d={cutStrip([[18, 110], [58, 62]], 6, "net-handle")} fill={toneDeep.sand} />
      <Cut d={smoothClosed([[58, 36], [96, 28], [102, 56], [92, 90], [74, 98], [64, 70]], 0.9)} fill={paper.white} />
      <Ink stroke d="M64 40 L82 92 M74 34 L90 84 M86 30 L98 70 M60 48 L100 40 M62 60 L102 54 M66 72 L98 70 M70 84 L94 84" w={1.1} color={ink.faint} />
      <Cut d={cutStrip([[56, 36], [64, 22], [84, 16], [102, 24], [106, 40], [100, 52], [82, 56], [64, 52], [56, 36]], 4.4, "net-hoop")} fill={tone.marigold} />
    </Art>
  );
}
