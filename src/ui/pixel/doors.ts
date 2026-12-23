/** Doors: their sprites (closed and open) and where they stand in each room. */
import type { Sprite, Texture } from "pixi.js";
import { built } from "./builder";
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
  const draw = (open: boolean) => built(16, 22, (px) => {
    px.round(2, 2, 12, 17, 0.6, "#5a3a26"); // frame
    if (open) {
      px.fade(3, 3, 10, 16, ["#fff3cf", "#f6e7b8"]); // daylight outside
      px.fade(3, 13, 10, 6, ["#b9dcef", "#8fbcd9"]);
      px.shape([[3, 3], [6.4, 4], [6.4, 18.2], [3, 19]], "#c8412c"); // door swung open
      px.shape([[3, 3], [3.8, 3.2], [3.8, 18.8], [3, 19]], "#e8604a");
    } else {
      px(3, 3, 10, 16, "#c8412c");
      px.round(4.2, 10.4, 7.6, 7, 0.6, "#a8321f");
      px.round(4.6, 10.9, 6.8, 6, 0.5, "#d2513b");
      px.pane(5, 4.8, 6, 4); // small window
      px.round(11.5, 10.6, 0.8, 2.4, 0.4, "#f2c14e"); // handle
    }
    px.shape([[1.4, 0], [14.6, 0], [15.6, 2.4], [0.4, 2.4]], "#6b4630"); // little roof over the door
    px.round(0, 19, 16, 3, 1, "#7d8f5a"); // door mat
    for (const x of [1.4, 4]) px.round(x, 20, 1.8, 1, 0.5, "#2c2c2c"); // shoes on the mat
  });
  return { closed: tex(draw(false)), open: tex(draw(true)) };
}

function drawDoor(gate: boolean): Pair {
  if (gate) {
    const draw = (open: boolean) => built(10, 12, (px) => {
      if (open) {
        px.shape([[0.8, 2], [3, 3], [3, 11.4], [0.8, 12]], "#f4efe4");
      } else {
        for (let x = 1.2; x < 8.4; x += 1.6) px.shape([[x, 2.8], [x + 0.55, 2], [x + 1.1, 2.8], [x + 1.1, 12], [x, 12]], "#f4efe4");
        for (const y of [4.4, 9]) px(1, y, 8, 0.9, "#d8cfba");
      }
      for (const x of [0, 9]) px.round(x, 0, 1, 12, 0.5, "#e0d8c6");
    });
    return { closed: tex(draw(false)), open: tex(draw(true)) };
  }
  const draw = (open: boolean) => built(10, 17, (px) => {
    px.round(0, 0, 10, 17, 0.6, "#7a5236"); // frame
    if (open) {
      px.fade(1, 1, 8, 16, ["#2a2230", "#4a4050"]); // dark hallway behind
      px.shape([[1, 1], [3.4, 1.8], [3.4, 16.2], [1, 17]], "#b9875a"); // door swung inward
      px.shape([[1, 1], [1.7, 1.2], [1.7, 16.8], [1, 17]], "#d4a372");
    } else {
      px(1, 1, 8, 16, "#b9875a");
      for (const y of [2, 9.8]) {
        px.round(2, y, 6, 6.2, 0.6, "#a3744a");
        px.round(2.4, y + 0.5, 5.2, 5.4, 0.5, "#c99566");
      }
      px.disc(8, 9, 0.6, "#f2c14e"); // knob
    }
  });
  return { closed: tex(draw(false)), open: tex(draw(true)) };
}
