/** Plans walks through doors and along the street, so nobody crosses a wall. */
import { ENTRANCE_ROOM } from "./doors";

/**
 * A point on a walk. `enter`: fade out here (through `door` if given).
 * `jump`: appear here at once (out of `door` if given) instead of walking; `place` is where that is.
 */
export interface Waypoint {
  x: number;
  y: number;
  enter?: boolean;
  jump?: boolean;
  door?: string;
  place?: string;
  /** The slow first step out of a doorway. */
  out?: boolean;
}

type Point = { x: number; y: number };

export interface Street {
  /** The spot in front of each door, by room, plus "entrance". */
  feet: Map<string, Point>;
  /** The pavement people walk on. */
  walkY: number;
  /** Where the front door meets the street. */
  gateY: number;
}

/** Outside, on the way between places. */
export const STREET = "street";

export function isTown(place: string): boolean {
  return ["school", "office", "shop", "park", "cafe", "away", STREET].includes(place);
}

/**
 * The walk from `at` (which is in `here`) to `target` (in `to`). Rooms are left and entered by their
 * doors; going out and coming home always passes the living room and the front door.
 */
export function planRoute(at: Point, here: string, to: string, target: Point, s: Street): Waypoint[] {
  if (!here || here === to) return [target];
  if (isTown(here) && isTown(to)) return [{ x: at.x, y: s.walkY }, { x: target.x, y: s.walkY }, target];
  const through = (from: string, into: string): Waypoint[] | null => {
    const a = s.feet.get(from);
    const b = s.feet.get(into);
    return a && b ? [{ ...a, enter: true, door: from }, { ...b, jump: true, door: into, place: into }] : null;
  };
  const front = s.feet.get("entrance");
  let steps: Waypoint[] | null = null;
  if (!isTown(here) && !isTown(to)) steps = through(here, to);
  else if (front && isTown(to)) {
    const inner = here === ENTRANCE_ROOM ? [] : through(here, ENTRANCE_ROOM);
    steps = inner && [
      ...inner,
      { ...front, enter: true, door: "entrance" },
      { x: front.x, y: s.gateY, jump: true, place: STREET },
      { x: front.x, y: s.walkY },
      { x: target.x, y: s.walkY },
    ];
  } else if (front) {
    const inner = to === ENTRANCE_ROOM ? [] : through(ENTRANCE_ROOM, to);
    steps = inner && [
      { x: at.x, y: s.walkY },
      { x: front.x, y: s.walkY },
      { x: front.x, y: s.gateY, enter: true },
      { ...front, jump: true, door: "entrance", place: ENTRANCE_ROOM },
      ...inner,
    ];
  }
  // No way through (the family has just moved house): simply appear there.
  return steps ? [...steps, target] : [{ ...target, jump: true, place: to }];
}

/** A new destination for someone already on their way. Halfway through a door, they come out first. */
export function reroute(at: Point, here: string, path: Waypoint[], fading: boolean, to: string, target: Point, s: Street): Waypoint[] {
  const [door, exit] = path;
  if (fading && door && exit?.jump) return [door, exit, ...planRoute(exit, exit.place ?? here, to, target, s)];
  return planRoute(at, here, to, target, s);
}
