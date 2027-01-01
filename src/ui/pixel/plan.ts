/**
 * Where things stand in each room, in scene pixels. Drawing, seats, lamps, doors and pastimes all
 * read the same plan, so moving a piece of furniture moves everything that belongs to it.
 * Widths that occur: 177 (living room, or a bedroom alone upstairs), 142, 108 (kitchen), 94, and the garden's 84.
 */
import type { Rect } from "../layout";

/** A spot on the floor: how far from the left wall, and how far in front of the back wall. A negative distance counts from the right wall. */
export type Spot = [x: number, depth: number];

/** People use the floor from here on; what stands nearer to the wall is never in their way. */
export const FREE_FROM = 7;

/** From here on a room is wide enough for two beds side by side. */
const WIDE = 130;
export const isWide = (w: number): boolean => w >= WIDE;
/** Two beds side by side, or in a narrow room one behind the other. */
export const beds = (w: number): Spot[] => (isWide(w) ? [[27, 20], [w - 52, 20]] : [[25, 14], [26, 33]]);
/** Where futons are laid out for the night once every bed is taken. */
export const futons = (w: number): Spot[] => (isWide(w) ? [[25, 35], [Math.round(w / 2), 35], [w - 25, 35]] : [[-24, 21], [-24, 35]]);

export const living = {
  /** The bookshelf, or in a well-to-do home the fish. */
  shelf: [13, 4] as Spot,
  sofa: [52, 14] as Spot,
  table: [52, 31] as Spot,
  tv: [137, 5] as Spot,
  plant: [-10, 33] as Spot,
  /** The heated table of the winter, and where the fan stands in summer. */
  warm: [131, 34] as Spot,
  fan: [148, 31] as Spot,
};
export const kitchen = {
  stove: [12, 4] as Spot,
  sink: [37, 4] as Spot,
  fridge: [63, 4] as Spot,
  table: [46, 29] as Spot,
  chairs: [-13, 0, 13],
  /** How far in front of the wall the chairs stand. */
  chairDepth: 12,
};
export const bedroom = { nightstand: [59, 4] as Spot, dresser: [84, 5] as Spot, wardrobe: [90, 5] as Spot, lamp: [-36, 5] as Spot };
export const kids = { desk: [68, 5] as Spot, shelf: [99, 4] as Spot, toys: [[-13, 33], [-34, 34], [-54, 32]] as Spot[] };
export const study = { desk: [27, 5] as Spot, shelf: [57, 4] as Spot, chair: [58, 30] as Spot, plant: [12, 33] as Spot };
export const garden = {
  tree: [58, 62] as Spot,
  laundry: [30, 106] as Spot,
  kennel: [68, 98] as Spot,
  vegetables: [19, 128] as Spot,
  planter: [64, 128] as Spot,
  /** The paddling pool, the snowman or the leaves, by season. */
  season: [47, 161] as Spot,
};

/** The middle of each room's window. */
const WINDOW: Record<string, number> = { living: 76, bedroom: 34, kids: 30, study: 27, kitchen: 37 };
export const windowX = (room: string, r: Rect): number => r.x + (WINDOW[room] ?? r.w / 2);
/** Someone who looks out of the living room window stands at its free half, beside the sofa. */
export const LOOK_OUT = 90;

/** The middle of each room's door, chosen to miss the furniture. The garden has a gate in its fence. */
export const doorX = (room: string, r: Rect): number => (room === "garden" ? r.x + 16 : r.x + r.w - 15);
/** The front door (玄関) is in the living room, which every home has. */
export const entranceX = (r: Rect): number => r.x + 108;

/** A spot's place across the picture. */
export const across = (r: Rect, x: number): number => r.x + (x < 0 ? r.w + x : x);
