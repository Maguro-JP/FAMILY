/** Doors: their sprites (closed and open) and where they stand in each room. */
import type { Sprite, Texture } from "pixi.js";
import { sprite } from "./art";
import { tex } from "./textures";

export interface Door {
  sprite: Sprite;
  closed: Texture;
  open: Texture;
  /** Where people stand when they use it. */
  foot: { x: number; y: number };
  openFor: number;
}

export const HOME_ROOMS = ["bedroom", "kids", "study", "living", "kitchen", "garden"];
/** Where the door sits along each room's back wall (fraction of the width), chosen to miss the furniture. */
export const DOOR_AT: Record<string, number> = { bedroom: 0.76, kids: 0.76, study: 0.76, living: 0.86, kitchen: 0.35, garden: 0.05 };

/** The front door (玄関) is in the living room, which every home has. */
export const ENTRANCE_ROOM = "living";
export const ENTRANCE_AT = 0.43;

type Pair = { closed: Texture; open: Texture };
const drawn = new Map<string, Pair>();
/** Each kind of door is drawn once and shared. */
function once(kind: string, make: () => Pair): Pair {
  const pair = drawn.get(kind) ?? make();
  drawn.set(kind, pair);
  return pair;
}

export const entranceTextures = () => once("entrance", drawEntrance);
export const doorTextures = (gate: boolean) => once(gate ? "gate" : "door", () => drawDoor(gate));

function drawEntrance(): Pair {
  const draw = (open: boolean) => sprite(16, 22, (px) => {
    px(1, 0, 14, 2, "#5a3a26"); // little roof over the door
    px(2, 2, 12, 17, "#5a3a26"); // frame
    if (open) {
      px(3, 3, 10, 16, "#f6e7b8"); // daylight outside
      px(3, 13, 10, 6, "#9fc6e0");
      px(3, 3, 3, 16, "#c8412c"); // door swung open
      px(3, 3, 1, 16, "#e8604a");
    } else {
      px(3, 3, 10, 16, "#c8412c");
      px(5, 5, 6, 4, "#9fd0ee"); // small window
      px(5, 5, 6, 1, "#ffffff");
      px(4, 11, 8, 1, "#a8321f");
      px(11, 12, 1, 2, "#f2c14e"); // handle
    }
    px(0, 19, 16, 3, "#7d8f5a"); // door mat
    px(1, 20, 2, 1, "#2c2c2c"); // shoes on the mat
    px(4, 20, 2, 1, "#2c2c2c");
  });
  return { closed: tex(draw(false)), open: tex(draw(true)) };
}

function drawDoor(gate: boolean): Pair {
  if (gate) {
    const draw = (open: boolean) => sprite(10, 12, (px) => {
      px(0, 0, 1, 12, "#e0d8c6");
      px(9, 0, 1, 12, "#e0d8c6");
      if (open) {
        px(1, 2, 2, 9, "#f4efe4");
      } else {
        for (let x = 1; x < 9; x += 2) px(x, 2, 1, 10, "#f4efe4");
        px(1, 4, 8, 1, "#f4efe4");
        px(1, 9, 8, 1, "#f4efe4");
      }
    }, false);
    return { closed: tex(draw(false)), open: tex(draw(true)) };
  }
  const draw = (open: boolean) => sprite(10, 17, (px) => {
    px(0, 0, 10, 17, "#7a5236"); // frame
    if (open) {
      px(1, 1, 8, 16, "#2a2230"); // dark hallway behind
      px(1, 12, 8, 5, "#3a3040");
      px(1, 1, 2, 16, "#b9875a"); // door swung inward
      px(1, 1, 1, 16, "#d4a372");
    } else {
      px(1, 1, 8, 16, "#b9875a");
      px(2, 2, 6, 6, "#c99566");
      px(2, 10, 6, 6, "#c99566");
      px(2, 2, 6, 1, "#d4a372");
      px(2, 10, 6, 1, "#d4a372");
      px(7, 9, 1, 1, "#f2c14e"); // knob
    }
  });
  return { closed: tex(draw(false)), open: tex(draw(true)) };
}
