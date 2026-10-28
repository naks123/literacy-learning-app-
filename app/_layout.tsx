import { Stack } from "expo-router";
import { useFonts, Fredoka_600SemiBold, Fredoka_700Bold } from "@expo-google-fonts/fredoka";
import { Andika_400Regular, Andika_700Bold } from "@expo-google-fonts/andika";

export default function RootLayout() {
  const [loaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Andika_400Regular, Andika_700Bold });
  if (!loaded) return null;
  return <Stack screenOptions={{ headerShown: false }} />;
}
