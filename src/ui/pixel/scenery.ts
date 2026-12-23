/**
 * Scenery: the shell of each room (wall, floor, window) and the town with
 * its faraway view. Painted once per home, season and snow. The town leaves the sky
 * transparent so the moving sky shows behind it. Furniture is in furniture.ts.
 */
import type { AreaKind, HomeKind, PlaceId, RoomId } from "../../sim/types";
import { heightOf, refined, sizedCanvas, tone, widthOf, type Paint } from "./art";
import { built, isLit, lightsOf } from "./builder";
import { byTheDoor, streetRope } from "./festive";
import { buildingFor } from "./buildings";
import { HOME_STYLE, type HomeStyle } from "./homeStyle";
import { hedge, hills, lawn, tree } from "./nature";
import { skyColors, underSky } from "./sky";
import type { World } from "../../sim/types";
import type { dayPhase } from "../layout";

export const VIEW_W = 384;
export const VIEW_H = 240;
export const SKY_H = 20;

export type Rect = { x: number; y: number; w: number; h: number };

/** Percent box from the map layout → pixel box in the view. */
export function toPx(a: { x: number; y: number; w: number; h: number }): Rect {
  const sy = (VIEW_H - SKY_H) / 100;
  return { x: Math.round(a.x * VIEW_W / 100), y: Math.round(SKY_H + a.y * sy), w: Math.round(a.w * VIEW_W / 100), h: Math.round(a.h * sy) };
}

/** Height of the back wall in a room; people stand on the floor below it. */
export function wallHeight(r: Rect): number {
  return Math.round(r.h * 0.42);
}

/** Left edge of each room's window, as a fraction of the room's width. */
export const WINDOW_AT = 0.55;
/** Street lamps stand between the places in town. */
export const LAMP_XS = [64, 128, 192, 256, 320];

/* ------------------------------ small things in town ------------------------------ */

const snowman = () =>
  built(9, 14, (px) => {
    px.disc(4.5, 9.4, 4.4, "#ffffff");
    px.disc(4.5, 4, 2.9, "#ffffff");
    px(2.2, 0, 4.6, 2, "#e8452c");
    px(1.5, 1.7, 6, 0.8, "#c43a24");
    for (const x of [3.4, 5.6]) px.disc(x, 3.7, 0.4, "#1f1a17");
    px.shape([[4.3, 4.3], [7, 4.9], [4.3, 5.3]], "#f08a24");
    for (const y of [8.4, 10.6]) px.disc(4.5, y, 0.45, "#1f1a17");
  });
/** The banner of a shaved-ice stall. */
const iceFlag = () =>
  built(9, 15, (px) => {
    px(0, 0, 0.8, 15, "#8a5a2b");
    px(1, 1, 8, 9, "#ffffff");
    px.disc(5, 4, 2, "#e8452c");
    px.disc(5, 4, 1, "#ffffff");
    px(1, 7.6, 8, 2.4, "#3f9ad0");
    for (const x of [2, 4, 6, 8]) px.disc(x, 7.6, 0.9, x % 4 ? "#3f9ad0" : "#ffffff");
  });
const bench = () =>
  built(18, 9, (px) => {
    for (const x of [2.5, 14.3]) px(x, 1.5, 1.2, 7.5, "#3b4048");
    px(0, 0, 18, 1.8, "#b07a45");
    px(0, 4, 18, 1.8, "#cf9a62");
  });
const slide = () =>
  built(22, 17, (px) => {
    for (let y = 5; y < 16; y += 3) px(3, y, 6, 0.8, "#7fb8e0");
    for (const x of [3, 8.2]) px(x, 0, 0.9, 17, "#4a90c2");
    px(2.4, 2.6, 7.4, 1.4, "#f2c14e");
    px.shape([[9.4, 2.6], [11, 2.6], [18.6, 14.4], [21.6, 14.8], [21.6, 16.6], [17.4, 16.2]], "#e8452c");
    px.shape([[9.4, 2.6], [10.2, 2.6], [18, 15], [17.4, 16.2]], "#f58a72");
  });
const lamp = () =>
  built(5, 32, (px) => {
    px(2.05, 5, 0.9, 26, "#4a5058");
    px.shape([[0.8, 32], [1.6, 29.5], [3.4, 29.5], [4.2, 32]], "#4a5058");
    px.shape([[0, 1], [5, 1], [4.2, 5.4], [0.8, 5.4]], "#ffe9b0");
    px.shape([[-0.2, 1.2], [1.4, -0.4], [3.6, -0.4], [5.2, 1.2]], "#4a5058");
  });

