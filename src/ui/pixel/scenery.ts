/**
 * Pixel-art scenery: the shell of each room (wall, floor, window) and the town with
 * its faraway view. Painted once per home, season and snow. The town leaves the sky
 * transparent so the moving sky shows behind it. Furniture is in furniture.ts.
 */
import type { AreaKind, PlaceId, RoomId } from "../../sim/types";
import { dither, sprite, tone, type Paint } from "./art";
import { tree } from "./furniture";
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

const WALL: Partial<Record<RoomId, [string, string]>> = {
  bedroom: ["#efe4dc", "#e3d3c8"],
  kids: ["#e4efe6", "#d2e2d5"],
  study: ["#e8e0d2", "#d8ccb8"],
  living: ["#f6ecd8", "#eadbbd"],
  kitchen: ["#f7f3ea", "#e6dfcf"],
};


/* ------------------------------ town buildings ------------------------------ */

/** Window glass. The scene looks for these exact colours to light windows at night. */
export const GLASS = "#9fd0ee";
export const GLASS_SHINE = "#d9efff";
const win = (px: Paint, x: number, y: number, w = 4, h = 4) => {
  px(x, y, w, h, GLASS);
  px(x, y, w, 1, GLASS_SHINE);
};
/** Snow lying on a flat roof edge. */
const cap = (px: Paint, x: number, y: number, w: number, snow: boolean) => snow && px(x, y, w, 2, "#ffffff");

const school = (snow: boolean) =>
  sprite(56, 42, (px) => {
    px(28, 0, 1, 7, "#8a949c");
    px(29, 0, 6, 4, "#e8452c");
    px(0, 17, 56, 25, "#f1e6cf");
    px(0, 17, 56, 2, "#c9a878");
    px(0, 28, 56, 1, "#dccbaa");
    px(53, 19, 3, 23, "#dccbaa");
    px(20, 7, 16, 35, "#f7eedb");
    px(20, 7, 16, 2, "#c0563f");
    px(24, 11, 8, 8, "#ffffff");
    px(24, 11, 8, 1, "#8a949c");
    px(27, 12, 1, 4, "#1f1a17");
    px(28, 15, 3, 1, "#1f1a17");
    for (const x of [3, 9, 14, 38, 43, 48]) {
      win(px, x, 21, 4, 5);
      win(px, x, 31, 4, 5);
    }
    px(23, 30, 10, 12, "#7a5230");
    win(px, 24, 31, 4, 7);
    win(px, 29, 31, 3, 7);
    px(21, 28, 14, 2, "#c0563f");
    cap(px, 0, 16, 20, snow);
    cap(px, 36, 16, 20, snow);
    cap(px, 20, 6, 16, snow);
  });
const office = (snow: boolean) =>
  sprite(50, 56, (px) => {
    px(0, 24, 16, 32, "#c9a184");
    px(0, 24, 16, 2, "#a87f62");
    for (let y = 29; y < 50; y += 7) for (const x of [2, 7, 12]) win(px, x, y, 3, 4);
    px(14, 4, 22, 52, "#8297ae");
    px(33, 4, 3, 52, "#6a7f96");
    px(14, 4, 22, 2, "#a9bccf");
    px(22, 0, 1, 4, "#5b6670");
    px(21, 0, 3, 1, "#e8452c");
    for (let y = 9; y < 46; y += 6) for (const x of [17, 22, 27]) win(px, x, y, 4, 4);
    px(36, 18, 14, 38, "#a9b8c6");
    px(47, 18, 3, 38, "#8fa0b0");
    px(36, 18, 14, 2, "#c6d2dc");
    for (let y = 23; y < 50; y += 6) win(px, 38, y, 8, 3);
    px(19, 48, 11, 8, "#3b4048");
    win(px, 20, 49, 4, 7);
    win(px, 25, 49, 4, 7);
    cap(px, 14, 3, 22, snow);
    cap(px, 36, 17, 14, snow);
    cap(px, 0, 23, 13, snow);
  });
