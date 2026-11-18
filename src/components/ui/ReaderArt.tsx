// The child's own animal on a paper disc. The disc color AND pattern come from the nickname's
// adjective (plain, dots or stripes), so the picture stays distinct for color-blind children.
import { memo, useMemo } from "react";
import { View } from "react-native";
import Svg, { ClipPath, Defs, G, Path } from "react-native-svg";
import { READERS } from "../../art/readers";
import { Cut, Stacked } from "../../art/cut";
import { cutBlob, cutPoly, rng, seedNum } from "../../art/paper";
import { readerPicture, type DiscPattern } from "../../lib/identity";
import { paper, tone as tones, toneTint, type ToneName } from "../../theme/tokens";

function DiscPatternArt({ pattern, tone, seed }: { pattern: DiscPattern; tone: ToneName; seed: string }) {
  if (pattern === "dots") {
    const r = rng(`dots-${seed}`);
    const spots: [number, number][] = [[24, 30], [44, 16], [92, 26], [100, 52], [18, 60], [26, 88], [96, 84], [76, 12], [12, 40], [108, 68]];
    return <>{spots.map(([x, y], i) => <Cut key={i} d={cutBlob(x, y, 5 + r() * 1.6, 5 + r() * 1.6, `${seed}-d${i}`, { n: 7 })} fill={tones[tone]} />)}</>;
  }
  if (pattern === "stripes") {
    return <>{[-40, -12, 16, 44, 72, 100].map((x, i) => (
      <Cut key={i} d={cutPoly([[x, 0], [x + 12, 0], [x + 52, 120], [x + 40, 120]], `${seed}-s${i}`, { jitter: 1, round: 1 })} fill={tones[tone]} />
    ))}</>;
  }
  // plain: a full-tone ring around the tint
  return <Cut d={cutBlob(60, 60, 54, 54, `${seed}-ring`, { n: 14, wob: 0.02 })} fill={tones[tone]} />;
}

export const ReaderArt = memo(function ReaderArt({ nickname, size }: { nickname: string; size: number }) {
  const pic = readerPicture(nickname);
  const A = pic ? READERS[pic.animal] : null;
  const id = `clip${seedNum(nickname)}`;
  const disc = useMemo(() => cutBlob(60, 60, 54, 54, `disc-${pic?.adjective ?? nickname}`, { n: 14, wob: 0.02 }), [nickname, pic?.adjective]);
  const inner = useMemo(() => cutBlob(60, 60, 47, 47, `disc-in-${pic?.adjective ?? nickname}`, { n: 13, wob: 0.02 }), [nickname, pic?.adjective]);
  const tint = pic ? toneTint[pic.tone] : paper.line;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={pic ? `${pic.adjective} ${pic.animal}` : nickname} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 124 124">
        <Defs>
          <ClipPath id={id}><Path d={disc} /></ClipPath>
        </Defs>
        <G transform="translate(3 4)"><Path d={disc} fill={paper.shadow} /></G>
        <Path d={disc} fill={tint} />
        <G clipPath={`url(#${id})`}>
          {pic && <DiscPatternArt pattern={pic.pattern} tone={pic.tone} seed={pic.adjective} />}
          {pic?.pattern === "plain" && <Path d={inner} fill={tint} />}
          {A && <Stacked offset={[2, 2.6]}><A /></Stacked>}
        </G>
      </Svg>
    </View>
  );
});