/* ------------------------------ on the beach ------------------------------ */

const parasol = () =>
  built(22, 20, (px) => {
    px.round(10.6, 1, 0.8, 19, 0.4, "#8a5a2b");
    // the seams run from the tip to the rim, closer together towards the sides
    const seam = (side: number): [number, number][] =>
      Array.from({ length: 9 }, (_, i): [number, number] => [11 + side * 11 * Math.sin((i / 16) * Math.PI), 8 - 7 * Math.cos((i / 16) * Math.PI)]);
    const sides = [-1, -0.75, -0.3, 0.3, 0.75, 1];
    for (let i = 0; i < 5; i++) px.shape([...seam(sides[i]), ...seam(sides[i + 1]).reverse()], i % 2 ? "#ffffff" : "#e8452c");
    px.disc(11, 0.7, 0.8, "#8a5a2b");
  });
/** Pulled up on the sand for the winter. */
const rowingBoat = (snow: boolean) =>
  built(22, 7, (px) => {
    px.shape([[0, 1], [22, 1], [19, 5.6], [17, 6.6], [5, 6.6], [3, 5.6]], "#a86a3c");
    px.line([[2, 3.6], [20, 3.6]], 0.3, "#7d4c28");
    px.round(-0.2, 0.4, 22.4, 1.4, 0.7, snow ? "#ffffff" : "#d8a070");
    px.line([[7, 1], [15.6, 5.6]], 0.7, "#e3c08c");
  });
const driftwood = () =>
  built(15, 5, (px) => {
    px.line([[1.2, 3.8], [6, 3.2], [13.6, 3.7]], 2, "#a08a72");
    px.line([[9.6, 3], [11.6, 0.8]], 1.1, "#a08a72");
    px.line([[2, 3.5], [6, 2.9], [12, 3.3]], 0.3, "#c4b199");
  });

/* ------------------------------ on the walls ------------------------------ */

/** The window with its view, between curtains or, without a curtain colour, paper screens. */
const indoorWindow = (sky: string[], land: string, stars: boolean, curtain: string | null, wood: string) =>
  built(36, 18, (px) => {
    const [x, y] = [10, 3]; // the glass
    px.round(x - 1.2, y - 1.2, 18.4, 14.4, 0.6, "#7a5230");
    px.fade(x, y, 16, 12, sky);
    if (stars) for (const [sx, sy] of [[3, 2.4], [12.4, 4], [10, 1.6]]) px.disc(x + sx, y + sy, 0.35, "#ffffff");
    px.shape([[x, y + 8.6], [x + 5, y + 7.6], [x + 11, y + 8.8], [x + 16, y + 7.8], [x + 16, y + 12], [x, y + 12]], land);
    px(x + 7.5, y, 1, 12, "#8f6440");
    px(x, y + 5.4, 16, 0.8, "#8f6440");
    px.round(x - 2, y + 12, 20, 1.6, 0.5, "#b98a5a");
    if (curtain) {
      for (const [side, cx] of [[1, x - 5], [-1, x + 21]]) {
        // cloth gathered at the middle, wider at the hem
        px.shape([[cx, y - 2], [cx + side * 6, y - 2], [cx + side * 5, y + 4], [cx + side * 3.6, y + 7], [cx + side * 5, y + 14], [cx - side * 0.4, y + 14]], curtain);
        for (const at of [1.4, 3]) px.shape([[cx + side * at, y - 2], [cx + side * (at + 0.6), y - 2], [cx + side * (at * 0.8 + 0.4), y + 14], [cx + side * at * 0.8, y + 14]], tone(curtain, 0.16));
        px.round(Math.min(cx, cx + side * 3.8), y + 6.6, 3.8, 1, 0.5, tone(curtain, -0.45));
      }
    } else {
      // paper screens slid open to both sides
      for (const cx of [x - 9, x + 17]) {
        px(cx, y - 2, 8, 16, wood);
        for (const ox of [0.7, 4.3]) for (const oy of [0, 5, 10]) px(cx + ox, y - 1.3 + oy, 3, 4.4, "#fbf6e6");
      }
    }
    px.round(x - 6.4, y - 3, 28.8, 1, 0.5, "#5a3a1e");
  });
