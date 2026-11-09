import { Stack } from "expo-router";
import { useEffect } from "react";
import { useFonts, Grandstander_600SemiBold, Grandstander_800ExtraBold } from "@expo-google-fonts/grandstander";
import { Andika_400Regular, Andika_700Bold } from "@expo-google-fonts/andika";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { View } from "react-native";
import { startAutoSync } from "../src/lib/sync/sync";
import { paper } from "../src/theme/tokens";

export default function RootLayout() {
  const [loaded] = useFonts({ Grandstander_600SemiBold, Grandstander_800ExtraBold, Andika_400Regular, Andika_700Bold, ...MaterialCommunityIcons.font });
  useEffect(() => { startAutoSync(); }, []);
  if (!loaded) return <View style={{ flex: 1, backgroundColor: paper.bg }} />;
  return <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: paper.bg } }} />;
}
