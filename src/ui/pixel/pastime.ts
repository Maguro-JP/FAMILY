/** What people with nothing to do turn to in the living room, and how those at the television laugh together. */
import type { Rect } from "../layout";
import { across, living, LOOK_OUT } from "./plan";

export type Pastime = "window" | "books" | "plant" | "none";
export interface Spot { kind: Pastime; x: number; depth: number }

const LEG = 14;
const LAUGH_EVERY = 13;
const LAUGH = 1.2;

/** The n-th idle person's pastime at this moment (`clock` in seconds). Everyone moves on together, so no two share one. */
export function pastimeOf(n: number, clock: number, r: Rect): Spot {
  const spots: Spot[] = [
    { kind: "window", x: r.x + LOOK_OUT, depth: 10 },
    { kind: "plant", x: across(r, living.plant[0]) - 18, depth: living.plant[1] - 3 },
    { kind: "books", x: r.x + living.shelf[0], depth: 10 },
  ];
  const i = (Math.floor(clock / LEG) + n) % (spots.length + 1);
  return n <= spots.length && spots[i] ? spots[i] : { kind: "none", x: 0, depth: 0 };
}

/** Whether something funny is on: 0 when not, otherwise how high the laughing lifts the shoulders (0 to 1). */
export function laughAt(clock: number): number {
  const t = clock % LAUGH_EVERY;
  return t < LAUGH ? Math.abs(Math.sin(t * 13)) : 0;
}
