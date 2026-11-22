import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { useCalm } from "../ui/useCalm";

/** The native driver where there is one; the web build animates on the JS thread either way. */
export const ND = Platform.OS !== "web";

/** Timings for the three cues (brief: tap cue after ~3 s idle; correct 600 to 900 ms; miss under 400 ms). */
export const cueTiming = {
  idleMs: 3000, cycleMs: 700, cycles: 3, restMs: 4000,
  correctMs: 780, popMs: 300, stars: 8,
  missMs: 320,
} as const;

/**
 * True when motion should be still: the device's reduce-motion setting, or the app's calm mode
 * (a grown-up setting, on by default for readers aged 4 and 5).
 */
export function useReducedMotion(): boolean {
  const calm = useCalm();
  const [os, setOs] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setOs(v); }).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setOs);
    return () => { live = false; sub.remove(); };
  }, []);
  return os || calm;
}
