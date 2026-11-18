// Paper grain on web: one tiled SVG noise (public/textures/grain.svg) multiplied over the whole
// kid screen. A single background image, no per-element filters, so it costs nothing per frame
// on low-end Chromebooks. Respects a GitHub Pages sub-path via EXPO_BASE_URL.
import type { ViewStyle } from "react-native";

const base = String(process.env.EXPO_BASE_URL ?? "").replace(/\/$/, "");

export function grainOverlayStyle(): ViewStyle | null {
  return {
    backgroundImage: `url(${base}/textures/grain.svg)`,
    backgroundSize: "200px 200px",
    backgroundRepeat: "repeat",
    mixBlendMode: "multiply",
  } as unknown as ViewStyle;
}
