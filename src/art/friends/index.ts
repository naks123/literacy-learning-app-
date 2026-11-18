// Tier zoo friends (one per avatars.json tier), drawn from each tier's `character`.
// Each draws on a 120 x 120 viewBox as SVG children; FriendArt adds the stacked shadow,
// or draws the same shapes flat in shadow paper for the silhouette.
import type { ComponentType } from "react";
import Bunny from "./bunny";
import Caterpillar from "./caterpillar";
import Cheetah from "./cheetah";
import Dragon from "./dragon";
import Owl from "./owl";
import Puppy from "./puppy";
import Raccoon from "./raccoon";
import Scribbler from "./scribbler";
import Squirrel from "./squirrel";

export const FRIENDS: Record<number, ComponentType> = {
  1: Scribbler, 2: Bunny, 3: Puppy, 4: Caterpillar, 5: Raccoon, 6: Squirrel, 7: Owl, 8: Dragon, 9: Cheetah,
};
