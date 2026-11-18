// Shared bits for reader portraits: eyes with a paper highlight, a soft cheek.
import { Cut, Dot } from "../cut";
import { cutBlob } from "../paper";
import { paper, toneTint } from "../../theme/tokens";

export function Eyes({ y = 58, dx = 11, cx = 60, r = 3.6 }: { y?: number; dx?: number; cx?: number; r?: number }) {
  return (
    <>
      <Dot x={cx - dx} y={y} r={r} />
      <Dot x={cx + dx} y={y} r={r} />
      <Dot x={cx - dx + r * 0.35} y={y - r * 0.4} r={r * 0.32} color={paper.white} />
      <Dot x={cx + dx + r * 0.35} y={y - r * 0.4} r={r * 0.32} color={paper.white} />
    </>
  );
}

export function Cheeks({ y = 66, dx = 17, cx = 60, fill = toneTint.rose }: { y?: number; dx?: number; cx?: number; fill?: string }) {
  return (
    <>
      <Cut d={cutBlob(cx - dx, y, 4.6, 3.2, `ck-l-${y}`, { n: 7 })} fill={fill} />
      <Cut d={cutBlob(cx + dx, y, 4.6, 3.2, `ck-r-${y}`, { n: 7 })} fill={fill} />
    </>
  );
}
