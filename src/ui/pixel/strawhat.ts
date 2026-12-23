/** Straw hats against the summer sun, for children and the old. */
import type { Sprite } from "pixi.js";
import type { World } from "../../sim/types";
import { seasonOf } from "../../sim/lifecycle";
import { tone } from "./art";
import { built } from "./builder";

const STRAW = "#e8c274";
const RIBBONS = ["#e8452c", "#3f6fa8"];
const [WIDE, HIGH, BRIM] = [24, 13, 10.4]; // the brim's middle is BRIM below the top
const made = new Map<string, HTMLCanvasElement>();

/** A straw hat; the ribbon is always the same colour for the same id. */
export function strawHat(id: string): HTMLCanvasElement {
  const ribbon = RIBBONS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % RIBBONS.length];
  let image = made.get(ribbon);
  if (!image) {
    const dark = tone(STRAW, -0.2);
    image = built(WIDE, HIGH, (px) => {
      px.round(0.4, BRIM - 1.6, WIDE - 0.8, 3.2, 1.6, STRAW);
      px.line([[3, BRIM + 0.6], [12, BRIM + 0.9], [21, BRIM + 0.6]], 0.35, dark);
      px.round(5, 0.4, WIDE - 10, BRIM - 0.6, 5, STRAW);
      for (const y of [2.8, 4.8]) px.line([[7.4, y + 0.3], [12, y], [16.6, y + 0.3]], 0.35, dark);
      px.round(5, BRIM - 3.6, WIDE - 10, 2.4, 0.3, ribbon);
    });
    made.set(ribbon, image);
  }
  return image;
}

/** Hats are worn on fine summer days. */
export function hatsOut(world: World): boolean {
  const hour = (world.minutes % 1440) / 60;
  return seasonOf(world.minutes) === "夏" && world.weather === "晴れ" && hour >= 8 && hour < 17;
}
export const wearsHat = (age: number): boolean => (age >= 3 && age < 13) || age >= 65;

/** Puts the hat on a standing person, covering the hair above the brim; a high bun still shows over it. */
export function putOn(hat: Sprite, brow: { x: number; up: number; crown: number; wide: number }, person: Sprite): void {
  const side = person.scale.x < 0 ? -1 : 1;
  const across = (brow.wide * 2.05) / WIDE;
  hat.scale.set(across * side, Math.min(across * 1.2, Math.max(across, (brow.crown + 0.6) / BRIM)));
  hat.position.set(person.x + brow.x * side, person.y - brow.up);
}
/** The point of the picture that `putOn` places on the brow. */
export const HAT_ANCHOR = BRIM / HIGH;
