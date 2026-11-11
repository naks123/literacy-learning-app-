import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Text, View, useWindowDimensions } from "react-native";
import { AvatarBadge, BigButton, Pip, Screen, Sparkles, TopBar, styles, tierShortName, useScale } from "../../src/components/kit";
import { say, sfx } from "../../src/lib/audio/audio";
import { TIERS } from "../../src/lib/progression/xp";
import { useSettings } from "../../src/store/settings";
import { font, ink } from "../../src/theme/tokens";
import { pipLine } from "../../src/lib/copy/pip";

// Level-Up celebration (Section 7.9): silhouette shakes, bursts into color, badge ribbon, new habitat.
export default function LevelUp() {
  const { tier } = useLocalSearchParams<{ tier: string }>();
  const t = TIERS[Math.min(Math.max(Number(tier) || 2, 1), 9) - 1];
  const s = useScale();
  const { width, height } = useWindowDimensions();
  const calm = useSettings((st) => st.calmMode);
  const [revealed, setRevealed] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;
  const [tease] = useState(() => pipLine("levelUpTease"));
  const [cheer] = useState(() => pipLine("levelUpCheer"));
  const line = `${cheer} You unlocked ${t.name}! You are a ${t.badgeName}! Welcome to ${t.habitat}!`;

  useEffect(() => {
    say(tease);
    const seq = calm ? Animated.delay(900) : Animated.sequence([-8, 8, -8, 8, -6, 6, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 90, useNativeDriver: false })));
    seq.start(() => {
      setRevealed(true);
      sfx("levelUp");
      Animated.spring(scale, { toValue: 1, damping: 7, stiffness: 140, useNativeDriver: false }).start();
      say(line);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const confetti = !calm && revealed ? Array.from({ length: 40 }, (_, i) => i) : [];
  return (
    <Screen glow style={{ backgroundColor: revealed ? t.themeColor + "22" : undefined }}>
      {confetti.map((i) => (
        <View key={i} pointerEvents="none" style={{ position: "absolute", left: ((i * 97) % 100) / 100 * width, top: ((i * 53) % 100) / 100 * height,
          width: 14, height: i % 3 ? 14 : 24, borderRadius: i % 2 ? 7 : 3, backgroundColor: [t.themeColor, "#FFD23F", "#FF5CAA", "#3DB8FF"][i % 4], transform: [{ rotate: `${i * 37}deg` }] }} />
      ))}
      <TopBar onSpeak={() => say(line)} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 24 * s, paddingLeft: 300 * s }}>
        <Animated.View style={{ transform: [{ translateX: shake }, { scale }] }}>
          <AvatarBadge level={t.level} size={340 * s} silhouette={!revealed} bob={revealed} />
          {revealed && <Sparkles d={340 * s} />}
        </Animated.View>
        {revealed && <>
          <Text style={{ fontFamily: font.uiBold, fontSize: 80 * s, color: ink.base }}>{tierShortName(t.level)}</Text>
          <View style={[styles.pill, { paddingHorizontal: 30 * s, paddingVertical: 10 * s, backgroundColor: t.themeColor, borderColor: t.themeColor }]}>
            <Text style={{ fontFamily: font.uiBold, fontSize: 30 * s, color: "#fff" }}>{t.badgeName}!</Text>
          </View>
          <BigButton label="Let's go!" icon="arrow-right" r="success" onPress={() => router.replace("/home")} />
        </>}
      </View>
      <Pip line={revealed ? line : tease} mood={revealed ? "cheering" : "pointing"} speak={() => say(line)} />
    </Screen>
  );
}
