/** Where people can stand and walk inside a room: around the furniture and clear of each other. */
import type { Rect } from "../layout";
import { isTown, type Waypoint } from "./route";

type Point = { x: number; y: number };

/** The part of the floor a piece of furniture takes up. */
export interface Block {
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Something tall: between here and `top` it stands in front of whoever is behind it, up to the face. */
  hides?: number;
}

export interface Floor {
  /** Where feet can be. */
  area: Rect;
  blocks: Block[];
}

/** Size of the squares the way is searched on, in pixels. */
const CELL = 4;
/** People this far apart across do not cover each other. In depth it takes more, as they are taller than wide. */
const APART = 15;
const DEPTH = 0.6;

const free = (f: Floor, p: Point) => !f.blocks.some((b) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function squares(f: Floor): Point[] {
  const out: Point[] = [];
  for (let y = f.area.y; y <= f.area.y + f.area.h; y += CELL) for (let x = f.area.x; x <= f.area.x + f.area.w; x += CELL) out.push({ x, y });
  return out.filter((p) => free(f, p));
}

/** How far someone at `p` is from covering, or being covered by, the nearest other person. */
export function room(p: Point, others: Point[]): number {
  return Math.min(APART, ...others.map((o) => Math.max(Math.abs(p.x - o.x), Math.abs(p.y - o.y) * DEPTH)));
}

const seen = (f: Floor, p: Point) => !f.blocks.some((b) => p.x > b.left + 3 && p.x < b.right - 3 && p.y > (b.hides ?? b.top) && p.y <= b.top);

/** The free spot nearest to `want` that covers nobody and has nothing tall in front; in a packed room, the least crowded one. */
export function standAt(want: Point, others: Point[], f: Floor): Point {
  const all = free(f, want) ? [want, ...squares(f)] : squares(f);
  const open = all.filter((p) => seen(f, p));
  const spots = open.length ? open : all;
  if (!spots.length) return want;
  return spots.reduce((best, p) => {
    const gain = room(p, others) - room(best, others);
    return gain > 0 || (gain === 0 && distance(p, want) < distance(best, want)) ? p : best;
  });
}

/** Whether the straight line from `a` to `b` misses the furniture (its edges may be touched). */
function clear(f: Floor, a: Point, b: Point): boolean {
  return !f.blocks.some((k) => {
    let enter = 0;
    let leave = 1;
    for (const [from, to, low, high] of [[a.x, b.x, k.left, k.right], [a.y, b.y, k.top, k.bottom]]) {
      const d = to - from;
      if (d === 0) {
        if (from <= low || from >= high) return false;
        continue;
      }
      const t = [(low - from) / d, (high - from) / d];
      enter = Math.max(enter, Math.min(...t));
      leave = Math.min(leave, Math.max(...t));
    }
    return leave - enter > 1e-9;
  });
}

/**
 * The corners to walk by from `from` to `to` without crossing furniture. Seats may lie inside it.
 * Between a door and the open floor people walk straight out, or they would pass behind what stands against the wall.
 */
export function wayAround(from: Point, to: Point, f: Floor): Point[] {
  if (Math.abs(to.x - from.x) < 2) return corners(from, to, f);
  const off = (p: Point): Point[] => (p.y < f.area.y ? [{ x: p.x, y: f.area.y }] : []);
  const [out, back] = [off(from), off(to)];
  return [...out, ...corners(out[0] ?? from, back[0] ?? to, f), ...back];
}

function corners(from: Point, to: Point, f: Floor): Point[] {
  if (distance(from, to) < 1 || clear(f, from, to)) return [];
  const spots = squares(f);
  if (!spots.length) return [];
  const nearest = (p: Point) => spots.reduce((a, b) => (distance(b, p) < distance(a, p) ? b : a));
  const start = nearest(from);
  const goal = nearest(to);
  const cost = new Map<Point, number>([[start, 0]]);
  const back = new Map<Point, Point>();
  const open = new Set([start]);
  while (open.size) {
    let at = start;
    let least = Infinity;
    for (const p of open) if (cost.get(p)! < least) [at, least] = [p, cost.get(p)!];
    if (at === goal) break;
    open.delete(at);
    for (const p of spots) {
      const step = distance(at, p);
      if (step === 0 || step > CELL * 1.5 || !clear(f, at, p) || least + step >= (cost.get(p) ?? Infinity)) continue;
      cost.set(p, least + step);
      back.set(p, at);
      open.add(p);
    }
  }
  if (goal !== start && !back.has(goal)) return []; // walled in by furniture: walk straight
  const steps = [goal];
  while (back.has(steps[0])) steps.unshift(back.get(steps[0])!);
  // Keep only the corners.
  const turns = [steps[0]];
  for (let i = 1; i < steps.length; i++) if (i === steps.length - 1 || !clear(f, turns[turns.length - 1], steps[i + 1])) turns.push(steps[i]);
  return turns;
}

/** Adds the corners around furniture to every stretch of a walk that is inside the home. */
export function aroundFurniture(at: Point, here: string, path: Waypoint[], floors: Map<string, Floor>): Waypoint[] {
  const out: Waypoint[] = [];
  let from = at;
  let place = here;
  for (const next of path) {
    const f = isTown(place) ? undefined : floors.get(place);
    if (next.jump) place = next.place ?? place;
    else if (f) out.push(...wayAround(from, next, f));
    out.push(next);
    from = next;
  }
  return out;
}