const photo = (color: string) =>
  built(9, 7, (px) => {
    px.round(0, 0, 9, 7, 0.5, "#6b4526");
    px(1, 1, 7, 5, color);
    for (const [x, c] of [[3.2, "#5b6f8a"], [5.9, "#c0563f"]] as const) {
      px.shape([[x - 1.2, 6], [x - 0.8, 4], [x + 0.8, 4], [x + 1.2, 6]], c);
      px.disc(x, 3.2, 0.95, "#f3c9a4");
    }
  });
const wallClock = () =>
  built(8, 8, (px) => {
    px.disc(4, 4, 4, "#6b4526");
    px.disc(4, 4, 3.1, "#ffffff");
    for (const [x, y] of [[4, 1.6], [6.4, 4], [4, 6.4], [1.6, 4]]) px.disc(x, y, 0.25, "#8a7a68");
    px(3.75, 2, 0.5, 2.3, "#1f1a17");
    px(3.75, 3.8, 1.9, 0.5, "#1f1a17");
  });
/** The picture over the bed: an evening by the sea. */
const seascape = () =>
  built(13, 9, (px) => {
    px.round(0, 0, 13, 9, 0.5, "#6b4526");
    px.fade(1, 1, 11, 7, ["#f7a86a", "#fde0a8"]);
    px.disc(8.2, 4.8, 1.5, "#e8452c");
    px.fade(1, 5, 11, 3, ["#5f86a4", "#3f5f7a"]);
    px(7, 5.6, 2.4, 0.4, "#f7c08a");
  });
const garland = () =>
  built(44, 6, (px) => {
    px.round(0, 0, 44, 0.6, 0.3, "#8a6038");
    ["#e8452c", "#f2c14e", "#4a90c2", "#f08a24", "#4c9a2a", "#e8452c"].forEach((c, i) => px.shape([[2.4 + i * 7, 0.5], [7.6 + i * 7, 0.5], [5 + i * 7, 5.4]], c));
  });
/** Pans hanging above the stove. */
const pans = () =>
  built(20, 8, (px) => {
    px.round(0, 0, 20, 0.9, 0.4, "#5b6670");
    for (const [x, len, r, c] of [[3.6, 1.4, 2.1, "#8f9aa4"], [10, 1.8, 2, "#c0563f"], [16, 1, 1.9, "#5b6670"]] as const) {
      px(x - 0.3, 0.6, 0.6, len + 1, c);
      px.disc(x, len + 0.8 + r, r, c);
      px.disc(x - r * 0.3, len + 0.6 + r, r * 0.45, tone(c, -0.35));
    }
  });
const ceilingLamp = () =>
  built(7, 8, (px) => {
    px(3.2, -1, 0.6, 4, "#5a3a1e");
    px.shape([[2.2, 2.6], [4.8, 2.6], [7, 6.4], [0, 6.4]], "#f6e0a0");
    px.shape([[2.2, 2.6], [3.2, 2.6], [1.8, 6.4], [0, 6.4]], "#fff6d6");
    px.disc(3.5, 6.5, 1, "#fffbe8");
  });

/* ------------------------------ painting ------------------------------ */

/** One painting in three sheets: smooth shapes below and above what is painted pixel by pixel. */
export interface Layers {
  under: CanvasRenderingContext2D;
  plain: CanvasRenderingContext2D;
  over: CanvasRenderingContext2D;
  /** Only the windows with a light on, shown when it is dark. */
  glow: CanvasRenderingContext2D;
}

/** Empty sheets of w×h scene pixels; `flat` lays them on top of each other at 2^doublings times the resolution. */
export function sheets(w: number, h: number, doublings: number): Layers & { flat: () => HTMLCanvasElement } {
  const sharp = 2 ** doublings;
  const plain = document.createElement("canvas");
  [plain.width, plain.height] = [w, h];
  const [under, over, glow] = [0, 1, 2].map(() => sizedCanvas(w, h, sharp, () => {}));
  return {
    under: under.getContext("2d")!,
    plain: plain.getContext("2d", { willReadFrequently: true })!,
    over: over.getContext("2d")!,
    glow: glow.getContext("2d")!,
    flat: () => sizedCanvas(w, h, sharp, (g) => [under, refined(plain, doublings, false), over].forEach((sheet) => g.drawImage(sheet, 0, 0, w, h))),
  };
}

