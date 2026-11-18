// sun: a smiling paper sun.
import { Art, Cut, Dot, Ink } from "../cut";
import { cutBlob, cutPoly } from "../paper";
import { ink, tone, toneTint } from "../../theme/tokens";

export default function ArtSun({ size }: { size: number }) {
  return (
    <Art size={size} label="sun">
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const r2 = i % 2 ? 52 : 57;
        return <Cut key={i} d={cutPoly([[60 + Math.cos(a - 0.15) * 34, 60 + Math.sin(a - 0.15) * 34], [60 + Math.cos(a) * r2, 60 + Math.sin(a) * r2], [60 + Math.cos(a + 0.15) * 34, 60 + Math.sin(a + 0.15) * 34]], `sun-r${i}`, { jitter: 0.6, round: 1.5 })} fill={i % 2 ? tone.tomato : tone.marigold} />;
      })}
      <Cut d={cutBlob(60, 60, 37, 37, "sun-disc", { n: 13, wob: 0.02 })} fill={tone.marigold} />
      <Dot x={48} y={54} r={3.6} /><Dot x={72} y={54} r={3.6} />
      <Cut d={cutBlob(42, 66, 5, 3.4, "sun-c1", { n: 6 })} fill={toneTint.tomato} />
      <Cut d={cutBlob(78, 66, 5, 3.4, "sun-c2", { n: 6 })} fill={toneTint.tomato} />
      <Ink stroke d="M50 68 Q60 77 70 68" w={2.6} color={ink.base} />
    </Art>
  );
}
