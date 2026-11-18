// The Dragon Reader: a gentle teal paper dragon with marigold spikes, holding a scroll.
import { Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly, cutStrip } from "../paper";
import { ink, paper, tone, toneDeep, toneTint } from "../../theme/tokens";

export default function Dragon() {
  return (
    <>
      <Cut d={cutStrip([[78, 106], [98, 104], [108, 92]], 10, "dr-tail", { taper: 0.3 })} fill={tone.teal} />
      <Cut d={cutPoly([[104, 90], [114, 84], [110, 96]], "dr-tail-tip", { jitter: 0.4, round: 1 })} fill={tone.marigold} />
      <Cut d={cutPoly([[36, 70], [16, 54], [20, 72], [12, 76], [30, 86]], "dr-wing-l", { jitter: 0.6, round: 3 })} fill={toneTint.leaf} />
      <Cut d={cutPoly([[84, 70], [104, 54], [100, 72], [108, 76], [90, 86]], "dr-wing-r", { jitter: 0.6, round: 3 })} fill={toneTint.leaf} />
      <Cut d={cutBlob(60, 90, 27, 25, "dr-body", { n: 13 })} fill={tone.teal} />
      <Cut d={cutBlob(60, 95, 15, 17, "dr-belly", { n: 10 })} fill={toneTint.teal} />
      {[0, 1, 2].map((i) => <Cut key={i} d={cutStrip([[52, 88 + i * 7], [68, 88 + i * 7]], 1.6, `dr-band${i}`)} fill={tone.teal} />)}
      <Cut d={cutBlob(45, 114, 9, 5, "dr-foot-l", { n: 8 })} fill={toneDeep.teal} />
      <Cut d={cutBlob(75, 114, 9, 5, "dr-foot-r", { n: 8 })} fill={toneDeep.teal} />
      {/* spikes */}
      <Cut d={cutPoly([[44, 34], [48, 22], [54, 32], [60, 18], [66, 32], [72, 22], [76, 34]], "dr-spikes", { jitter: 0.6, round: 1.5 })} fill={tone.marigold} />
      <Cut d={cutPoly([[40, 40], [36, 26], [48, 34]], "dr-horn-l", { jitter: 0.4, round: 2 })} fill={paper.kraft} />
      <Cut d={cutPoly([[80, 40], [84, 26], [72, 34]], "dr-horn-r", { jitter: 0.4, round: 2 })} fill={paper.kraft} />
      <Cut d={cutBlob(60, 54, 25, 22, "dr-head", { n: 12 })} fill={tone.teal} />
      <Cut d={cutBlob(60, 66, 16, 10, "dr-snout", { n: 10 })} fill={toneTint.teal} />
      <Dot x={54} y={64} r={1.4} color={toneDeep.teal} /><Dot x={66} y={64} r={1.4} color={toneDeep.teal} />
      <Dot x={49} y={50} r={3.8} /><Dot x={71} y={50} r={3.8} />
      <Dot x={50.3} y={48.7} r={1.2} color={paper.white} /><Dot x={72.3} y={48.7} r={1.2} color={paper.white} />
      <Ink stroke d="M53 70 Q60 75 67 70" w={2.2} color={ink.base} />
      <Cut d={cutBlob(42, 60, 4, 2.8, "dr-ck-l", { n: 6 })} fill={toneTint.rose} />
      <Cut d={cutBlob(78, 60, 4, 2.8, "dr-ck-r", { n: 6 })} fill={toneTint.rose} />
      {/* scroll */}
      <Cut d={cutPoly([[38, 80], [56, 84], [54, 106], [36, 102]], "dr-scroll", { jitter: 0.5, round: 1.5 })} fill={paper.white} />
      <Cut d={cutStrip([[37, 79], [57, 83]], 5, "dr-roll-t")} fill={paper.kraft} />
      <Cut d={cutStrip([[35, 103], [55, 107]], 5, "dr-roll-b")} fill={paper.kraft} />
      <Ink stroke d="M41 89 L51 91 M41 94 L51 96" w={1.3} color={ink.faint} />
      <Cut d={cutBlob(57, 94, 5, 5, "dr-paw", { n: 7 })} fill={tone.teal} />
    </>
  );
}
