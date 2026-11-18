// Vocabulary pictures: one cut-paper object per word, replacing emoji. Registry keyed by the
// lower-case word. `hasArt` lets games decide whether a round can be all pictures (never mixed).
// Each file has a one-line comment naming what it depicts; review them all at /dev-art.
import type { ComponentType } from "react";
import ArtAlligator from "./alligator";
import ArtAnt from "./ant";
import ArtApple from "./apple";
import ArtAx from "./ax";
import ArtBag from "./bag";
import ArtBat from "./bat";
import ArtBed from "./bed";
import ArtBug from "./bug";
import ArtBus from "./bus";
import ArtCab from "./cab";
import ArtCan from "./can";
import ArtCap from "./cap";
import ArtCat from "./cat";
import ArtCup from "./cup";
import ArtCups from "./cups";
import ArtDog from "./dog";
import ArtFan from "./fan";
import ArtFin from "./fin";
import ArtGum from "./gum";
import ArtHat from "./hat";
import ArtHen from "./hen";
import ArtHens from "./hens";
import ArtMan from "./man";
import ArtMap from "./map";
import ArtMop from "./mop";
import ArtMud from "./mud";
import ArtMug from "./mug";
import ArtNet from "./net";
import ArtNut from "./nut";
import ArtPan from "./pan";
import ArtPen from "./pen";
import ArtPet from "./pet";
import ArtPig from "./pig";
import ArtPin from "./pin";
import ArtPot from "./pot";
import ArtPup from "./pup";
import ArtRat from "./rat";
import ArtSun from "./sun";
import ArtTub from "./tub";

export type WordArt = ComponentType<{ size: number }>;

export const WORD_ART: Record<string, WordArt> = {
  alligator: ArtAlligator, ant: ArtAnt, apple: ArtApple, ax: ArtAx, bag: ArtBag, bat: ArtBat, bed: ArtBed, bug: ArtBug, bus: ArtBus, cab: ArtCab, can: ArtCan, cap: ArtCap, cat: ArtCat, cup: ArtCup, cups: ArtCups, dog: ArtDog, fan: ArtFan, fin: ArtFin, gum: ArtGum, hat: ArtHat, hen: ArtHen, hens: ArtHens, man: ArtMan, map: ArtMap, mop: ArtMop, mud: ArtMud, mug: ArtMug, net: ArtNet, nut: ArtNut, pan: ArtPan, pen: ArtPen, pet: ArtPet, pig: ArtPig, pin: ArtPin, pot: ArtPot, pup: ArtPup, rat: ArtRat, sun: ArtSun, tub: ArtTub,
};

const key = (w: string) => w.toLowerCase().replace(/[^a-z]/g, "");
export const hasArt = (word: string): boolean => key(word) in WORD_ART;
export const wordArt = (word: string): WordArt | null => WORD_ART[key(word)] ?? null;
export const ART_WORDS = (): string[] => Object.keys(WORD_ART).sort();
