// cups: two teacups side by side (more than one cup).
import { G } from "react-native-svg";
import { Art, Cut } from "../cut";
import { cutBlob, cutStrip, smoothClosed } from "../paper";
import { paper, tone, toneDeep } from "../../theme/tokens";

export default function ArtCups({ size }: { size: number }) {
  return (
    <Art size={size} label="cups">
      {[[34, 0], [86, 1]].map(([cx, k]) => (
        <G key={cx} transform={`translate(${cx - 34} ${k * 6})`}>
          <Cut d={cutStrip([[50, 58], [58, 58], [59, 66], [52, 72]], 4.4, `cups-h${k}`)} fill={k ? tone.rose : tone.pond} />
          <Cut d={smoothClosed([[12, 50], [56, 50], [53, 66], [44, 78], [24, 78], [15, 66]], 0.8)} fill={k ? tone.rose : tone.pond} />
          <Cut d={cutBlob(34, 50, 22, 4.4, `cups-rim${k}`, { n: 10 })} fill={k ? toneDeep.rose : toneDeep.pond} />
          <Cut d={cutBlob(34, 82, 26, 5, `cups-saucer${k}`, { n: 10 })} fill={paper.white} />
          <Cut d={cutBlob(33, 63, 5, 5, `cups-dot${k}`, { n: 7 })} fill={paper.white} />
        </G>
      ))}
    </Art>
  );
}
