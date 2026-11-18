// React primitives for cut-paper illustration.
// <Art> draws its children twice: once as a flat paper shadow offset down-right, then in color,
// so every picture sits on the page like a cut-out. <Cut> is a paper piece (fill only, no stroke).
// <Ink> is a drawn detail (eyes, mouths) and is left out of the shadow pass.
import { createContext, type ReactNode, useContext } from "react";
import Svg, { Circle, G, Path } from "react-native-svg";
import { ink, paper } from "../theme/tokens";

const ShadowCtx = createContext<string | null>(null);

export function Cut({ d, fill, opacity, evenOdd, noShadow }: { d: string; fill: string; opacity?: number; evenOdd?: boolean; noShadow?: boolean }) {
  const sh = useContext(ShadowCtx);
  if (sh && (noShadow || (opacity !== undefined && opacity < 1))) return null;
  return <Path d={d} fill={sh ?? fill} opacity={sh ? 1 : opacity} fillRule={evenOdd ? "evenodd" : undefined} />;
}

/** Ink: drawn details. Stroked or filled, never in the shadow pass. */
export function Ink({ d, fill, stroke, w = 2.6, color = ink.base }: { d: string; fill?: boolean; stroke?: boolean; w?: number; color?: string }) {
  const sh = useContext(ShadowCtx);
  if (sh) return null;
  return fill || !stroke
    ? <Path d={d} fill={color} />
    : <Path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

/** An ink dot (eye). */
export function Dot({ x, y, r = 3, color = ink.base }: { x: number; y: number; r?: number; color?: string }) {
  const sh = useContext(ShadowCtx);
  if (sh) return null;
  return <Circle cx={x} cy={y} r={r} fill={color} />;
}

/** True inside the shadow pass (for parts that should not cast a shadow). */
export const useInShadow = () => useContext(ShadowCtx) !== null;

export function Art({ size, children, vb = 120, vbH, shadow = true, shadowColor = paper.shadow, offset = [2.2, 2.8] }: {
  size: number; children: ReactNode; vb?: number; vbH?: number; shadow?: boolean; shadowColor?: string; offset?: [number, number]; /** Kept for callers; the accessible wrapper (WordPicture) carries the label. */ label?: string;
}) {
  const h = vbH ?? vb;
  return (
    <Svg width={size} height={(size * h) / vb} viewBox={`0 0 ${vb} ${h}`}>
      {shadow && (
        <ShadowCtx.Provider value={shadowColor}>
          <G transform={`translate(${offset[0]} ${offset[1]})`}>{children}</G>
        </ShadowCtx.Provider>
      )}
      {children}
    </Svg>
  );
}

/** Use inside an existing <Svg>: the shadow pass plus the color pass of `children`. */
export function Stacked({ children, shadowColor = paper.shadow, offset = [2.2, 2.8] }: { children: ReactNode; shadowColor?: string; offset?: [number, number] }) {
  return (
    <>
      <ShadowCtx.Provider value={shadowColor}>
        <G transform={`translate(${offset[0]} ${offset[1]})`}>{children}</G>
      </ShadowCtx.Provider>
      {children}
    </>
  );
}

/** Everything inside drawn flat in one color, no ink (silhouettes). */
export function Flat({ color, children }: { color: string; children: ReactNode }) {
  return <ShadowCtx.Provider value={color}>{children}</ShadowCtx.Provider>;
}
