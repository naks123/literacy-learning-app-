// Reader animals: head-and-shoulders portraits, one per AnimalId (src/lib/identity.ts).
// Each draws the animal only, as children of an <Svg viewBox="0 0 120 120">; ReaderArt adds the disc.
import type { ComponentType } from "react";
import type { AnimalId } from "../../lib/identity";
import Duckling from "./duckling";
import Fox from "./fox";
import Hippo from "./hippo";
import Koala from "./koala";
import Lamb from "./lamb";
import Llama from "./llama";
import Otter from "./otter";
import Panda from "./panda";
import Puffin from "./puffin";
import Robin from "./robin";
import Seal from "./seal";
import Turtle from "./turtle";

export const READERS: Record<AnimalId, ComponentType> = {
  otter: Otter, panda: Panda, koala: Koala, llama: Llama, robin: Robin, turtle: Turtle,
  puffin: Puffin, fox: Fox, hippo: Hippo, seal: Seal, duckling: Duckling, lamb: Lamb,
};
