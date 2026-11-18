// A tier zoo friend, cut from paper with its stacked shadow.
// `silhouette`: the very same cut-out laid flat in shadow paper, with a hand-cut "?" tag.
import { memo } from "react";
import { View } from "react-native";
import Svg, { G } from "react-native-svg";
import { FRIENDS } from "../../art/friends";
import { Cut, Flat, Stacked } from "../../art/cut";
import { cutBlob, cutPoly, cutStrip } from "../../art/paper";
import { TIERS } from "../../lib/progression/xp";
import { ink, paper, toneDeep } from "../../theme/tokens";

/** The "?" tag: a kraft paper tag on a string, with a cut-out question mark. */
function QuestionTag() {
  return (
    <G transform="translate(78 8) rotate(8 16 18)">
      <Stacked offset={[1.6, 2]}>
        <Cut d={cutStrip([[4, -6], [10, 6]], 1.4, "tag-string")} fill={ink.soft} />
        <Cut d={cutPoly([[2, 6], [28, 6], [30, 34], [0, 34]], "tag", { jitter: 0.6, round: 3 })} fill={paper.kraft} />
        <Cut d={cutStrip([[9, 15], [11, 10.5], [16, 9.5], [20.5, 12], [20, 16.5], [15.5, 19.5], [15, 23]], 3.6, "tag-q")} fill={toneDeep.sand} />
        <Cut d={cutBlob(15, 28.5, 2.4, 2.4, "tag-dot", { n: 6 })} fill={toneDeep.sand} />
      </Stacked>
    </G>
  );
}

export const FriendArt = memo(function FriendArt({ level, silhouette, size }: { level: number; silhouette?: boolean; size: number }) {
  const lv = Math.min(Math.max(Math.round(level), 1), 9);
  const F = FRIENDS[lv];
  const label = silhouette ? "A friend you have not met yet" : TIERS[lv - 1].name;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 124 124">
        {silhouette
          ? <><Flat color={paper.shadow}><F /></Flat><QuestionTag /></>
          : <Stacked><F /></Stacked>}
      </Svg>
    </View>
  );
});
