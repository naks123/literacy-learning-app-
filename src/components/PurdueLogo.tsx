/* Purdue logo slot. No official asset is in the repo yet, so this renders an honest text placeholder.
 * TO ADD THE REAL LOGO: put the approved file at assets/brand/purdue-logo.png, then change the line below to
 *   export const PURDUE_LOGO: ImageSourcePropType | null = require("../../assets/brand/purdue-logo.png");
 * (Do not add the require before the file exists; Metro fails the build on a missing asset.) */
import { Image, Text, View, type ImageSourcePropType } from "react-native";
import { font } from "../theme/tokens";

export const PURDUE_LOGO: ImageSourcePropType | null = null;
/** Width / height of the real logo file; update when the asset lands. */
export const PURDUE_LOGO_ASPECT = 3.2;
const LABEL = "Made by Purdue EPICS";

export function PurdueLogo({ height = 24 }: { height?: number }) {
  if (PURDUE_LOGO) return <Image source={PURDUE_LOGO} resizeMode="contain" accessibilityRole="image" accessibilityLabel={LABEL} style={{ height, width: height * PURDUE_LOGO_ASPECT }} />;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={LABEL}
      style={{ height, flexDirection: "row", alignItems: "center", backgroundColor: "#000", borderRadius: height * 0.25, paddingHorizontal: height * 0.45 }}>
      <Text style={{ color: "#CFB991", fontFamily: font.uiBold, fontSize: height * 0.52, letterSpacing: 0.5 }}>Purdue</Text>
      <View style={{ width: 1, height: height * 0.5, backgroundColor: "#CFB991", opacity: 0.6, marginHorizontal: height * 0.25 }} />
      <Text style={{ color: "#FFFFFF", fontFamily: font.ui, fontSize: height * 0.44, letterSpacing: 1 }}>EPICS</Text>
    </View>
  );
}