const shop = (snow: boolean) =>
  sprite(58, 34, (px) => {
    // grocer
    px(0, 4, 32, 30, "#f6efe2");
    px(3, 1, 26, 6, "#c43a24");
    px(7, 3, 4, 2, "#ffffff");
    px(13, 3, 4, 2, "#ffffff");
    px(19, 3, 4, 2, "#ffffff");
    for (let x = 0; x < 32; x += 4) px(x, 11, 4, x % 8 === 0 ? 5 : 4, x % 8 === 0 ? "#e8452c" : "#ffffff");
    px(0, 10, 32, 1, "#8f2616");
    win(px, 2, 17, 14, 10);
    px(2, 27, 14, 5, "#b07a45");
    ["#e8452c", "#f2c14e", "#4c9a2a", "#f08a24"].forEach((c, i) => px(3 + i * 3, 25, 3, 3, c));
    px(19, 17, 10, 17, "#7a5230");
    win(px, 20, 18, 8, 12);
    // baker next door
    px(33, 9, 25, 25, "#f2d9a8");
    px(33, 7, 25, 3, "#8a5a2b");
    for (let x = 33; x < 58; x += 5) px(x, 14, 5, 4, (x - 33) % 10 === 0 ? "#f08a24" : "#fff3dc");
    win(px, 35, 20, 12, 8);
    px(37, 25, 3, 2, "#c98544");
    px(42, 25, 3, 2, "#c98544");
    px(50, 19, 7, 15, "#8a5a2b");
    cap(px, 3, 0, 26, snow);
    cap(px, 33, 6, 25, snow);
  });
const house = (snow: boolean) =>
  sprite(46, 36, (px) => {
    px(33, 1, 4, 9, "#a2442f");
    for (let i = 0; i < 14; i++) {
      px(i * 1.4, 15 - i, 42 - i * 2.8, 1, i % 3 === 0 ? "#a2442f" : "#c0563f");
      if (snow && i > 6) px(i * 1.4, 15 - i, 42 - i * 2.8, 1, "#ffffff");
    }
    px(0, 15, 42, 2, "#8f3a27");
    px(3, 17, 36, 19, "#fbf4e6");
    px(36, 17, 3, 19, "#e2d6bd");
    win(px, 7, 21, 8, 7);
    win(px, 27, 21, 8, 7);
    px(10, 21, 1, 7, "#ffffff");
    px(30, 21, 1, 7, "#ffffff");
    px(6, 28, 10, 2, "#8a5a2b");
    px(26, 28, 10, 2, "#8a5a2b");
    ["#e8452c", "#f2c14e", "#e8452c"].forEach((c, i) => {
      px(7 + i * 3, 27, 2, 1, c);
      px(27 + i * 3, 27, 2, 1, c);
    });
    px(18, 21, 7, 15, "#3d6fa8");
    px(23, 28, 1, 2, "#f2c14e");
    px(41, 29, 5, 7, "#4c9a2a");
    px(41, 29, 3, 2, "#78c460");
  });
const station = (snow: boolean) =>
  sprite(60, 34, (px) => {
    px(0, 4, 60, 3, "#4f6f8a");
    px(0, 3, 60, 1, "#7d9ab2");
    px(8, 7, 2, 25, "#8a949c");
    px(50, 7, 2, 25, "#8a949c");
    px(20, 8, 20, 6, "#ffffff");
    px(20, 12, 20, 1, "#e8452c");
    px(26, 9, 8, 2, "#3b4048");
    px(0, 15, 58, 14, "#eef1f3");
    px(56, 17, 4, 12, "#eef1f3");
    px(0, 24, 60, 2, "#e8452c");
    px(0, 27, 60, 2, "#c1cad1");
    for (const x of [3, 21, 39]) win(px, x, 17, 7, 5);
    for (const x of [13, 31]) {
      px(x, 16, 6, 12, "#c1cad1");
      win(px, x + 1, 17, 4, 5);
    }
    win(px, 50, 17, 8, 5);
    for (const x of [5, 14, 40, 49]) px(x, 29, 5, 3, "#24262a");
    px(0, 32, 60, 2, "#8a8378");
    cap(px, 0, 2, 60, snow);
  });
