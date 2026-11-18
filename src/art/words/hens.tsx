// hens: two hens side by side (more than one hen), the back one smaller.
import { G } from "react-native-svg";
import { Art } from "../cut";
import { HenShape } from "./hen";

export default function ArtHens({ size }: { size: number }) {
  return (
    <Art size={size} label="hens">
      <G transform="translate(52 14) scale(0.62)"><HenShape k="b" /></G>
      <G transform="translate(-4 40) scale(0.66)"><HenShape k="a" /></G>
    </Art>
  );
}
