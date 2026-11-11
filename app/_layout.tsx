import { Stack } from "expo-router";
import { useFonts, Fredoka_600SemiBold, Fredoka_700Bold } from "@expo-google-fonts/fredoka";
import { Andika_400Regular, Andika_700Bold } from "@expo-google-fonts/andika";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect } from "react";
import { View } from "react-native";
import { surface } from "../src/theme/tokens";
import { startSync } from "../src/lib/sync/engine";

export default function RootLayout() {
  useEffect(() => { startSync(); }, []);
  const [loaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Andika_400Regular, Andika_700Bold, ...MaterialCommunityIcons.font });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: surface.paper }} />;
  return <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: surface.paper } }} />;
}
