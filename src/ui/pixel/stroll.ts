/** Small moves of people who have arrived in town: strolling in the park, going from shelf to shelf in the shop. */
import type { ActionId } from "../../sim/types";

/** View pixels per second; people out for pleasure do not hurry. */
export const STROLL_SPEED = 13;
const PARK_LEG = 6.5;
const SHELF_LEG = 5;
const LOOKING = 3.4;
const SHELVES = [-9, 0, 9, 0];
const MARGIN = 7;

export const strolls = (action: ActionId, area: string) => (action === "walk" && area === "park") || (action === "shop" && area === "shop");

/** Where they are heading. `clock` is in seconds; `seed` (0 to 1) keeps strollers out of step. Shoppers move on together, so nobody covers another. */
export function strollTo(area: string, clock: number, seed: number, x: number, place: { x: number; w: number }): number {
  const left = place.x + MARGIN;
  const right = place.x + place.w - MARGIN;
  if (area === "park") return (Math.floor(clock / PARK_LEG + seed * 2) % 2 === 0) ? left : right;
  return Math.min(right, Math.max(left, x + SHELVES[Math.floor(clock / SHELF_LEG) % 4]));
}

/** Whether a shopper is looking at the goods, with their back to us, rather than showing what they bought. */
export const looksAtGoods = (clock: number) => clock % SHELF_LEG < LOOKING;
