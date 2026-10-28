import { Text, View } from "react-native";

const APP_NAME = process.env.EXPO_PUBLIC_APP_NAME || "Lit Labs";

export default function Welcome() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FFF8E7" }}>
      <Text style={{ fontFamily: "Fredoka_700Bold", fontSize: 64, color: "#1E1B4B" }}>{APP_NAME}</Text>
    </View>
  );
}
