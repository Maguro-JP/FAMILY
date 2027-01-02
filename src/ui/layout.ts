/**
 * Where things are in the picture of the home and the town, in scene pixels: rooms, places and people.
 * Drawing lives in src/ui/pixel.
 */
import type { ActionId, Member, PlaceId, RoomId, World } from "../sim/types";
import { placeOf } from "../sim/world";

export type Rect = { x: number; y: number; w: number; h: number };
export type HomeRoom = Exclude<RoomId, "outside">;
export type AreaId = HomeRoom | PlaceId;

/** Part of the day, used for light and sky colours. */
export function dayPhase(minutes: number): "dawn" | "day" | "dusk" | "night" {
  const hour = Math.floor((minutes % 1440) / 60);
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export const VIEW_W = 384;
export const VIEW_H = 292;

const UPSTAIRS: HomeRoom[] = ["bedroom", "kids", "study"];
const DOWNSTAIRS: HomeRoom[] = ["living", "kitchen"];
const PLACES: PlaceId[] = ["school", "office", "shop", "park", "cafe", "away"];

/** The town along the top, under the sky, and the road in front of the house. */
export const TOWN: Rect = { x: 0, y: 20, w: VIEW_W, h: 75 };
export const ROAD: Rect = { x: 0, y: 95, w: VIEW_W, h: 9 };
/** The house, cut open: the roof, two floors between walls, and the ground under them. */
export const ROOF: Rect = { x: 0, y: 104, w: 304, h: 18 };
export const WALL = 4;
const STOREY = 80;
export const FLOORS = [122, 206];
export const HOUSE: Rect = { x: 4, y: 122, w: 296, h: 170 };
/** The garden, or for a flat the front of the building next door. */
export const YARD: Rect = { x: 300, y: 104, w: 84, h: 188 };
/** Height of the back wall indoors, and of the fence behind the lawn. */
export const WALL_H = 44;
export const FENCE_H = 22;

const INSIDE = HOUSE.w - WALL * 2;
const PARTITION = 3;
/** How much of the ground floor the living room takes. */
const LIVING = 0.62;

/** Rooms side by side between the outer walls, with thin walls in between. */
function side(rooms: HomeRoom[], y: number, shares: number[]): [HomeRoom, Rect][] {
  const free = INSIDE - PARTITION * (shares.length - 1);
  let x = HOUSE.x + WALL;
  return rooms.map((room, i) => {
    // The last one takes what rounding has left, up to the outer wall.
    const w = i < shares.length - 1 ? Math.round(free * shares[i]) : HOUSE.x + HOUSE.w - WALL - x;
    const box: Rect = { x, y, w, h: STOREY };
    x += w + PARTITION;
    return [room, box];
  });
}

/** The places in town, and the home's own rooms below (they change with the home). */
export function areasFor(world: World): Partial<Record<AreaId, Rect>> {
  const has = (r: HomeRoom) => world.home.rooms.includes(r);
  const up = UPSTAIRS.filter(has);
  const down = DOWNSTAIRS.filter(has);
  const out: Partial<Record<AreaId, Rect>> = Object.fromEntries([
    // A bedroom with nothing beside it ends above the wall between living room and kitchen.
    ...side(up, FLOORS[0], up.length === 1 ? [LIVING, 1 - LIVING] : up.map(() => 1 / up.length)),
    ...side(down, FLOORS[1], down.length === 1 ? [1] : [LIVING, 1 - LIVING]),
  ]);
  if (has("garden")) out.garden = { ...YARD };
  PLACES.forEach((p, i) => (out[p] = { x: 64 * i, y: TOWN.y, w: 64, h: TOWN.h }));
  return out;
}

/** The part of the upper floor that belongs to the neighbours, when the family has only one room there. */
export function nextDoor(world: World): Rect | null {
  const only = UPSTAIRS.filter((r) => world.home.rooms.includes(r));
  const box = only.length === 1 ? areasFor(world)[only[0]] : undefined;
  if (!box) return null;
  const x = box.x + box.w + PARTITION;
  return { x, y: box.y, w: HOUSE.x + HOUSE.w - WALL - x, h: box.h };
}

/** Where the floor, or the lawn, begins: people stand below it. */
export const floorOf = (area: string, r: Rect): number => r.y + (area === "garden" ? FENCE_H : WALL_H);

/** Where in a room each action happens (0..1 across the room), so people walk to the bed, table or TV. */
const SPOT: Partial<Record<ActionId, number>> = { sleep: 0.2, rest: 0.2, eat: 0.3, cook: 0.15, help: 0.3, tv: 0.6, hobby: 0.45, garden: 0.35, splash: 0.74, snowman: 0.74 };
/** A person with a little air around them. People at home are drawn larger than those far away in town. */
const PERSON = 19;
export const AT_HOME = 1.18;
const WANDERS: ActionId[] = ["idle", "clean", "play", "walk", "talk"];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

/** Position of each member in the picture. */
export function layout(world: World): Map<string, { x: number; y: number; area: AreaId }> {
  const areas = areasFor(world);
  const out = new Map<string, { x: number; y: number; area: AreaId }>();
  const groups = new Map<AreaId, Member[]>();
  for (const m of world.members) {
    const room = m.room as HomeRoom;
    const place = placeOf(m);
    const area: AreaId = place ?? (areas[room] ? room : "living");
    groups.set(area, [...(groups.get(area) ?? []), m]);
  }
  for (const [area, people] of groups) {
    const box = areas[area]!;
    const person = (PLACES as AreaId[]).includes(area) ? PERSON : PERSON * AT_HOME;
    // Far enough apart that nobody covers a neighbour, but never wider than the place itself.
    const gap = Math.min(0.8 / Math.max(1, people.length - 1), Math.max(0.16, person / box.w));
    const spots = people.map((m, i) => {
      const slot = (i - (people.length - 1) / 2) * gap;
      // Wandering actions drift every few minutes, so the family keeps moving around. A talk stays where it began.
      const drift = WANDERS.includes(m.action) ? (hash(m.action === "talk" ? [m.id, m.partnerId].sort().join() : `${m.id}:${Math.floor(world.minutes / 4)}`) - 0.5) * 0.5 : 0;
      // A group is centred on its spot, moved inward when it would not fit.
      const half = (gap * (people.length - 1)) / 2;
      const base = Math.min(0.9 - half, Math.max(0.1 + half, (SPOT[m.action] ?? 0.5) + (people.length > 1 && gap * people.length > 0.6 ? 0 : drift)));
      return { id: m.id, frac: Math.min(0.9, Math.max(0.1, base + slot)) };
    });
    // Each one's own spot and drift can bring neighbours together again, so part them last.
    spots.sort((a, b) => a.frac - b.frac);
    for (let i = 1; i < spots.length; i++) spots[i].frac = Math.max(spots[i].frac, spots[i - 1].frac + gap);
    for (let i = spots.length - 1, limit = 0.9; i >= 0; i--, limit -= gap) spots[i].frac = Math.min(spots[i].frac, limit);
    for (const s of spots) out.set(s.id, { x: box.x + box.w * s.frac, y: box.y + box.h * 0.94, area });
  }
  return out;
}
