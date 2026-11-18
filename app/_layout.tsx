import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import { Grandstander_700Bold, Grandstander_800ExtraBold } from "@expo-google-fonts/grandstander";
import { Andika_400Regular, Andika_700Bold } from "@expo-google-fonts/andika";
import { AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from "@expo-google-fonts/atkinson-hyperlegible";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect } from "react";
import { startSync } from "../src/lib/sync/engine";
import { registerOffline } from "../src/lib/platform/offline";

registerOffline();

import { View } from "react-native";
import { paper } from "../src/theme/tokens";

// Fonts: Grandstander (kid display), Andika (anything a child reads), Atkinson Hyperlegible (grown-ups).
// The paper-colored splash stays up until they load, so nothing flashes in a fallback face.
export default function RootLayout() {
  useEffect(() => { startSync(); }, []);
  const [loaded] = useFonts({
    Grandstander_700Bold, Grandstander_800ExtraBold, Andika_400Regular, Andika_700Bold,
    AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold, ...MaterialCommunityIcons.font,
  });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: paper.cream }} />;
  return <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: paper.cream } }} />;
}
