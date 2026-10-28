import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Platform, Pressable, Text, View } from "react-native";
import { font, ink, role, surface } from "../theme/tokens";
import { BigButton, styles } from "./kit";

/** Grown-up gate: press and hold for 3 seconds (Section 7.10). */
export function GrownUpGate({ visible, onPass, onCancel }: { visible: boolean; onPass: () => void; onCancel: () => void }) {
  const fill = useRef(new Animated.Value(0)).current;
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const [holding, setHolding] = useState(false);
  const q = useMemo(() => { const a = 11 + Math.floor(Math.random() * 30); const b = 3 + Math.floor(Math.random() * 6); return { a, b, opts: [a + b, a + b + 10, a + b - 2].sort(() => Math.random() - 0.5) }; }, [visible]);

  // Android Chrome opens its long-press menu during a hold; suppress it while the gate is open.
  useEffect(() => {
    if (Platform.OS !== "web" || !visible) return;
    const doc = (globalThis as unknown as { document: Document }).document;
    const block = (e: Event) => e.preventDefault();
    doc.addEventListener("contextmenu", block);
    return () => doc.removeEventListener("contextmenu", block);
  }, [visible]);

  const start = () => {
    setHolding(true);
    anim.current = Animated.timing(fill, { toValue: 1, duration: 3000, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => {
      if (finished) { fill.setValue(0); setHolding(false); onPass(); }
    });
  };
  const stop = () => {
    anim.current?.stop();
    Animated.timing(fill, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    setHolding(false);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: "rgba(40,38,50,0.55)", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <View style={[styles.card, { borderRadius: 32, padding: 32, width: 440, maxWidth: "100%", alignItems: "center", gap: 20 }]}>
          <Text style={{ fontFamily: font.uiBold, fontSize: 26, color: ink.base }}>For grown-ups</Text>
          <Text style={{ fontSize: 17, color: ink.soft, textAlign: "center" }}>Press and hold the button for 3 seconds.</Text>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Press and hold for 3 seconds"
            onPressIn={start} onPressOut={stop} delayLongPress={100000}
            style={{ width: "100%", height: 72, borderRadius: 24, borderWidth: 3, borderColor: role.action.stroke, backgroundColor: surface.card, overflow: "hidden", justifyContent: "center" }}
          >
            <Animated.View style={{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: role.action.fill, width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
            <Text style={{ textAlign: "center", fontFamily: font.uiBold, fontSize: 22, color: role.action.stroke }}>{holding ? "Keep holding..." : "Hold here"}</Text>
          </Pressable>
          <Text style={{ fontSize: 16, color: ink.soft }}>Or answer: what is {q.a} + {q.b}?</Text>
          <View style={{ flexDirection: "row", gap: 12 }}>
            {q.opts.map((o) => (
              <Pressable key={o} accessibilityRole="button" accessibilityLabel={`${o}`} onPress={() => (o === q.a + q.b ? onPass() : onCancel())}
                style={{ minWidth: 72, height: 52, borderRadius: 16, borderWidth: 2, borderColor: surface.line, alignItems: "center", justifyContent: "center", backgroundColor: surface.card }}>
                <Text style={{ fontSize: 20, fontWeight: "700", color: ink.base }}>{o}</Text>
              </Pressable>
            ))}
          </View>
          <BigButton label="Back" quiet onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}
