import { Image, type ImageSourcePropType } from "react-native";

const PURDUE_LOGO: ImageSourcePropType = require("../../assets/brand/purdue-epics-logo.png");
const PURDUE_LOGO_ASPECT = 770 / 254;

export function PurdueLogo({ height = 24 }: { height?: number }) {
  return (
    <Image
      source={PURDUE_LOGO}
      resizeMode="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel="EPICS at Purdue"
      style={{ height, width: height * PURDUE_LOGO_ASPECT }}
    />
  );
}
