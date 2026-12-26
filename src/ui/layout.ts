/**
 * Where things are on the home-and-town map, in percent: rooms, places and people.
 * Drawing lives in src/ui/pixel.
 */
import type { ActionId, Member, PlaceId, RoomId, World } from "../sim/types";
import { placeOf } from "../sim/world";

/** Part of the day, used for light and sky colours. */
export function dayPhase(minutes: number): "dawn" | "day" | "dusk" | "night" {
  const hour = Math.floor((minutes % 1440) / 60);
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

type Area = { x: number; y: number; w: number; h: number };
type HomeRoom = Exclude<RoomId, "outside">;
type AreaId = HomeRoom | PlaceId;

const UPSTAIRS: HomeRoom[] = ["bedroom", "kids", "study"];
const DOWNSTAIRS: HomeRoom[] = ["living", "kitchen", "garden"];
const PLACES: PlaceId[] = ["school", "office", "shop", "park", "cafe", "away"];

/** Vertical bands in percent: the town along the top (under the sky), the road, then the home. */
export const TOWN_BAND = { y: 0, h: 34 };
export const ROAD_BAND = { y: 34, h: 4 };
export const HOME_TOP = 38;
const HOME_ROW_H = 31;

/** Layout in percent: the town on top, the home's own rooms below (they change with the home). */
export function areasFor(world: World): Partial<Record<AreaId, Area>> {
  const out: Partial<Record<AreaId, Area>> = {};
  const rows = [UPSTAIRS, DOWNSTAIRS].map((row) => row.filter((r) => world.home.rooms.includes(r)));
  rows.forEach((row, i) => {
    const total = row.reduce((sum, r) => sum + (r === "living" ? 2 : 1), 0);
    let x = 0;
    for (const r of row) {
      const w = (100 * (r === "living" ? 2 : 1)) / total;
      out[r] = { x, y: HOME_TOP + i * HOME_ROW_H, w, h: HOME_ROW_H };
      x += w;
    }
  });
  PLACES.forEach((p, i) => (out[p] = { x: (100 / 6) * i, y: TOWN_BAND.y, w: 100 / 6, h: TOWN_BAND.h }));
  return out;
}

/** Where in a room each action happens (0..1 across the room), so people walk to the bed, table or TV. */
const SPOT: Partial<Record<ActionId, number>> = { sleep: 0.2, rest: 0.2, eat: 0.3, cook: 0.15, tv: 0.75, hobby: 0.45, garden: 0.35, splash: 0.74, snowman: 0.74 };
/** A person with a little air around them, in percent of the map (about 19 of 384 pixels). */
const PERSON_WIDTH = 5;
const WANDERS: ActionId[] = ["idle", "clean", "play", "walk", "talk"];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

/** Position of each member on the map, in percent of the map box. */
export function layout(world: World): Map<string, { x: number; y: number; area: AreaId }> {
  const areas = areasFor(world);
  const out = new Map<string, { x: number; y: number; area: AreaId }>();
  const groups = new Map<AreaId, Member[]>();
  for (const m of world.members) {
    const room = m.room as HomeRoom;
    const area: AreaId = placeOf(m) ?? (areas[room] ? room : "living");
    groups.set(area, [...(groups.get(area) ?? []), m]);
  }
  for (const [area, people] of groups) {
    const box = areas[area]!;
    // Far enough apart that nobody covers a neighbour, but never wider than the place itself.
    const gap = Math.min(0.8 / Math.max(1, people.length - 1), Math.max(0.16, PERSON_WIDTH / box.w));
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
