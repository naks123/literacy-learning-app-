// man: a smiling man in a green shirt.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, tone } from "../../theme/tokens";

export default function ArtMan({ size }: { size: number }) {
  return (
    <Art size={size} label="man">
      {[[50, 96], [70, 96]].map(([x, y], i) => <Cut key={i} d={cutStrip([[x, y], [x, y + 16]], 10, `man-leg${i}`)} fill={tone.night} />)}
      <Cut d={cutBlob(48, 113, 8, 3.6, "man-shoe1", { n: 6 })} fill={ink.base} />
      <Cut d={cutBlob(72, 113, 8, 3.6, "man-shoe2", { n: 6 })} fill={ink.base} />
      <Cut d={cutStrip([[40, 62], [32, 78], [30, 92]], 9, "man-arm-l")} fill={tone.leaf} />
      <Cut d={cutStrip([[80, 62], [88, 78], [90, 92]], 9, "man-arm-r")} fill={tone.leaf} />
      <Cut d={cutBlob(30, 95, 5, 5, "man-hand-l", { n: 7 })} fill={tone.sand} />
      <Cut d={cutBlob(90, 95, 5, 5, "man-hand-r", { n: 7 })} fill={tone.sand} />
      <Cut d={cutPoly([[38, 58], [82, 58], [80, 100], [40, 100]], "man-shirt", { jitter: 0.8, round: 8 })} fill={tone.leaf} />
      <Cut d={cutPoly([[54, 58], [60, 66], [66, 58]], "man-neck", { jitter: 0.3, round: 1.5 })} fill={tone.sand} />
      <Cut d={cutBlob(60, 36, 17, 19, "man-head", { n: 11 })} fill={tone.sand} />
      <Cut d={cutPoly([[42, 34], [44, 20], [60, 14], [76, 20], [78, 34], [70, 26], [56, 28], [48, 26]], "man-hair", { jitter: 0.6, round: 3, smooth: true })} fill={ink.soft} />
      <Cut d={cutPoly([[50, 44], [60, 42], [70, 44], [66, 47], [60, 45.5], [54, 47]], "man-stache", { jitter: 0.3, round: 1.5, smooth: true })} fill={ink.soft} />
      <Dot x={53} y={35} r={2.6} /><Dot x={67} y={35} r={2.6} />
      <Ink stroke d="M54 49 Q60 53 66 49" w={2} color={ink.base} />
    </Art>
  );
}
