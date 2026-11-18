// Lamb: a woolly cloud of paper around a sand face, with floppy ears.
import { Cut, Ink } from "../cut";
import { cutBlob } from "../paper";
import { ink, paper, tone, toneDeep } from "../../theme/tokens";
import { Cheeks, Eyes } from "./parts";

export default function Lamb() {
  const puffs: [number, number, number][] = [[40, 40, 11], [55, 33, 12], [70, 34, 12], [83, 43, 10], [33, 54, 9], [87, 56, 9]];
  return (
    <>
      <Cut d={cutBlob(60, 114, 42, 28, "la-body", { n: 14, wob: 0.08 })} fill={paper.white} />
      {puffs.map(([x, y, r], i) => <Cut key={i} d={cutBlob(x, y, r, r, `la-puff${i}`, { n: 9, wob: 0.08 })} fill={paper.white} />)}
      <Cut d={cutBlob(29, 64, 11, 5.5, "la-ear-l", { n: 8, rot: 0.4 })} fill={tone.sand} />
      <Cut d={cutBlob(91, 64, 11, 5.5, "la-ear-r", { n: 8, rot: -0.4 })} fill={tone.sand} />
      <Cut d={cutBlob(60, 63, 21, 23, "la-face", { n: 11 })} fill={tone.sand} />
      <Cut d={cutBlob(60, 42, 14, 8, "la-fringe", { n: 9, wob: 0.1 })} fill={paper.white} />
      <Eyes y={60} dx={9} />
      <Cut d={cutBlob(60, 72, 4.2, 3, "la-nose", { n: 7 })} fill={toneDeep.sand} />
      <Ink stroke d="M56 77 Q60 80 64 77" w={2} color={ink.base} />
      <Cheeks y={70} dx={14} />
    </>
  );
}
