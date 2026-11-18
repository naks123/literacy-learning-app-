import { useWindowDimensions } from "react-native";

/** Uniform scale so 1366x820 layouts fit Chromebooks, iPads and Fire tablets. Floors at 0.55. */
export function useScale(): number {
  const { width, height } = useWindowDimensions();
  return Math.max(0.55, Math.min(width / 1366, height / 820, 1.15));
}

/** True when a kid screen should show the "turn me sideways" guard. */
export function usePortrait(): boolean {
  const { width, height } = useWindowDimensions();
  return height > width;
}
