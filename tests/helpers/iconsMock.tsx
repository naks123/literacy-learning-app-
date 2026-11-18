// Test double for @expo/vector-icons: the real one loads a font asset, which jest cannot resolve.
// Icons render as an empty View tagged with their name.
import { View } from "react-native";

function Icon({ name }: { name: string }) {
  return <View testID={`icon-${name}`} />;
}
export const MaterialCommunityIcons = Object.assign(Icon, { glyphMap: {} as Record<string, number> });
