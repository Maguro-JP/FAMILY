/** Scarves for people outdoors in winter. */
import type { Sprite } from "pixi.js";
import { built } from "./builder";
import { tone } from "./art";

const SCARVES = ["#e8452c", "#f0a03c", "#3f8fc4", "#5b9a5f", "#f4ede0"];
const WIDE = 14;
const made = new Map<string, HTMLCanvasElement>();

/** The scarf of one person: always the same colour for the same id. */
export function scarfOf(id: string): HTMLCanvasElement {
  const color = SCARVES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % SCARVES.length];
  let image = made.get(color);
  if (!image) {
    const dark = tone(color, -0.22);
    image = built(WIDE, 11, (px) => {
      px.round(8.4, 2, 3, 8, 0.8, dark);
      for (const x of [9, 9.9, 10.8]) px.line([[x, 9.4], [x, 10.8]], 0.4, color);
      px.round(0.4, 0.2, WIDE - 0.8, 3.8, 1.9, color);
      px.line([[2, 2.4], [6, 3], [11, 2.6]], 0.4, dark);
    });
    made.set(color, image);
  }
  return image;
}

/** Puts the scarf around the neck of a standing person, whichever way the person faces. */
export function wrap(scarf: Sprite, neck: { x: number; up: number; wide: number }, person: Sprite): void {
  const side = person.scale.x < 0 ? -1 : 1;
  const size = neck.wide / WIDE;
  scarf.scale.set(size * side, size);
  scarf.position.set(person.x + neck.x * side, person.y - neck.up);
}
