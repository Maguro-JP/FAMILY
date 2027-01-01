/**
 * Light over the home and the street lamps, painted once per change into two sheets: `shade` is multiplied
 * over the scene (dusk and night, darker in the corners of a lamplit room), `shine` is added to it (the glow
 * around what gives light).
 */
import { floorOf, ROAD, ROOF, VIEW_H, VIEW_W, type Rect } from "../layout";
import { sizedCanvas } from "./art";
import { bedroom, isWide, kids, kitchen, living } from "./plan";
import { mix } from "./sky";
import { LAMP_UP } from "./town";

/** Something that gives light in a room. */
export interface Lamp {
  x: number;
  y: number;
  /** How far its light reaches. */
  radius: number;
  /** The light it casts, and the glow around it. */
  color: string;
  glow: string;
}

type Ctx = CanvasRenderingContext2D;
/** Canvas pixels to one scene pixel: light has soft edges, so few are enough. */
const SHARP = 2;
const BULB = { color: "#fff6e2", glow: "#ffd98c" };
const BEDSIDE = { color: "#ffe2ae", glow: "#ffc768" };
const SCREEN = { color: "#cfe2ff", glow: "#7fb2ff" };
const FLAME = { color: "#ffd9a8", glow: "#ff9a4a" };

/** The lamps of a room, by what is going on in it. `busy` holds the actions people there are doing. */
export function lampsIn(room: string, r: Rect, busy: string[]): Lamp[] {
  const floor = floorOf(room, r);
  const at = (x: number, y: number, radius: number, light = BULB): Lamp => ({ x: r.x + x, y, radius, ...light });
  const awake = busy.some((a) => a !== "sleep" && a !== "rest");
  const asleep = busy.some((a) => a === "sleep" || a === "rest");
  const out: Lamp[] = [];
  if (awake) out.push(at(r.w / 2, r.y + 5, Math.max(74, Math.min(112, r.w * 0.68))));
  if (room === "living" && busy.includes("tv")) out.push(at(living.tv[0], floor - 12, 46, SCREEN));
  if (room === "kitchen" && busy.includes("cook")) out.push(at(kitchen.stove[0], floor - 16, 30, FLAME));
  // A lamp burns beside the beds, and on the desk in the children's room.
  if (room === "bedroom" && asleep) out.push(at(bedroom.nightstand[0], floor - 14, 42, BEDSIDE));
  if (room === "kids" && asleep) out.push(at(isWide(r.w) ? kids.desk[0] - 12 : 52, floor - 20, 38, BEDSIDE));
  return out;
}

export interface LightInput {
  phase: "dawn" | "day" | "dusk" | "night";
  overcast: boolean;
  rooms: { id: string; rect: Rect; lamps: Lamp[] }[];
  /** The street lamps. */
  lampXs: number[];
  /** What else gives light outside at night, such as the neighbours' window. */
  outside: { x: number; y: number; radius: number }[];
}

/** What is left of the daylight, outdoors around the house and in its rooms. */
const DAYLIGHT = {
  dawn: { yard: "#ffe3d6", room: "#fff0e6" },
  day: { yard: "#ffffff", room: "#ffffff" },
  dusk: { yard: "#e9ae97", room: "#efc3ae" },
  night: { yard: "#56639f", room: "#525e96" },
};
/** The corners of a room with the lamps on. */
const CORNER = { dawn: "#fff0e6", day: "#ffffff", dusk: "#dcae9c", night: "#9a8087" };

const channels = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** A round light that fades outwards. */
function halo(g: Ctx, x: number, y: number, radius: number, color: string, strong: number): void {
  const glow = g.createRadialGradient(x, y, 0, x, y, radius);
  const rgb = channels(color).join(",");
  for (const [at, part] of [[0, 1], [0.16, 0.5], [0.45, 0.16], [1, 0]]) glow.addColorStop(at, `rgba(${rgb},${strong * part})`);
  g.fillStyle = glow;
  g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function paintLighting({ phase, overcast, rooms, lampXs, outside }: LightInput): { shade: HTMLCanvasElement; shine: HTMLCanvasElement } {
  const shade = sizedCanvas(VIEW_W, VIEW_H, SHARP, () => {});
  const shine = sizedCanvas(VIEW_W, VIEW_H, SHARP, () => {});
  const dark = shade.getContext("2d")!;
  const light = shine.getContext("2d")!;
  const evening = phase === "dusk" || phase === "night";
  // Under clouds the day is greyer; the night is dark either way.
  const dull = (color: string, part: number) => (overcast && phase !== "night" ? mix(color, "#b4c0cc", part) : color);
  dark.fillStyle = dull(DAYLIGHT[phase].yard, 0.6);
  dark.fillRect(0, ROOF.y, VIEW_W, VIEW_H - ROOF.y);
  for (const { id, rect: r, lamps } of rooms) {
    if (id === "garden") continue;
    const lit = evening ? lamps : [];
    const awake = lit.some((l) => l.color === BULB.color);
    paintRoomLight(dark, r, lit, awake ? CORNER[phase] : dull(DAYLIGHT[phase].room, 0.4));
    for (const l of lit) halo(light, l.x, l.y, l.radius * 0.45, l.glow, phase === "night" ? 0.5 : 0.28);
  }
  if (!evening) return { shade, shine };
  const strong = phase === "night" ? 0.95 : 0.4;
  for (const x of lampXs) {
    halo(light, x, ROAD.y - LAMP_UP, 26, "#ffdf9a", strong);
    // and the pool of light on the pavement under it
    light.save();
    light.translate(x, ROAD.y - 2);
    light.scale(1, 0.2);
    halo(light, 0, 0, 24, "#ffd68a", strong * 0.55);
    light.restore();
  }
  for (const o of outside) halo(light, o.x, o.y, o.radius, "#ffd68a", strong * 0.8);
  return { shade, shine };
}

/** One room: as dark as its corners are, and as light as its lamps around each of them. */
function paintRoomLight(g: Ctx, r: Rect, lamps: Lamp[], corner: string): void {
  if (!lamps.length) {
    g.fillStyle = corner;
    g.fillRect(r.x, r.y, r.w, r.h);
    return;
  }
  const cover = document.createElement("canvas");
  [cover.width, cover.height] = [Math.round(r.w), Math.round(r.h)];
  const ctx = cover.getContext("2d")!;
  const img = ctx.createImageData(cover.width, cover.height);
  const from = channels(corner);
  const lit = lamps.map((l) => ({ ...l, rgb: channels(l.color) }));
  for (let y = 0; y < cover.height; y++)
    for (let x = 0; x < cover.width; x++) {
      const i = (y * cover.width + x) * 4;
      // Where the light of two lamps meets, each adds to what the other leaves dark.
      const out = [...from];
      for (const l of lit) {
        // Light spreads wider than it falls.
        const far = Math.min(1, Math.hypot((r.x + x - l.x) * 0.78, r.y + y - l.y) / l.radius);
        const near = 1 - far * far * (3 - 2 * far);
        for (let c = 0; c < 3; c++) out[c] += Math.max(0, l.rgb[c] - out[c]) * near;
      }
      for (let c = 0; c < 3; c++) img.data[i + c] = out[c];
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  g.imageSmoothingQuality = "high";
  g.drawImage(cover, r.x, r.y, r.w, r.h);
}