const snowman = () =>
  sprite(9, 14, (px) => {
    px(2, 0, 5, 2, "#e8452c");
    px(2, 2, 5, 4, "#ffffff");
    px(3, 3, 1, 1, "#1f1a17");
    px(5, 3, 1, 1, "#1f1a17");
    px(4, 4, 1, 1, "#f08a24");
    px(1, 6, 7, 7, "#ffffff");
    px(0, 7, 9, 5, "#ffffff");
    px(1, 12, 7, 1, "#cfdbe6");
    px(4, 8, 1, 1, "#1f1a17");
    px(4, 10, 1, 1, "#1f1a17");
  });
/** The banner of a shaved-ice stall. */
const iceFlag = () =>
  sprite(9, 15, (px) => {
    px(0, 0, 1, 15, "#8a5a2b");
    px(1, 1, 8, 9, "#ffffff");
    px(3, 2, 4, 4, "#e8452c");
    px(4, 3, 2, 2, "#ffffff");
    for (let x = 1; x < 9; x++) px(x, x % 4 < 2 ? 7 : 8, 1, 10 - (x % 4 < 2 ? 7 : 8), "#3f9ad0");
  });
const bench = () =>
  sprite(18, 9, (px) => {
    px(0, 0, 18, 2, "#b07a45");
    px(0, 4, 18, 2, "#cf9a62");
    px(2, 2, 2, 7, "#3b4048");
    px(14, 2, 2, 7, "#3b4048");
  });
const slide = () =>
  sprite(20, 17, (px) => {
    px(3, 0, 1, 17, "#4a90c2");
    px(8, 3, 1, 14, "#4a90c2");
    for (let y = 4; y < 16; y += 3) px(3, y, 6, 1, "#7fb8e0");
    px(3, 2, 7, 2, "#f2c14e");
    for (let i = 0; i < 11; i++) px(9 + i, 3 + i * 1.2, 3, 2, "#e8452c");
  });
const lamp = () =>
  sprite(5, 32, (px) => {
    px(0, 1, 5, 4, "#ffe9b0");
    px(0, 0, 5, 1, "#3b4048");
    px(2, 5, 1, 25, "#3b4048");
    px(1, 30, 3, 2, "#3b4048");
  });

/* ------------------------------ painting ------------------------------ */

