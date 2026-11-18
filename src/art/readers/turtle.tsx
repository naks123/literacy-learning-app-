// Turtle: a green head poking out over a teal shell with paper patches.
import { Cut, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, tone, toneTint } from "../../theme/tokens";
import { Cheeks, Eyes } from "./parts";

export default function Turtle() {
  return (
    <>
      <Cut d={cutBlob(60, 116, 50, 30, "tu-shell")} fill={tone.teal} />
      <Cut d={cutPoly([[50, 98], [70, 98], [76, 110], [60, 118], [44, 110]], "tu-p1", { jitter: 1, round: 3 })} fill={toneTint.teal} />
      <Cut d={cutPoly([[22, 104], [38, 100], [40, 114], [24, 118]], "tu-p2", { jitter: 1, round: 3 })} fill={toneTint.teal} />
      <Cut d={cutPoly([[98, 104], [82, 100], [80, 114], [96, 118]], "tu-p3", { jitter: 1, round: 3 })} fill={toneTint.teal} />
      <Cut d={cutPoly([[46, 76], [74, 76], [72, 98], [48, 98]], "tu-neck", { jitter: 1, round: 6 })} fill={toneTint.leaf} />
      <Cut d={cutBlob(60, 60, 27, 23, "tu-head", { n: 12 })} fill={toneTint.leaf} />
      <Cut d={cutBlob(48, 46, 5, 3, "tu-spot1", { n: 6 })} fill={tone.leaf} />
      <Cut d={cutBlob(70, 44, 4, 2.6, "tu-spot2", { n: 6 })} fill={tone.leaf} />
      <Eyes y={57} dx={12} />
      <Ink stroke d="M50 69 Q60 76 70 69" w={2.4} color={ink.base} />
      <Cheeks y={66} dx={20} />
    </>
  );
}
