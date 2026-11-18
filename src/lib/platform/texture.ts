// Paper grain, native fallback: a flat color (no texture). Web resolves texture.web.ts.
import type { ViewStyle } from "react-native";

/** Style for a full-screen, non-interactive overlay that multiplies paper grain over everything below. */
export function grainOverlayStyle(): ViewStyle | null {
  return null;
}
