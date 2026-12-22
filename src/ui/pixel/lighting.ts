/**
 * Light over the home and the road, painted once per change into a transparent canvas:
 * sun patches by day, warm tint at dawn and dusk, dark rooms and lamplight at night.
 */
import { VIEW_H, VIEW_W, wallHeight, WINDOW_AT, type Rect } from "./scenery";

/** Something that gives light in a room. */
export interface Lamp {
  x: number;
  y: number;
  radius: number;
  /** "r,g,b" of the light it casts. */
  color: string;
}

const WARM = "255,206,130";
const SCREEN = "150,200,255";
const FLAME = "255,150,80";

/** The lamps of a room, by what is going on in it. `busy` holds the actions people there are doing. */
export function lampsIn(room: string, r: Rect, busy: string[]): Lamp[] {
  const floor = r.y + wallHeight(r);
  const at = (frac: number, y: number, radius: number, color = WARM): Lamp => ({ x: r.x + r.w * frac, y, radius, color });
  const awake = busy.some((a) => a !== "sleep" && a !== "rest");
  const asleep = busy.some((a) => a === "sleep" || a === "rest");
  const out: Lamp[] = [];
  if (awake) out.push(at(0.5, r.y + 6, Math.max(56, Math.min(92, r.w * 0.55))));
  if (room === "living" && awake) out.push(at(0.03, floor - 14, 46));
  if (room === "living" && busy.includes("tv")) out.push(at(0.72, floor + 2, 40, SCREEN));
  if (room === "kitchen" && busy.includes("cook")) out.push(at(0.12, floor - 8, 26, FLAME));
  if ((room === "bedroom" || room === "kids") && asleep) out.push(at(room === "kids" ? 0.38 : 0.35, floor - 6, 24));
  return out;
}

export interface LightInput {
  phase: "dawn" | "day" | "dusk" | "night";
  overcast: boolean;
  rooms: { id: string; rect: Rect; lamps: Lamp[] }[];
  road: Rect;
  lampXs: number[];
}

export function paintLighting({ phase, overcast, rooms, road, lampXs }: LightInput): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext("2d")!;
  const indoor = rooms.filter((r) => r.id !== "garden");
  if (phase !== "night") {
    if (overcast) {
      ctx.fillStyle = "rgba(42,51,64,0.16)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else {
      const color = phase === "day" ? "255,246,205" : phase === "dusk" ? "255,150,80" : "255,205,150";
      for (const { rect: r } of indoor) {
        // The window's light falls on the floor as a slanted patch.
        const wx = r.x + Math.round(r.w * WINDOW_AT);
        const top = r.y + wallHeight(r);
        for (let i = 0; i < 20; i++) {
          ctx.fillStyle = `rgba(${color},${(0.3 * (1 - i / 24)).toFixed(3)})`;
          const x = wx + (phase === "dusk" ? -i * 0.6 : i * 0.6);
          ctx.fillRect(Math.round(x), top + i, 7, 1);
          ctx.fillRect(Math.round(x) + 9, top + i, 7, 1);
        }
      }
    }
    if (phase !== "day") {
      ctx.fillStyle = phase === "dusk" ? "rgba(232,96,44,0.13)" : "rgba(244,160,112,0.12)";
      ctx.fillRect(0, road.y - 10, VIEW_W, VIEW_H);
    }
    // At dusk the lamps go on where people are, and the corners start to dim.
    if (phase === "dusk") for (const { rect, lamps } of indoor) if (lamps.length) paintLamplight(ctx, rect, lamps, "38,22,48", 0.24);
    return canvas;
  }
  for (const { rect: r, lamps, id } of rooms) {
    if (id === "garden") {
      ctx.fillStyle = "rgba(11,16,48,0.5)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      continue;
    }
    paintLamplight(ctx, r, lamps, "9,14,52", lamps.length ? 0.44 : 0.62);
    if (!lamps.length && !overcast) {
      // Moonlight through the window, slanting over the floor.
      const wx = r.x + Math.round(r.w * WINDOW_AT);
      const top = r.y + wallHeight(r);
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = `rgba(150,180,255,${(0.26 * (1 - i / 34)).toFixed(3)})`;
        ctx.fillRect(Math.round(wx - i * 0.7), top + i, 7, 1);
        ctx.fillRect(Math.round(wx - i * 0.7) + 9, top + i, 7, 1);
      }
    }
  }
  ctx.fillStyle = "rgba(11,16,48,0.5)";
  ctx.fillRect(0, road.y, VIEW_W, road.h);
  for (const x of lampXs) {
    const glow = ctx.createRadialGradient(x, road.y - 28, 1, x, road.y - 24, 26);
    glow.addColorStop(0, "rgba(255,226,150,0.7)");
    glow.addColorStop(0.25, "rgba(255,212,138,0.25)");
    glow.addColorStop(1, "rgba(255,212,138,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 28, road.y - 54, 56, 54 + road.h);
  }
  return canvas;
}

/** Steps of brightness around a lamp, from its middle outward: rings of pixels, not a smooth fade. */
const RINGS = [1, 0.8, 0.55, 0.28, 0];
const DOT = 2;

/** Covers a room in the dark and lifts it around each lamp. */
function paintLamplight(ctx: CanvasRenderingContext2D, r: Rect, lamps: Lamp[], dark: string, depth: number): void {
  for (let y = r.y; y < r.y + r.h; y += DOT)
    for (let x = r.x; x < r.x + r.w; x += DOT) {
      let level = 0;
      let color = WARM;
      for (const l of lamps) {
        // Light spreads wider than it falls.
        const far = Math.hypot((x - l.x) * 0.8, y - l.y) / l.radius;
        const ring = RINGS[Math.min(RINGS.length - 1, Math.floor(far * RINGS.length))];
        if (ring > level) [level, color] = [ring, l.color];
      }
      const w = Math.min(DOT, r.x + r.w - x);
      const h = Math.min(DOT, r.y + r.h - y);
      if (level < 1) {
        ctx.fillStyle = `rgba(${dark},${(depth * (1 - level)).toFixed(3)})`;
        ctx.fillRect(x, y, w, h);
      }
      if (level > 0) {
        ctx.fillStyle = `rgba(${color},${(0.17 * level).toFixed(3)})`;
        ctx.fillRect(x, y, w, h);
      }
    }
}