function painter(ctx: CanvasRenderingContext2D): Paint {
  return (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
}

function blit(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
  ctx.drawImage(img, Math.round(x), Math.round(y));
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

export function paintRoom(ctx: CanvasRenderingContext2D, room: Exclude<RoomId, "outside">, r: Rect, season: string, snow: boolean, area: AreaKind, { phase, weather }: Outside = { phase: "day", weather: "晴れ" }): void {
  const sky = skyColors(phase, weather);
  const px = painter(ctx);
  const wh = wallHeight(r);
  const floor = r.y + wh;
  if (room === "garden") {
    // Sky and hedge behind the fence, then the lawn.
    sky.forEach((c, i) => px(r.x, r.y + i * 3, r.w, wh - i * 3, c));
    px(r.x, r.y + 12, r.w, wh - 12, snow ? "#c9d8d2" : "#5f8f4c");
    for (let x = r.x; x < r.x + r.w; x += 5) px(x, r.y + 10 + ((x * 7) % 3), 5, 4, snow ? "#ffffff" : "#6fa35a");
    const [g1, g2] = grass(season, snow);
    dither(px, r.x, floor - 2, r.w, r.h - wh + 2, g1, g2, 0.28);
    for (let i = 0; i < 16; i++) px(r.x + ((i * 37) % (r.w - 4)) + 2, floor + 4 + ((i * 17) % (r.h - wh - 8)), 1, 2, g2);
    for (let x = r.x + 2; x < r.x + r.w - 2; x += 6) {
      px(x, r.y + 14, 4, wh - 14, "#f7f2e6");
      px(x + 1, r.y + 13, 2, 1, "#f7f2e6");
      px(x + 3, r.y + 14, 1, wh - 14, "#d8cfba");
    }
    px(r.x, r.y + 17, r.w, 2, "#e6dcc8");
    px(r.x, floor - 5, r.w, 2, "#e6dcc8");
    // stepping stones from the gate
    for (let i = 0; i < 4; i++) px(r.x + 6 + i * 11, floor + 10 + i * 4, 7, 3, snow ? "#cfd8df" : "#b8b2a4");
  } else {
    const [wall, wallDark] = WALL[room] ?? ["#f2eadb", "#e0d4bd"];
    const kitchen = room === "kitchen";
    px(r.x, r.y, r.w, wh, wall);
    if (kitchen) {
      // tiles
      for (let y = r.y + 12; y < floor - 3; y += 5) px(r.x, y, r.w, 1, wallDark);
      for (let x = r.x + 5; x < r.x + r.w; x += 7) px(x, r.y + 12, 1, wh - 15, wallDark);
    } else {
      // striped paper above a panelled base
      for (let x = r.x + 3; x < r.x + r.w; x += 8) px(x, r.y, 3, wh - 9, tone(wallDark, -0.35));
      px(r.x, floor - 9, r.w, 9, wallDark);
      px(r.x, floor - 10, r.w, 1, tone(wallDark, 0.18));
      for (let x = r.x + 6; x < r.x + r.w; x += 12) px(x, floor - 8, 1, 5, tone(wallDark, 0.1));
    }
    px(r.x, r.y, r.w, 2, tone(wallDark, 0.12));
    px(r.x, floor - 3, r.w, 3, "#a87a4c");
    px(r.x, floor - 3, r.w, 1, "#c99d6b");
    // floor
    if (kitchen) {
      for (let y = floor; y < r.y + r.h; y += 6)
        for (let x = r.x; x < r.x + r.w; x += 8) px(x, y, Math.min(8, r.x + r.w - x), Math.min(6, r.y + r.h - y), ((x - r.x) / 8 + (y - floor) / 6) % 2 === 0 ? "#efe9dd" : "#d3dbd6");
    } else {
      const base = room === "study" ? "#9c7048" : room === "bedroom" ? "#c39464" : "#cc9f6a";
      px(r.x, floor, r.w, r.h - wh, base);
      for (let y = floor, row = 0; y < r.y + r.h; y += 5, row++) {
        px(r.x, y, r.w, 1, tone(base, 0.13));
        for (let x = r.x + ((row * 13) % 24); x < r.x + r.w; x += 24) {
          px(x, y, 1, 5, tone(base, 0.13));
          if ((x + row) % 3 === 0) px(x + 1, y + 1, Math.min(23, r.x + r.w - x - 1), 4, tone(base, -0.07));
        }
      }
    }
    // soft shade where the wall meets the floor
    px(r.x, floor, r.w, 2, "rgba(60,35,20,0.22)");
    px(r.x, floor + 2, r.w, 2, "rgba(60,35,20,0.1)");
    // window with a view that follows the season
    const wx = r.x + Math.round(r.w * WINDOW_AT);
    const wy = r.y + 6;
    px(wx - 1, wy - 1, 18, 14, "#7a5230");
    sky.forEach((c, i) => px(wx, wy + i * 2, 16, 12 - i * 2, c));
    if (phase === "night" && sky[0] === skyColors(phase, "晴れ")[0]) {
      px(wx + 3, wy + 2, 1, 1, "#ffffff");
      px(wx + 12, wy + 4, 1, 1, "#ffffff");
    }
    px(wx, wy + 8, 16, 4, underSky(snow ? "#ffffff" : area === "海辺の町" ? "#5fa8d6" : area === "都会" ? "#9fb0c0" : grass(season, false)[0], phase, weather));
    px(wx + 7, wy, 2, 12, "#7a5230");
    px(wx, wy + 5, 16, 1, "#7a5230");
    px(wx - 2, wy + 12, 20, 2, "#a87a4c");
    const curtain = room === "kids" ? "#f08a24" : kitchen ? "#f2c14e" : room === "study" ? "#4f7a6a" : "#d9503a";
    for (const cx of [wx - 5, wx + 16]) {
      px(cx, wy - 2, 5, 16, curtain);
      px(cx + 1, wy - 2, 1, 16, tone(curtain, -0.25));
      px(cx + 4, wy - 2, 1, 16, tone(curtain, 0.2));
    }
    px(wx - 6, wy - 3, 28, 1, "#5a3a1e");
    // wall decorations
    const dx = r.x + Math.round(r.w * 0.29);
    if (room === "living") {
      // family photos and a clock
      for (const [ox, oy, c] of [[0, 9, "#9cc47a"], [11, 12, "#f2d27a"]] as const) {
        px(dx + ox, r.y + oy, 9, 7, "#5a3a1e");
        px(dx + ox + 1, r.y + oy + 1, 7, 5, c);
        px(dx + ox + 2, r.y + oy + 3, 2, 3, "#5b4a3a");
        px(dx + ox + 5, r.y + oy + 3, 2, 3, "#c0563f");
      }
      const cx = r.x + Math.round(r.w * 0.17);
      px(cx, r.y + 11, 8, 8, "#5a3a1e");
      px(cx + 1, r.y + 12, 6, 6, "#ffffff");
      px(cx + 3, r.y + 13, 1, 3, "#1f1a17");
      px(cx + 4, r.y + 15, 2, 1, "#1f1a17");
    }
    if (room === "bedroom") {
      px(dx, r.y + 9, 13, 9, "#5a3a1e");
      px(dx + 1, r.y + 10, 11, 7, "#f7c08a");
      px(dx + 1, r.y + 14, 11, 3, "#4f6f8a");
      px(dx + 7, r.y + 12, 3, 2, "#e8452c");
    }
    if (room === "kids") {
      const colors = ["#e8452c", "#f2c14e", "#4a90c2", "#f08a24", "#4c9a2a"];
      for (let i = 0; i < 6; i++) {
        px(r.x + 8 + i * 7, r.y + 12 + (i % 5 === 0 ? 0 : 1), 5, 2, colors[i % 5]);
        px(r.x + 9 + i * 7, r.y + 14, 3, 2, colors[i % 5]);
      }
      px(r.x + 6, r.y + 11, 44, 1, "#8a6038");
    }
    if (kitchen) {
      // hanging pans above the stove
      px(r.x + 3, r.y + 11, 18, 1, "#5b6670");
      px(r.x + 5, r.y + 12, 4, 4, "#8f9aa4");
      px(r.x + 11, r.y + 12, 3, 5, "#c0563f");
      px(r.x + 16, r.y + 12, 4, 3, "#5b6670");
    }
    // ceiling lamp
    const lx = r.x + Math.round(r.w * 0.5) - 3;
    if (r.w > 100) {
      px(lx + 3, r.y, 1, 4, "#5a3a1e");
      px(lx, r.y + 4, 7, 3, "#f6e0a0");
      px(lx + 1, r.y + 3, 5, 1, "#c99d6b");
    }
  }
  // room frame
  px(r.x, r.y, r.w, 1, "#1f1a17");
  px(r.x, r.y, 1, r.h, "#1f1a17");
  px(r.x + r.w - 1, r.y, 1, r.h, "#1f1a17");
  px(r.x, r.y + r.h - 1, r.w, 1, "#1f1a17");
}

const BUILDINGS: Record<Exclude<PlaceId, "park">, (snow: boolean) => HTMLCanvasElement> = { school, office, shop, cafe: house, away: station };

export function paintTown(ctx: CanvasRenderingContext2D, place: PlaceId, r: Rect, area: AreaKind, season: string, weather: World["weather"]): void {
  const snow = weather === "雪";
  const px = painter(ctx);
  const ground = r.y + r.h - 10;
  const [g1, g2] = grass(season, snow);
  if (place === "park" && area === "海辺の町") {
    const rough = weather === "台風";
    px(r.x, ground - 14, r.w, 14, rough ? "#4a7f9c" : "#5fa8d6");
    for (let i = 0; i < (rough ? 14 : 9); i++) px(r.x + ((i * 23) % (r.w - 9)), ground - 13 + ((i * 5) % 11), rough ? 8 : 5, rough ? 2 : 1, rough ? "#ffffff" : "#d6ecf7");
    dither(px, r.x, ground - 2, r.w, 12, snow ? "#eef3f7" : "#ecdcab", snow ? "#d5e0ea" : "#dcc78e", 0.3);
    const fine = ["晴れ", "くもり", "猛暑"].includes(weather);
    if (season === "夏" && fine) {
      // parasol
      px(r.x + 44, ground - 14, 1, 16, "#8a5a2b");
      for (let i = 0; i < 4; i++) px(r.x + 38 - i + 1, ground - 17 + i, 11 + i * 2, 1, i % 2 ? "#ffffff" : "#e8452c");
    } else if (season === "冬") {
      // a rowing boat pulled up on the sand
      px(r.x + 34, ground - 3, 20, 1, "#d8a070");
      px(r.x + 35, ground - 2, 18, 3, "#a86a3c");
      px(r.x + 37, ground + 1, 14, 1, "#6e4526");
      if (snow) px(r.x + 35, ground - 4, 18, 1, "#ffffff");
    } else {
      // driftwood and shells
      px(r.x + 38, ground, 13, 2, "#a08a72");
      px(r.x + 47, ground - 2, 2, 2, "#a08a72");
      for (const [x, y, c] of [[14, 2, "#ffffff"], [25, 4, "#f7b7a8"], [56, 3, "#ffffff"]] as const) px(r.x + x, ground + y, 2, 1, c);
    }
  } else if (place === "park") {
    dither(px, r.x, ground - 3, r.w, 13, g1, g2, 0.28);
    const big = tree(true, season, snow);
    const small = tree(false, season, snow);
    blit(ctx, big, r.x + 1, ground - big.height + 2);
    blit(ctx, small, r.x + r.w - small.width - 2, ground - small.height + 1);
    blit(ctx, slide(), r.x + 24, ground - 16);
    blit(ctx, bench(), r.x + 44, ground - 5);
    if (snow) {
      px(r.x + 44, ground - 6, 18, 1, "#ffffff");
      blit(ctx, snowman(), r.x + 14, ground - 8);
    }
  } else {
    dither(px, r.x, ground, r.w, 10, snow ? "#e9eef2" : "#cdc4b4", snow ? "#cfd9e2" : "#bdb4a3", 0.2);
    px(r.x, ground, r.w, 1, snow ? "#ffffff" : "#a59c8b");
    const b = BUILDINGS[place](snow);
    blit(ctx, b, r.x + r.w / 2 - b.width / 2, ground - b.height + 3);
    if (place === "shop" && weather === "猛暑") blit(ctx, iceFlag(), r.x + 1, ground - 14);
  }
  // kerb and paving joints
  px(r.x, r.y + r.h - 2, r.w, 2, "#8f887a");
  if (place !== "park") for (let x = r.x + 6; x < r.x + r.w; x += 12) px(x, ground + 4, 1, 4, "rgba(90,80,68,0.35)");
}

export function paintLamps(ctx: CanvasRenderingContext2D, groundY: number): void {
  for (const x of LAMP_XS) blit(ctx, lamp(), x - 3, groundY - 34);
}

/** Faraway scenery behind the town, by the family's area: a pale far layer and a nearer one. */
export function paintBackdrop(ctx: CanvasRenderingContext2D, ground: number, area: AreaKind, season: string, weather: World["weather"]): void {
  const snow = weather === "雪";
  const rough = weather === "台風";
  const px = painter(ctx);
  const far = "#a9c3d8";
  const near = snow ? "#dbe5ec" : season === "秋" ? "#b98f5c" : season === "冬" ? "#93a08f" : season === "春" ? "#8fb98a" : "#6fa572";
  const ridge = (top: (x: number) => number, color: string) => {
    for (let x = 0; x < VIEW_W; x++) {
      const h = Math.round(top(x));
      px(x, ground - h, 1, h, color);
    }
  };
  if (area === "都会") {
    for (let layer = 0; layer < 2; layer++) {
      const color = layer ? "#8fa9c0" : "#b4cbdd";
      for (let x = -4, i = 0; x < VIEW_W; i++) {
        const w = 12 + ((i * 7) % 10);
        const h = (layer ? 20 : 34) + ((i * 29) % 22);
        px(x, ground - h, w, h, color);
        if (i % 3 === 0) px(x + w / 2, ground - h - 4, 1, 4, color);
        if (layer) for (let y = ground - h + 3; y < ground - 4; y += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) px(wx, y, 2, 2, GLASS);
        x += w + (layer ? 3 : 0);
      }
    }
  } else if (area === "山あいの村") {
    const peak = (x: number) => 54 - Math.abs(((x + 30) % 96) - 48) * 0.75;
    ridge(peak, far);
    // white peaks
    for (let x = 0; x < VIEW_W; x++) {
      const h = peak(x);
      if (h > 44) px(x, ground - h, 1, Math.min(h - 43, 7), "#ffffff");
    }
    ridge((x) => 24 + Math.sin(x / 17) * 6 + Math.sin(x / 7) * 2, near);
  } else if (area === "海辺の町") {
    ridge((x) => 26 + Math.max(0, 14 - Math.abs(x - 300) * 0.2), far);
    px(0, ground - 24, VIEW_W, 24, rough ? "#4a7f9c" : "#5fa8d6");
    px(0, ground - 24, VIEW_W, 1, "#d6ecf7");
    for (let i = 0; i < 40; i++) px((i * 53) % VIEW_W, ground - 21 + ((i * 7) % 18), rough ? 9 : 6, rough ? 2 : 1, rough ? "#e4f0f6" : "#8cc4e6");
    if (!["晴れ", "くもり", "猛暑"].includes(weather) || season === "冬") return;
    // a sailing boat
    px(212, ground - 38, 1, 13, "#7a5230");
    for (let i = 0; i < 9; i++) px(213, ground - 37 + i, 1 + i * 0.8, 1, "#ffffff");
    px(207, ground - 26, 14, 3, "#e8452c");
  } else if (area === "下町") {
    for (let layer = 0; layer < 2; layer++) {
      const color = layer ? "#93a5b3" : "#b4c8d6";
      const h = layer ? 18 : 28;
      for (let x = layer ? -6 : 0; x < VIEW_W; x += 20) {
        px(x, ground - h, 18, h, color);
        for (let i = 0; i < 6; i++) px(x - 1 + i, ground - h - i, 20 - i * 2, 1, layer ? "#7d8f9d" : "#a3b8c8");
      }
    }
    // the old bathhouse chimney and overhead wires
    px(292, ground - 58, 6, 58, "#c4a89a");
    px(292, ground - 58, 6, 3, "#b0705a");
    for (let x = 0; x < VIEW_W; x++) px(x, ground - 50 + Math.sin(((x % 96) / 96) * Math.PI) * 5, 1, 1, "#7d8f9d");
  } else {
    ridge((x) => 36 + Math.sin(x / 38) * 8, far);
    ridge((x) => 20 + Math.sin(x / 24 + 2) * 6, near);
  }
}
