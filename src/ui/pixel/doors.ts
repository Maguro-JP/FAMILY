/** Doors: their pictures (closed and open) and the spot in front of each. Where they are is in plan.ts. */
import type { Sprite, Texture } from "pixi.js";
import type { HomeKind } from "../../sim/types";
import { HOME_STYLE } from "./homeStyle";
import { piece } from "./set";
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
/** The front door (玄関) is in the living room, which every home has. */
export const ENTRANCE_ROOM = "living";

/** The gate of the garden, the front door, or a door between rooms, in the colours of the home. */
export function doorTextures(which: "gate" | "entrance" | "door", kind: HomeKind): { closed: Texture; open: Texture } {
  const { wood, shell } = HOME_STYLE[kind];
  const name = which === "entrance" ? "front-door" : which;
  const colors = which === "gate" ? {} : which === "entrance" ? { wood: wood.wood, paint: shell.door } : { wood: wood.wood };
  return { closed: tex(piece(name, 0, colors)), open: tex(piece(`${name}-open`, 0, colors)) };
}