function painter(ctx: CanvasRenderingContext2D): Paint {
  return (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
}

function blit(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
  ctx.drawImage(img, Math.round(x), Math.round(y), widthOf(img), heightOf(img));
}

/** The same for shapes that may lie between pixels. */
function brush(ctx: CanvasRenderingContext2D): Paint {
  return (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
}

/** Ground or carpet: one colour with small flecks of another, never two alike side by side. */
export function flecked(ctx: CanvasRenderingContext2D, r: Rect, base: string, fleck: string, many: number): void {
  ctx.fillStyle = base;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.fillStyle = fleck;
  ctx.beginPath();
  const count = Math.round(r.w * r.h * many);
  for (let i = 0; i < count; i++) {
    const [x, y, size] = [r.x + ((i * 0.618034 + r.x * 0.01) % 1) * r.w, r.y + ((i * 0.754878 + 0.3) % 1) * r.h, 0.25 + ((i * 7) % 5) * 0.09];
    ctx.moveTo(x + size * 1.5, y);
    ctx.ellipse(x, y, size * 1.5, size, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

/** Open water, deeper towards the viewer, with rows of rounded ripples that shorten into the distance. */
function water(ctx: CanvasRenderingContext2D, r: Rect, [far, near]: [string, string], ripple: string, rough = false): void {
  const deep = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  deep.addColorStop(0, far);
  deep.addColorStop(1, near);
  ctx.fillStyle = deep;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  ctx.strokeStyle = ripple;
  ctx.lineCap = "round";
  for (let y = 1.6, i = 0; y < r.h; y += 1.5 + y * 0.08, i++) {
    const long = (rough ? 4 : 2.4) + y * 0.22;
    ctx.lineWidth = (rough ? 0.7 : 0.35) + y * 0.02;
    for (let x = ((i * 17) % 13) - 6; x < r.w; x += 13 + ((i * 5 + Math.round(x)) % 4) * 3) {
      ctx.beginPath();
      ctx.moveTo(r.x + x, r.y + y);
      ctx.quadraticCurveTo(r.x + x + long / 2, r.y + y - (rough ? 1.7 : 0.7), r.x + x + long, r.y + y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Stands something in the town: it hides the lights behind it and brings its own. */
function stand({ over, glow }: Layers, img: HTMLCanvasElement, x: number, y: number): void {
  blit(over, img, x, y);
  glow.globalCompositeOperation = "destination-out";
  blit(glow, img, x, y);
  glow.globalCompositeOperation = "source-over";
  const lit = lightsOf(img);
  if (lit) blit(glow, lit, x, y);
}

/** Grass by season; white under snow. */
function grass(season: string, snow: boolean): [string, string] {
  if (snow) return ["#eef3f7", "#d5e0ea"];
  if (season === "秋") return ["#a9ac58", "#969a48"];
  if (season === "冬") return ["#a8a578", "#97946a"];
  return season === "夏" ? ["#6fb04a", "#5f9e3e"] : ["#86bf5e", "#76ad50"];
}

/** The sky outside: what the windows and the garden show. */
export interface Outside {
  phase: ReturnType<typeof dayPhase>;
  weather: World["weather"];
}

function paintTiles(px: Paint, r: Rect, floor: number, [a, b]: [string, string]): void {
  for (let y = floor; y < r.y + r.h; y += 6)
    for (let x = r.x; x < r.x + r.w; x += 8) px(x, y, Math.min(8, r.x + r.w - x), Math.min(6, r.y + r.h - y), ((x - r.x) / 8 + (y - floor) / 6) % 2 === 0 ? a : b);
}

function paintFloor(ctx: CanvasRenderingContext2D, f: Rect, how: HomeStyle["floorKind"], base: string): void {
  const px = brush(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.rect(f.x, f.y, f.w, f.h);
  ctx.clip();
  px(f.x, f.y, f.w, f.h, base);
  const right = f.x + f.w;
  const bottom = f.y + f.h;
  if (how === "boards") {
    // long planks, each a little lighter or darker than its neighbours, with a streak of grain
    for (let y = f.y, row = 0; y < bottom; y += 5, row++) {
      for (let x = f.x - ((row * 29) % 58), i = row * 3; x < right; x += 58, i++) {
        px(x, y, 58, 5, tone(base, [0, -0.07, 0.04, -0.03][i % 4]));
        px(x + 8 + ((i * 11) % 20), y + 2 + (i % 2), 14, 0.3, tone(base, 0.09));
        px(x, y, 0.5, 5, tone(base, 0.2));
      }
      px(f.x, y, f.w, 0.5, tone(base, 0.2));
    }
  } else if (how === "parquet") {
    // short narrow blocks, each row shifted by half
    for (let y = f.y, row = 0; y < bottom; y += 4, row++)
      for (let x = f.x - (row % 2) * 6, i = row; x < right; x += 12, i++) {
        px(x, y, 12, 4, tone(base, [0, 0.05, -0.12][i % 3]));
        px(x, y + 3.6, 12, 0.4, tone(base, 0.14));
        px(x, y, 0.4, 4, tone(base, 0.14));
      }
  } else if (how === "carpet") {
    flecked(ctx, f, base, tone(base, 0.09), 0.16);
  } else {
    // straw mats: woven lines, cloth edges, laid in shifted rows
    const h = Math.ceil(f.h / 2);
    for (let row = 0; row < 2; row++)
      for (let x = f.x - row * 22; x < right; x += 44) {
        const y = f.y + row * h;
        for (let i = 1; i < h; i++) px(x, y + i, 44, 0.45, tone(base, 0.06));
        px(x, y, 44, 1, "#55603f");
        px(x, y + h - 1, 44, 1, "#55603f");
        px(x, y, 1, h, tone(base, 0.22));
      }
  }
  ctx.restore();
}

export function paintRoom({ under, plain: ctx, over }: Layers, room: Exclude<RoomId, "outside">, r: Rect, season: string, snow: boolean, area: AreaKind, { phase, weather }: Outside = { phase: "day", weather: "晴れ" }, kind: HomeKind = "一戸建て"): void {
  const sky = skyColors(phase, weather);
  const px = brush(under);
  const wh = wallHeight(r);
  const floor = r.y + wh;
  if (room === "garden") {
    // Sky and hedge behind the fence, then the lawn.
    const air = under.createLinearGradient(0, r.y, 0, floor);
    sky.forEach((c, i) => air.addColorStop(i / (sky.length - 1), c));
    under.fillStyle = air;
    under.fillRect(r.x, r.y, r.w, wh);
    hedge(under, r.x, r.y + 9, r.w, wh - 9, snow ? "#e4edf0" : season === "秋" ? "#a08c4a" : season === "冬" ? "#7f9070" : "#5f9a4c");
    lawn(under, r.x, floor - 2, r.w, r.h - wh + 2, grass(season, snow), season, snow);
    const top = r.y + 13;
    const rail = brush(over);
    for (const y of [r.y + 17, floor - 5]) rail(r.x + 1, y, r.w - 2, 1.6, "#d8cfba");
    for (let x = r.x + 2; x < r.x + r.w - 4; x += 6) {
      over.beginPath();
      for (const [dx, y] of [[0, top + 1.8], [2, top], [4, top + 1.8], [4, floor], [0, floor]]) over.lineTo(x + dx, y);
      over.closePath();
      over.fillStyle = "#faf6ec";
      over.fill();
      over.strokeStyle = "#b5a98e";
      over.lineWidth = 0.3;
      over.stroke();
      rail(x + 3.1, top + 1.6, 0.8, floor - top - 1.7, "#e2dac6");
    }
    // stepping stones from the gate
    for (let i = 0; i < 4; i++) {
      for (const [lift, color] of [[0.6, snow ? "#a9b6c0" : "#8f8a7c"], [0, snow ? "#dde5ea" : "#c4beb0"]] as const) {
        over.fillStyle = color;
        over.beginPath();
        over.ellipse(r.x + 9.5 + i * 11, floor + 11.5 + i * 4 + lift, 3.8, 1.7, 0, 0, Math.PI * 2);
        over.fill();
      }
    }
  } else {
    const style = HOME_STYLE[kind];
    const [wall, wallDark] = style.wall[room];
    const kitchen = room === "kitchen";
    px(r.x, r.y, r.w, wh, wall);
    if (kitchen) {
      // tiles
      for (let y = r.y + 12; y < floor - 3; y += 5) px(r.x, y, r.w, 0.6, wallDark);
      for (let x = r.x + 5; x < r.x + r.w; x += 7) px(x, r.y + 12, 0.6, wh - 15, wallDark);
    } else if (style.wallKind === "stripes") {
      // striped paper above a panelled base
      for (let x = r.x + 3; x < r.x + r.w; x += 8) px(x, r.y, 3, wh - 9, tone(wallDark, -0.35));
      px(r.x, floor - 9, r.w, 9, wallDark);
      px(r.x, floor - 10, r.w, 1, tone(wallDark, 0.18));
      for (let x = r.x + 6; x < r.x + r.w; x += 12) px(x, floor - 8, 1, 5, tone(wallDark, 0.1));
    }
    if (style.wallKind === "timber") {
      // plaster between posts, under a heavy beam
      for (let x = r.x; x < r.x + r.w; x += 46) px(x, r.y, 3, wh, style.wood.woodDark);
      px(r.x, r.y + 2, r.w, 3, style.wood.woodDark);
      px(r.x, r.y + 2, r.w, 1, style.wood.wood);
    }
    px(r.x, r.y, r.w, 2, tone(wallDark, 0.12));
    px(r.x, floor - 3, r.w, 3, style.wood.wood);
    px(r.x, floor - 3, r.w, 1, style.wood.woodLight);
    if (kitchen) paintTiles(px, r, floor, style.kitchenFloor);
    else paintFloor(under, { x: r.x, y: floor, w: r.w, h: r.h - wh }, style.floorKind, room === "study" ? style.floor.study : room === "bedroom" ? style.floor.bedroom : style.floor.main);
    // soft shade where the wall meets the floor
    px(r.x, floor, r.w, 2, "rgba(60,35,20,0.22)");
    px(r.x, floor + 2, r.w, 2, "rgba(60,35,20,0.1)");
    // window with a view that follows the season
    const wx = r.x + Math.round(r.w * WINDOW_AT);
    const land = underSky(snow ? "#ffffff" : area === "海辺の町" ? "#5fa8d6" : area === "都会" ? "#9fb0c0" : grass(season, false)[0], phase, weather);
    blit(over, indoorWindow(sky, land, phase === "night" && sky[0] === skyColors(phase, "晴れ")[0], style.curtain ? style.curtain[room] : null, style.wood.wood), wx - 11, r.y + 2);
    // wall decorations
    const dx = r.x + Math.round(r.w * 0.29);
    if (room === "living") {
      // family photos and a clock
      blit(over, photo("#9cc47a"), dx - 1, r.y + 8);
      blit(over, photo("#f2d27a"), dx + 10, r.y + 11);
      blit(over, wallClock(), r.x + Math.round(r.w * 0.17) - 1, r.y + 10);
    }
    if (room === "bedroom") blit(over, seascape(), dx - 1, r.y + 8);
    if (room === "kids") blit(over, garland(), r.x + 5, r.y + 10);
    if (kitchen) blit(over, pans(), r.x + 2, r.y + 10);
    if (r.w > 100) blit(over, ceilingLamp(), r.x + Math.round(r.w * 0.5) - 4, r.y);
  }
  // room frame
  const frame = painter(ctx);
  frame(r.x, r.y, r.w, 1, "#1f1a17");
  frame(r.x, r.y, 1, r.h, "#1f1a17");
  frame(r.x + r.w - 1, r.y, 1, r.h, "#1f1a17");
  frame(r.x, r.y + r.h - 1, r.w, 1, "#1f1a17");
}

export function paintTown(layers: Layers, place: PlaceId, r: Rect, area: AreaKind, season: string, weather: World["weather"]): void {
  const { under, plain: ctx, over } = layers;
  const snow = weather === "雪";
  const px = painter(ctx);
  const ground = r.y + r.h - 10;
  const [g1, g2] = grass(season, snow);
  if (place === "park" && area === "海辺の町") {
    const rough = weather === "台風";
    water(under, { x: r.x, y: ground - 14, w: r.w, h: 15 }, rough ? ["#5b8aa3", "#3f718e"] : ["#7fc0e4", "#4d9ccf"], rough ? "#ffffff" : "#e2f3fb", rough);
    flecked(under, { x: r.x, y: ground, w: r.w, h: 10 }, snow ? "#eef3f7" : "#ecdcab", snow ? "#d5e0ea" : "#d2bb7e", 0.12);
    // wet sand and foam where the water ends
    for (const [y, tall, color] of [[0.6, 1.8, snow ? "#cfdbe4" : "#d9c48c"], [-0.5, 1, "#ffffff"]] as const) {
      under.fillStyle = color;
      under.beginPath();
      for (let x = 0; x <= r.w; x += 0.5) under.lineTo(r.x + x, ground + y + Math.sin(x * 0.33) * 0.7 + tall);
      for (let x = r.w; x >= 0; x -= 0.5) under.lineTo(r.x + x, ground + y + Math.sin(x * 0.33) * 0.7);
      under.fill();
    }
    const fine = ["晴れ", "くもり", "猛暑"].includes(weather);
    if (season === "夏" && fine) {
      stand(layers, parasol(), r.x + 33, ground - 18);
    } else if (season === "冬") {
      stand(layers, rowingBoat(snow), r.x + 33, ground - 5);
    } else {
      stand(layers, driftwood(), r.x + 37, ground - 3);
      for (const [x, y, c] of [[14, 3, "#ffffff"], [25, 5, "#f7b7a8"], [58, 4, "#ffffff"]] as const) {
        over.fillStyle = c;
        over.beginPath();
        over.ellipse(r.x + x, ground + y, 1, 0.7, 0.3, 0, Math.PI * 2);
        over.fill();
      }
    }
  } else if (place === "park") {
    lawn(under, r.x, ground - 3, r.w, 13, [g1, g2], season, snow);
    const river = area === "下町" || area === "山あいの村";
    if (river) paintRiver(under, r, ground, weather, area === "山あいの村");
    const big = tree(true, season, snow);
    const small = tree(false, season, snow);
    stand(layers, big, r.x + 2, ground - heightOf(big) + 3);
    stand(layers, small, r.x + r.w - widthOf(small) - 3, ground - heightOf(small) + 1);
    // The things to play and sit on stand in front of the trees.
    if (!river) stand(layers, slide(), r.x + 24, ground - 16);
    stand(layers, bench(), r.x + 44, ground - 5);
    if (snow) {
      over.fillStyle = "#ffffff";
      over.fillRect(r.x + 44, ground - 6, 18, 1);
      stand(layers, snowman(), r.x + 14, ground - 8);
    }
  } else {
    flecked(under, { x: r.x, y: ground, w: r.w, h: 10 }, snow ? "#e9eef2" : "#cdc4b4", snow ? "#cfd9e2" : "#b5ab99", 0.12);
    brush(under)(r.x, ground, r.w, 0.7, snow ? "#ffffff" : "#a59c8b");
    const b = buildingFor(place, area)(snow);
    stand(layers, b, r.x + r.w / 2 - widthOf(b) / 2, ground - heightOf(b) + 3);
    // Everything is taken in before a typhoon.
    if (place === "shop" && weather !== "台風") {
      const tall = Math.min(heightOf(b) + 5, ground - r.y - 2);
      stand(layers, streetRope(season, r.w - 4, tall), r.x + 1, ground - tall + 1);
      stand(layers, byTheDoor(season, snow), r.x + r.w - 12, ground - 17);
    }
    if (place === "shop" && weather === "猛暑") stand(layers, iceFlag(), r.x + 1, ground - 14);
  }
  // kerb and paving joints
  px(r.x, r.y + r.h - 2, r.w, 2, "#8f887a");
  if (place !== "park") for (let x = r.x + 6; x < r.x + r.w; x += 12) {
    brush(under)(x, ground + 0.7, 0.4, 7.3, "rgba(90,80,68,0.35)");
    brush(under)(x - 6, ground + 4.4, 12, 0.3, "rgba(90,80,68,0.22)");
  }
}

/** Water between two banks: a wide slow river in the old town, a stream among stones in the village. */
function paintRiver(ctx: CanvasRenderingContext2D, r: Rect, ground: number, weather: World["weather"], stream: boolean): void {
  const full = weather === "雨" || weather === "台風"; // rain makes it high and brown
  const top = ground - (stream ? 9 : 13);
  water(ctx, { x: r.x, y: top, w: r.w, h: ground - 3 - top }, full ? ["#99937a", "#7d775c"] : ["#7fc0e4", "#4d9ccf"], full ? "#c9c3a8" : "#e2f3fb");
  brush(ctx)(r.x, top, r.w, 0.7, full ? "#6f6a52" : "#4a8db8");
  if (stream) for (const [x, y, w] of [[6, 3, 6], [27, 2, 5], [36, 5, 7], [55, 3, 5]] as const) {
    for (const [lift, size, color] of [[0.5, 1, "#7b8180"], [0, 0.94, "#a5aaa9"], [-0.45, 0.6, "#cdd0ce"]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(r.x + x + w / 2 - 1, top + y + 0.6 + lift, (w / 2) * size, 1.5 * size, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function paintLamps(layers: Layers, groundY: number): void {
  for (const x of LAMP_XS) stand(layers, lamp(), x - 3, groundY - 34);
}

/** Faraway scenery behind the town, by the family's area: a pale far layer and a nearer one. */
export function paintBackdrop({ under, glow }: Layers, ground: number, area: AreaKind, season: string, weather: World["weather"]): void {
  const snow = weather === "雪";
  const rough = weather === "台風";
  const px = brush(under);
  const shape = (points: [number, number][], color: string) => {
    under.fillStyle = color;
    under.beginPath();
    for (const [x, y] of points) under.lineTo(x, y);
    under.fill();
  };
  const far = "#a9c3d8";
  const near = snow ? "#dbe5ec" : season === "秋" ? "#b98f5c" : season === "冬" ? "#93a08f" : season === "春" ? "#8fb98a" : "#6fa572";
  const ridge = (top: (x: number) => number, color: string, woods = false) => hills(under, VIEW_W, ground, top, color, woods);
  if (area === "都会") {
    for (let layer = 0; layer < 2; layer++) {
      const color = layer ? "#8fa9c0" : "#b4cbdd";
      for (let x = -4, i = 0; x < VIEW_W; i++) {
        const w = 12 + ((i * 7) % 10);
        const h = (layer ? 20 : 34) + ((i * 29) % 22);
        px(x, ground - h, w, h, color);
        glow.clearRect(x, ground - h, w, h);
        if (i % 3 === 0) px(x + w / 2, ground - h - 4, 1, 4, color);
        if (layer) for (let y = ground - h + 3; y < ground - 4; y += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) {
          px(wx, y, 2, 2, "#a9d2ea");
          if (!isLit(wx, y)) continue;
          glow.fillStyle = "#ffd98a";
          glow.fillRect(wx, y, 2, 2);
        }
        x += w + (layer ? 3 : 0);
      }
    }
  } else if (area === "山あいの村") {
    const peak = (x: number) => 54 - Math.abs(((x + 30) % 96) - 48) * 0.75;
    ridge(peak, far);
    // white peaks, with an uneven lower edge
    under.fillStyle = "#ffffff";
    for (let top = 18; top < VIEW_W + 48; top += 96) {
      under.beginPath();
      under.moveTo(top, ground - 54);
      under.lineTo(top + 12, ground - 45);
      for (const [dx, h] of [[7, 47], [4, 44], [0, 47], [-4, 43.5], [-8, 47], [-12, 45]]) under.lineTo(top + dx, ground - h);
      under.fill();
    }
    ridge((x) => 24 + Math.sin(x / 17) * 6 + Math.sin(x / 7) * 2, near, true);
  } else if (area === "海辺の町") {
    ridge((x) => 26 + Math.max(0, 14 - Math.abs(x - 300) * 0.2), far);
    px(0, ground - 24, VIEW_W, 24, rough ? "#4a7f9c" : "#5fa8d6");
    px(0, ground - 24, VIEW_W, 1, "#d6ecf7");
    for (let i = 0; i < 40; i++) px((i * 53) % VIEW_W, ground - 21 + ((i * 7) % 18), rough ? 9 : 6, rough ? 2 : 1, rough ? "#e4f0f6" : "#8cc4e6");
    if (!["晴れ", "くもり", "猛暑"].includes(weather) || season === "冬") return;
    // a sailing boat
    px(212, ground - 38, 1, 13, "#7a5230");
    shape([[213, ground - 38], [221, ground - 28], [213, ground - 28]], "#ffffff");
    shape([[211.6, ground - 35], [211.6, ground - 28], [207, ground - 28]], "#f4e3d0");
    shape([[205.5, ground - 26.5], [222, ground - 26.5], [219, ground - 23], [208, ground - 23]], "#e8452c");
  } else if (area === "下町") {
    for (let layer = 0; layer < 2; layer++) {
      const color = layer ? "#93a5b3" : "#b4c8d6";
      const h = layer ? 18 : 28;
      for (let x = layer ? -6 : 0; x < VIEW_W; x += 20) {
        px(x, ground - h, 18, h, color);
        shape([[x - 1.5, ground - h + 1], [x + 5, ground - h - 5.5], [x + 13, ground - h - 5.5], [x + 19.5, ground - h + 1]], layer ? "#7d8f9d" : "#a3b8c8");
      }
    }
    // the old bathhouse chimney and overhead wires
    px(292, ground - 58, 6, 58, "#c4a89a");
    px(292, ground - 58, 6, 3, "#b0705a");
    under.strokeStyle = "#7d8f9d";
    for (const [lift, width] of [[0, 0.7], [4, 0.45]]) {
      under.lineWidth = width;
      under.beginPath();
      under.moveTo(0, ground - 50 - lift);
      for (let x = 0; x < VIEW_W; x += 96) under.quadraticCurveTo(x + 48, ground - 40 - lift, x + 96, ground - 50 - lift);
      under.stroke();
    }
  } else {
    ridge((x) => 36 + Math.sin(x / 38) * 8, far);
    ridge((x) => 20 + Math.sin(x / 24 + 2) * 6, near, true);
  }
}
