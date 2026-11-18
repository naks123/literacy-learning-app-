// fan: an electric desk fan with three blades.
import { Art, Cut } from "../cut";
import { cutBlob, cutStrip } from "../paper";
import { paper, tone, toneTint } from "../../theme/tokens";

export default function ArtFan({ size }: { size: number }) {
  return (
    <Art size={size} label="fan">
      <Cut d={cutBlob(60, 106, 30, 6, "fan-base", { n: 10 })} fill={tone.night} />
      <Cut d={cutStrip([[60, 74], [60, 104]], 8, "fan-stem")} fill={tone.night} />
      <Cut d={cutBlob(60, 48, 40, 40, "fan-cage", { n: 14, wob: 0.02 })} fill={toneTint.pond} />
      <Cut d={cutBlob(60, 48, 34, 34, "fan-cage-in", { n: 13, wob: 0.02 })} fill={paper.white} />
      {[0, 1, 2].map((i) => {
        const a = (i * 2 * Math.PI) / 3 - Math.PI / 2;
        return <Cut key={i} d={cutBlob(60 + Math.cos(a) * 17, 48 + Math.sin(a) * 17, 15, 9, `fan-bl${i}`, { n: 9, rot: a })} fill={tone.pond} />;
      })}
      <Cut d={cutBlob(60, 48, 7, 7, "fan-hub", { n: 8 })} fill={tone.tomato} />
    </Art>
  );
}
