// The picture for a word: our cut-paper art when it exists, else the vetted emoji on a paper
// disc, else nothing. Within one round, all options must be art or all emoji (check hasArt).
import { Text, View } from "react-native";
import Svg from "react-native-svg";
import { Cut } from "../../art/cut";
import { cutBlob } from "../../art/paper";
import { hasArt, wordArt } from "../../art/words";
import { picture } from "../../lib/curriculum/data";
import { paper } from "../../theme/tokens";

export { hasArt };

export function WordPicture({ word, size }: { word: string; size: number }) {
  const Art = wordArt(word);
  if (Art) return <View accessible accessibilityRole="image" accessibilityLabel={word}><Art size={size} /></View>;
  const emoji = picture(word);
  if (!emoji) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={word} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 120 120" style={{ position: "absolute" }}>
        <Cut d={cutBlob(62, 63, 52, 52, `frame-${word}`, { n: 13, wob: 0.03 })} fill={paper.shadow} />
        <Cut d={cutBlob(60, 60, 52, 52, `frame-${word}`, { n: 13, wob: 0.03 })} fill={paper.white} />
      </Svg>
      <Text style={{ fontSize: size * 0.55 }}>{emoji}</Text>
    </View>
  );
}
