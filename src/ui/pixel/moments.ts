/**
 * Short pixel-art scenes for the big moments, played by the family members themselves.
 * Each is painted on a small canvas from the time in seconds, so it needs no state.
 */
import type { Spectacle } from "../../sim/spectacle";
import type { AreaKind, HomeKind, Member, World } from "../../sim/types";
import type { dayPhase } from "../layout";
import { densityOf, heightOf, type Paint, refined, tone, widthOf } from "./art";
import { built, type Pen } from "./builder";
import { framesFor } from "./characters";
import { tree } from "./nature";
import { browOf, neckOf } from "./people";
import { paintRoom, paintTown, sheets, type Layers } from "./scenery";
import { skyColors } from "./sky";

export const MOMENT_W = 176;
export const MOMENT_H = 84;
const FLOOR = 74; // where feet go

type Kind = Spectacle["kind"];
export interface Moment {
  kind: Kind;
  cast: Member[];
  season: string;
  area: AreaKind;
  homeKind: HomeKind;
  phase: ReturnType<typeof dayPhase>;
  weather: World["weather"];
}

type Ctx = CanvasRenderingContext2D;
const painter = (ctx: Ctx): Paint => (x, y, w, h, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** Canvas pixels for each pixel of the picture; `paintMoment` scales to it, so callers keep drawing in picture pixels. */
export const MOMENT_SHARP = 4;
const smoothed = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
const smooth = (img: HTMLCanvasElement): HTMLCanvasElement => {
  if (densityOf(img) > 1) return img;
  const made = smoothed.get(img) ?? refined(img, 3, true);
  smoothed.set(img, made);
  return made;
};
const blit = (ctx: Ctx, img: HTMLCanvasElement, cx: number, base: number) =>
  ctx.drawImage(smooth(img), Math.round(cx - widthOf(img) / 2), Math.round(base - heightOf(img)), widthOf(img), heightOf(img));
/** A backdrop painted pixel by pixel, drawn with smooth contours; painted once for each moment. */
const backdrops = new WeakMap<Moment, Map<string, HTMLCanvasElement>>();
function backdrop(ctx: Ctx, m: Moment, name: string, w: number, h: number, paint: (g: Ctx, layers: Layers) => void): void {
  const made = backdrops.get(m) ?? new Map<string, HTMLCanvasElement>();
  backdrops.set(m, made);
  let img = made.get(name);
  if (!img) {
    const layers = sheets(w, h, 3);
    paint(layers.plain, layers);
    img = layers.flat();
    made.set(name, img);
  }
  ctx.drawImage(img, 0, 0, w, h);
}
const lazy = (make: () => HTMLCanvasElement) => {
  let c: HTMLCanvasElement | undefined;
  return () => (c ??= make());
};

const crib = lazy(() => built(30, 17, (px) => {
  px.round(2, 8.4, 26, 6, 1, "#fff4e8");
  px.round(2, 8.4, 26, 1.6, 0.8, "#f7c6d0");
  for (let x = 4.6; x < 27; x += 3.6) px.round(x, 4, 1.1, 10, 0.4, "#d9ad78");
  px.round(1, 2.6, 28, 2, 0.9, "#d9ad78");
  px.round(1, 13, 28, 2, 0.8, "#b98a5a");
  for (const x of [0, 27.6]) {
    px.round(x, 0.6, 2.4, 16.4, 0.8, "#b98a5a");
    px.disc(x + 1.2, 0.8, 1.4, "#d9ad78");
  }
}));
const cake = lazy(() => built(22, 15, (px) => {
  px.oval(11, 14.1, 11, 0.9, "#c9ced6");
  px.round(1.4, 7, 19.2, 7, 1, "#fff4e8");
  px(1.4, 11.2, 19.2, 0.5, "#f3d9c4");
  px.round(1.2, 6.4, 19.6, 2.6, 1.1, "#f7a8b8");
  for (const [x, h] of [[2.4, 2.4], [5.4, 1.4], [8.4, 3], [11.6, 1.6], [14.8, 2.6], [17.8, 1.6]]) px.round(x, 7.4, 1.9, h + 1, 0.95, "#f7a8b8");
  for (const x of [5.5, 10.5, 15.5]) {
    px.round(x - 0.45, 2.4, 0.9, 4.4, 0.3, "#4a90c2");
    for (const y of [3.4, 4.8]) px(x - 0.45, y, 0.9, 0.5, "#ffffff");
  }
  for (const x of [3.4, 8, 13, 17.8]) {
    px.shape([[x - 1.1, 5.2], [x + 1.1, 5.2], [x, 7]], "#e8452c");
    px.oval(x, 5.1, 0.9, 0.35, "#4c9a2a");
  }
}));
const table = lazy(() => built(44, 13, (px) => {
  for (const x of [3, 37.6]) px.shape([[x, 3], [x + 3.4, 3], [x + 2.8, 13], [x + 0.6, 13]], "#9a6536");
  px.round(0, 0, 44, 3.6, 1.3, "#c98d55");
  px.round(0.6, 3, 42.8, 1, 0.5, "#9a6536");
}));
const arch = lazy(() => built(66, 58, (px) => {
  // a round arch on two posts, wound with leaves and roses
  const at = (k: number, r = 29): [number, number] => [33 - Math.cos(k * Math.PI) * r, 32 - Math.sin(k * Math.PI) * r];
  const curve: [number, number][] = [[4, 58]];
  for (let i = 0; i <= 24; i++) curve.push(at(i / 24));
  curve.push([62, 58]);
  px.line(curve, 2.4, "#ffffff");
  px.line(curve.map(([x, y]) => [x - 0.5, y - 0.4]), 0.5, "#e3e8ec");
  const spots: [number, number][] = [];
  for (let y = 54; y > 33; y -= 4.6) spots.push([4, y], [62, y - 1.4]);
  for (let i = 0; i <= 17; i++) spots.push(at(i / 17));
  spots.forEach(([x, y], i) => {
    for (const [dx, dy] of [[-1.7, 0.9], [1.6, 1], [0.2, -1.8]]) px.oval(x + dx, y + dy, 1.8, 1.1, i % 2 ? "#6fa35a" : "#588a46");
  });
  spots.forEach(([x, y], i) => {
    if (i < 10 && i % 2) return;
    const c = ["#f7a8b8", "#e8452c", "#ffffff"][i % 3];
    px.disc(x, y, 1.9, c);
    px.disc(x + 0.2, y + 0.1, 1.1, tone(c, 0.14));
    px.disc(x, y - 0.1, 0.55, tone(c, -0.35));
  });
}));
const candle = lazy(() => built(5, 12, (px) => {
  px.fade(1.3, 0, 2.4, 10, ["#fff9ee", "#f1dfc6"]);
  px.oval(2.5, 0.3, 1.2, 0.4, "#ffffff");
  px.round(3.1, 0.2, 0.7, 2.6, 0.35, "#fffaf0");
  px.round(0, 9.8, 5, 1, 0.5, "#c08a4a");
  px.round(1, 10.6, 3, 1.4, 0.4, "#8a5a2b");
}));
const lilies = lazy(() => built(16, 16, (px) => {
  for (const x of [3.6, 8, 12.4]) px.line([[8, 10.5], [x, 5]], 0.6, "#4c9a2a");
  for (const x of [3, 13]) px.shape([[8, 10], [x, 7.4], [x + (x < 8 ? 2 : -2), 9.8]], "#5fa843");
  px.shape([[5, 9.4], [11, 9.4], [11.4, 12], [10, 16], [6, 16], [4.6, 12]], "#9fb6cc");
  px.round(5.7, 10.4, 0.9, 4, 0.4, "#c9d8e6");
  for (const [x, y] of [[8, 2.4], [3, 4.6], [13, 4.6], [5.8, 7], [10.4, 7]]) {
    for (let p = 0; p < 6; p++) {
      const [dx, dy] = [Math.cos(p * 1.047 + 0.5), Math.sin(p * 1.047 + 0.5)];
      px.shape([[x, y], [x + dx * 1.4 - dy * 0.75, y + dy * 1.4 + dx * 0.75], [x + dx * 2.6, y + dy * 2.6], [x + dx * 1.4 + dy * 0.75, y + dy * 1.4 - dx * 0.75]], p % 2 ? "#ffffff" : "#f1f0ea");
    }
    px.disc(x, y, 0.65, "#ffd76a");
  }
}));
const boxes = lazy(() => built(26, 20, (px) => {
  // cardboard with tape over the lid
  for (const [x, y, w, h, c] of [[0, 8, 15, 12, "#c98d55"], [14, 11, 12, 9, "#b57a45"], [3, 0, 10, 8, "#d9a066"]] as const) {
    px.round(x, y, w, h, 0.5, c);
    px(x, y + 1.9, w, 0.3, tone(c, 0.25));
    px(x + w / 2 - 1, y, 2, h * 0.55, "#ecdcb8");
    px.round(x + 1, y + h - 2.4, w * 0.28, 1.4, 0.2, tone(c, 0.2));
  }
}));
/** A moving van, facing right. */
const van = lazy(() => built(44, 27, (px) => {
  px.round(0, 1, 29, 21, 1.4, "#f6f1e6");
  px.fade(1, 15, 27, 6, ["#efe6d4", "#dccfb8"]);
  px(0.6, 8, 27.8, 4, "#e8743b");
  px.shape([[10, 13.6], [14.5, 10], [19, 13.6], [17.6, 13.6], [17.6, 17.4], [11.4, 17.4], [11.4, 13.6]], "#c8402f"); // a house on its side
  px(13.4, 14.6, 2.2, 2.8, "#f6f1e6");
  px.round(29.6, 7, 13.4, 15, 2.4, "#e8743b");
  px.shape([[33, 9], [39.4, 9], [41.6, 14.2], [33, 14.2]], "#bfe2f2");
  px(30.8, 16, 2.4, 0.7, "#8a3a1c");
  px.oval(42.2, 18, 0.9, 1.3, "#ffe9a8");
  px.round(0, 21, 43.6, 2, 0.8, "#4a4048");
  for (const x of [8, 35.5]) {
    px.disc(x, 22.8, 3.8, "#2b2430");
    px.disc(x, 22.8, 1.7, "#c9ced6");
  }
}));
const blossom = lazy(() => tree(true, "春"));
/** The lottery drum: a stand, and a wheel that turns around its middle (15, 15). */
const drumStand = lazy(() => built(32, 34, (px) => {
  for (const x of [5, 25]) px.shape([[15, 12], [17, 12], [x + 2.6, 34], [x - 0.6, 34]], "#8a5a2b");
  px.round(3, 32.4, 26, 1.6, 0.6, "#6b4526");
}));
const drumWheel = lazy(() => built(30, 30, (px) => {
  const eight = (r: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [15 + Math.cos((i + 0.5) * 0.7854) * r, 15 + Math.sin((i + 0.5) * 0.7854) * r]);
  px.shape(eight(13), "#e8452c");
  px.shape(eight(9.6), "#fff4e8");
  for (const [x, y] of eight(12.4)) px.line([[15, 15], [x, y]], 0.8, "#f2c14e");
  px.disc(15, 15, 2.2, "#c43a24");
}));
/** The tray the balls roll into. */
const tray = lazy(() => built(17, 5, (px) => {
  px.shape([[0.6, 1], [16.4, 1], [14.6, 4.6], [2.4, 4.6]], "#a8743c");
  px.round(0, 0.4, 17, 1.3, 0.6, "#c99a5c");
}));
/** A wooden floor seen from the front. */
const boards = lazy(() => built(MOMENT_W, MOMENT_H - 68, (px) => {
  px.fade(0, 0, MOMENT_W, MOMENT_H - 68, ["#a06c38", "#7d5128"]);
  px(0, 0, MOMENT_W, 1, "#c99a66");
  for (const [x, slant] of [[14, -6], [52, -3], [88, 0], [124, 3], [162, 6]]) px.line([[x, 1], [x + slant, MOMENT_H - 68]], 0.4, "#6e4520");
}));
/** The red and white cloth hung for good occasions, with a wavy hem. */
const festiveCloth = lazy(() => built(MOMENT_W, 22, (px) => {
  for (let i = 0; i < 16; i++) {
    const c = i % 2 ? "#fbf5ea" : "#d8392a";
    px(i * 11, 0, 11.2, 17, c);
    px.oval(i * 11 + 5.5, 17, 5.6, 3.6, c);
    px(i * 11 + 8.4, 0, 2.6, 17, i % 2 ? "#e6dccb" : "#b92c20");
  }
  px(0, 0, MOMENT_W, 2, "#8a5a2b");
}));

const frame = lazy(() => built(34, 42, (px) => {
  px.round(0, 0, 34, 42, 1, "#8a5a2b");
  px.round(0.7, 0.7, 32.6, 40.6, 0.7, "#a8743c");
  px.round(1.6, 1.6, 30.8, 38.8, 0.3, "#6b4320");
  px.fade(2, 2, 30, 38, ["#f1ebdd", "#ddd4c0"]);
}));
const altar = lazy(() => built(52, 18, (px) => {
  px(2, 3, 48, 15, "#8a5a2b");
  for (const x of [4, 27]) {
    px.round(x, 5.6, 21, 10, 0.6, "#75491f");
    px.round(x + 0.6, 6.3, 19.8, 8.8, 0.5, "#96642f");
  }
  px.round(0, 0, 52, 3.8, 1, "#b98a5a");
  px.round(0.8, 0.4, 50.4, 0.8, 0.4, "#d4a877");
}));

/** A round spot of colour. */
function dot(ctx: Ctx, x: number, y: number, r: number, color: string | CanvasGradient): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
}

/** A candle flame that stands on `foot` and leans a little. */
function flame(ctx: Ctx, x: number, foot: number, size: number, lean: number): void {
  for (const [k, color] of [[1, "#ffb23e"], [0.55, "#fff6d2"]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + lean * k, foot - size * 2.2 * k);
    ctx.quadraticCurveTo(x + size * 0.95 * k, foot - size * 0.6 * k, x, foot);
    ctx.quadraticCurveTo(x - size * 0.95 * k, foot - size * 0.6 * k, x + lean * k, foot - size * 2.2 * k);
    ctx.fill();
  }
}

/** Falling bits of paper, petals or coins: the same path every time, only the look differs. */
function rain(ctx: Ctx, t: number, n: number, colors: string[], speed: number, w = 2, h = 1): void {
  for (let i = 0; i < n; i++) {
    const fall = (t * speed * (0.7 + ((i * 13) % 10) / 16) + i * 29) % (MOMENT_H + 10);
    ctx.save();
    ctx.translate(((i * 47) % MOMENT_W) + Math.sin(t * 2 + i) * 4, fall - 5);
    ctx.rotate(Math.sin(t * 3 + i * 1.7) * 0.9 + i);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.62, Math.max(0.35, h * 0.62 * (0.55 + 0.45 * Math.abs(Math.cos(t * 4 + i)))), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The soft shadow at someone's feet. */
function shadow(ctx: Ctx, x: number, base: number): void {
  ctx.fillStyle = "rgba(40,28,20,0.24)";
  ctx.beginPath();
  ctx.ellipse(x, base, 6.5, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Draws what a person wears for the day, on someone whose feet are at `x`, `foot`. */
type Wear = (ctx: Ctx, m: Member, x: number, foot: number) => void;

/** A round bunch of flowers held in both hands. */
function bouquet(ctx: Ctx, hx: number, hy: number): void {
  for (const [dx, dy] of [[-2.6, 1], [2.6, 1], [0, 2.6]]) dot(ctx, hx + dx, hy + dy, 1.5, "#5b8a4a");
  for (const [dx, dy, c] of [[-1.7, 0, "#ffffff"], [1.7, 0, "#ffffff"], [0, -1.3, "#f7a8b8"], [0, 1.2, "#e8627a"]] as const) {
    dot(ctx, hx + dx, hy + dy, 1.75, tone(c, 0.25));
    dot(ctx, hx + dx, hy + dy, 1.5, c);
  }
}

/** The one who made it holds the flowers the family brought. */
const congratulated: Wear = (ctx, m, x, foot) => {
  const neck = neckOf(m);
  if (neck) bouquet(ctx, x + neck.x, foot - neck.up + 8.6);
};

/** A veil, flowers in the hair and a bouquet for her; a bow tie and a flower at the chest for him. */
const weddingWear: Wear = (ctx, m, x, foot) => {
  const [brow, neck] = [browOf(m), neckOf(m)];
  if (!brow || !neck) return;
  const [bx, by, ny] = [x + brow.x, foot - brow.up, foot - neck.up];
  if (m.sex === "male") {
    ctx.fillStyle = "#f6f3ea";
    ctx.strokeStyle = "#2b2430";
    ctx.lineWidth = 0.35;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + neck.x, ny + 1.6);
      ctx.lineTo(x + neck.x + s * 2.2, ny + 0.4);
      ctx.lineTo(x + neck.x + s * 2.2, ny + 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    dot(ctx, x + neck.x, ny + 1.6, 0.6, "#d9d2c2");
    dot(ctx, x + neck.x + 3.1, ny + 5, 1, "#ffffff");
    dot(ctx, x + neck.x + 3.1, ny + 5, 0.4, "#f2c14e");
    return;
  }
  const half = neck.wide / 2;
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  for (const s of [-1, 1]) {
    // The veil falls beside the face, down to the elbows.
    ctx.beginPath();
    ctx.moveTo(bx, by - brow.crown * 0.92);
    ctx.bezierCurveTo(bx + s * half * 1.5, by - brow.crown, bx + s * half * 1.75, by + 4, bx + s * half * 1.7, ny + 8);
    ctx.quadraticCurveTo(bx + s * half * 1.3, ny + 9.4, bx + s * half * 1.02, ny + 7);
    ctx.bezierCurveTo(bx + s * half * 1.15, ny, bx + s * half * 1.2, by, bx, by - brow.crown * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  for (const [i, c] of ["#ffffff", "#f7a8b8", "#ffffff", "#f7a8b8", "#ffffff"].entries()) {
    const a = (i - 2) * 0.42;
    const [fx, fy] = [bx + Math.sin(a) * half * 1.05, by - brow.crown * 0.62 + (1 - Math.cos(a)) * 5];
    dot(ctx, fx, fy, 1.25, "#5b7a4a");
    dot(ctx, fx, fy, 1.05, c);
    dot(ctx, fx, fy, 0.35, "#f2c14e");
  }
  bouquet(ctx, x + neck.x, ny + 8.6);
};

/** A paper cone for everyone at a birthday. */
const partyHat: Wear = (ctx, m, x, foot) => {
  const brow = browOf(m);
  if (!brow) return;
  const color = PARTY[[...m.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 3];
  const [bx, top, wide] = [x + brow.x, foot - brow.up - brow.crown, brow.wide * 0.36];
  const foot2 = top + brow.crown * 0.42;
  ctx.beginPath();
  ctx.moveTo(bx, top - 6.5);
  ctx.lineTo(bx + wide, foot2);
  ctx.quadraticCurveTo(bx, foot2 + 1.3, bx - wide, foot2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#fff6e0";
  for (const y of [0.35, 0.72]) ctx.fillRect(bx - wide, top - 6.5 + (foot2 - top + 6.5) * y, wide * 2, 1.2);
  ctx.restore();
  ctx.strokeStyle = "#2b2430";
  ctx.lineWidth = 0.5;
  ctx.stroke();
  dot(ctx, bx, top - 6.6, 1.4, "#2b2430");
  dot(ctx, bx, top - 6.6, 1, "#f2c14e");
};

/** Companions have no sitting picture that fits among people. */
const isPet = (m: Member) => m.role === "犬" || m.role === "猫" || m.role === "ロボット";

/** More people than this stand in two rows. */
const FRONT_ROW = 7;

/** The people in a row, each with the frame for this instant. `x` is the middle of the row. */
function row(ctx: Ctx, cast: Member[], x: number, t: number, how: "calm" | "hop" | "talk" | "hold" | "sit", gap = 20, base = FLOOR, wear?: Wear, raised?: { id: string; by: number }): void {
  if (cast.length > FRONT_ROW) {
    const front = Math.ceil(cast.length / 2);
    row(ctx, cast.slice(front), x + gap / 2, t, how, gap, base - 11, wear, raised); // seen between the shoulders
    return row(ctx, cast.slice(0, front), x, t, how, gap, base, wear, raised);
  }
  cast.forEach((m, i) => {
    const f = framesFor(m);
    const blink = Math.floor(t * 3 + i * 5) % 11 === 0 ? 1 : 0;
    const beat = Math.floor(t * 5 + i) % 2;
    const img = how === "talk" ? f.talk[beat] : how === "hold" ? f.hold[blink] : how === "sit" && !isPet(m) ? f.sit[blink % f.sit.length] : f.front[blink];
    const hop = how === "hop" ? Math.round(Math.abs(Math.sin(t * 5 + i * 0.9)) * 5) : 0;
    const foot = base + 1 - hop - (m.id === raised?.id ? raised.by : 0);
    const cx = x + (i - (cast.length - 1) / 2) * gap;
    shadow(ctx, cx, base);
    blit(ctx, img, cx, foot);
    wear?.(ctx, m, Math.round(cx - widthOf(img) / 2) + widthOf(img) / 2, Math.round(foot - heightOf(img)) + heightOf(img));
  });
}

/** A red cloth on the grass, wider toward the viewer. */
function picnicCloth(ctx: Ctx, x: number, w: number, top: number, bottom: number): void {
  const shape = (grow: number, drop: number) => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 5 - grow, top - grow);
    ctx.lineTo(x + w / 2 - 5 + grow, top - grow);
    ctx.lineTo(x + w / 2 + grow, bottom + grow + drop);
    ctx.lineTo(x - w / 2 - grow, bottom + grow + drop);
    ctx.closePath();
  };
  shape(0.5, 1);
  ctx.fillStyle = "#5c1f1c";
  ctx.fill();
  shape(0, 0);
  ctx.fillStyle = "#c8402f";
  ctx.fill();
  shape(-1.4, 0);
  ctx.strokeStyle = "#f0c36a";
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

/** Lunch for a day out: a lacquered box with its lid off, rice balls, and dumplings on a plate. */
const picnicFood = lazy(() => built(50, 11, (px) => {
  px.round(15, 2.4, 20, 8, 1, "#3a2028");
  px.round(16.2, 3.2, 17.6, 3.6, 0.6, "#c8402f");
  px.round(16.8, 3.5, 5, 2.8, 0.6, "#f2c14e"); // egg
  px.round(22.6, 3.5, 5, 2.8, 0.6, "#6fa35a"); // greens
  for (const x of [29.2, 32]) px.oval(x, 4.9, 1.3, 1.3, "#f0906a"); // prawns
  px(16, 8.2, 18, 0.7, "#d8a24a");
  for (const x of [3.5, 9.5]) {
    px.shape([[x, 3.6], [x + 2.8, 9.4], [x - 2.8, 9.4]], "#fffaf0");
    px(x - 1.1, 7, 2.2, 2.4, "#2f3a34");
  }
  px.oval(43.5, 9, 6, 1.5, "#e8eef2");
  for (const [x, c] of [[40, "#f7a8b8"], [43.5, "#fffaf0"], [47, "#9cc27a"]] as const) px.oval(x, 6.9, 1.7, 1.7, c);
}));

/** Paper lanterns on a string across the garden, swaying a little. */
function lanterns(ctx: Ctx, from: number, to: number, y: number, t: number): void {
  const n = 7;
  const at = (k: number): [number, number] => [from + (to - from) * k, y + Math.sin(k * Math.PI) * 7];
  ctx.strokeStyle = "#4a3428";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) ctx.lineTo(...at(i / 24));
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const [lx, ly] = at((i + 0.5) / n);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(Math.sin(t * 1.6 + i) * 0.07);
    const glow = ctx.createRadialGradient(0, 5, 1, 0, 5, 9);
    glow.addColorStop(0, "rgba(255,214,130,0.45)");
    glow.addColorStop(1, "rgba(255,214,130,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-9, -4, 18, 18);
    const oval = (rx: number, ry: number, c: string) => {
      ctx.beginPath();
      ctx.ellipse(0, 5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = c;
      ctx.fill();
    };
    oval(3.9, 4.6, "#5c1f1c");
    oval(3.4, 4.1, i % 2 ? "#fff1d6" : "#e8604a");
    ctx.fillStyle = "rgba(92,31,28,0.3)";
    for (const dy of [-1.8, 0, 1.8]) ctx.fillRect(-3, 5 + dy, 6, 0.35);
    ctx.fillStyle = "#3a2028";
    ctx.fillRect(-1.5, 0.1, 3, 1);
    ctx.fillRect(-1.5, 8.9, 3, 1);
    ctx.restore();
  }
}

/** Room for each person under the table. */
const SHELTER_GAP = 16;
const TABLE_UP = 36; // from the floor to the top of the table

const shelterWide = (people: number) => people * SHELTER_GAP + 20;

/** A dining table seen from the front, `w` wide, standing on `foot`. */
function bigTable(ctx: Ctx, x: number, foot: number, w: number): void {
  const [left, top] = [Math.round(x - w / 2), foot - TABLE_UP];
  const part = (px: number, py: number, pw: number, ph: number, c: string) => {
    ctx.fillStyle = "#3a2418";
    ctx.fillRect(px - 0.6, py - 0.6, pw + 1.2, ph + 1.2);
    ctx.fillStyle = c;
    ctx.fillRect(px, py, pw, ph);
  };
  for (const lx of [left + 2, left + w - 6]) {
    part(lx, top + 5, 4, TABLE_UP - 4, "#96602f");
    ctx.fillStyle = "#b57a42";
    ctx.fillRect(lx, top + 5, 1.2, TABLE_UP - 4);
  }
  part(left + 4, top + 5, w - 8, 3, "#85532a");
  part(left, top, w, 5, "#b57a42");
  ctx.fillStyle = "#d09a5e";
  ctx.fillRect(left, top, w, 1.6);
}

/** Everyone crouching under the table, uneasy, close to one another. */
function shelter(ctx: Ctx, cast: Member[], x: number, t: number): void {
  const w = shelterWide(cast.length);
  ctx.fillStyle = "rgba(20,12,16,0.35)";
  ctx.fillRect(x - w / 2 + 4, FLOOR - TABLE_UP + 6, w - 8, TABLE_UP - 6);
  cast.forEach((m, i) => {
    const f = framesFor({ ...m, feelings: { joy: 0, sorrow: 40, worry: 90 } });
    const cx = x + (i - (cast.length - 1) / 2) * SHELTER_GAP;
    const shiver = t < 3 ? Math.sin(t * 40 + i * 2) * 0.4 : 0;
    blit(ctx, isPet(m) ? f.front[0] : f.sit[0], cx + shiver, FLOOR + 1);
  });
  bigTable(ctx, x, FLOOR + 2, w);
}

/** Puts the first person, whose day it is, in the middle of the row. */
function centred(cast: Member[]): Member[] {
  const [star, ...rest] = cast;
  if (!star) return cast;
  const front = cast.length > FRONT_ROW ? Math.ceil(cast.length / 2) : cast.length;
  const at = Math.floor((front - 1) / 2);
  return [...rest.slice(0, at), star, ...rest.slice(at)];
}

/** Splits a group into two halves so something can stand between them. */
const halves = <T,>(list: T[]): [T[], T[]] => [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))];
function around(ctx: Ctx, cast: Member[], t: number, how: "calm" | "hop" | "talk", space: number): void {
  // Three a side fit; the others stand behind them.
  const [front, back] = [cast.slice(0, 6), cast.slice(6)];
  if (back.length) sides(ctx, back, t, how, space + 16, FLOOR - 11);
  sides(ctx, front, t, how, space, FLOOR);
}
function sides(ctx: Ctx, cast: Member[], t: number, how: "calm" | "hop" | "talk", space: number, base: number): void {
  const [left, right] = halves(cast);
  const gap = Math.min(20, (MOMENT_W / 2 - space / 2 - 4) / Math.max(1, left.length)); // stay inside the picture
  row(ctx, left, MOMENT_W / 2 - space / 2 - (left.length * gap) / 2, t, how, gap, base);
  row(ctx, right, MOMENT_W / 2 + space / 2 + (right.length * gap) / 2, t, how, gap, base);
}

const full = { x: 0, y: 0, w: MOMENT_W, h: MOMENT_H };
const PARTY = ["#e8452c", "#f2c14e", "#4a90c2", "#ffffff", "#6fa35a"];

/** How long each scene stays, in seconds. The heavier the moment, the longer. */
export const MOMENT_SECONDS: Record<Kind, number> = { birth: 9, death: 11, wedding: 9, newYear: 7, quake: 7, birthday: 7, move: 7, career: 7, fortune: 7 };
/** A picture that shows the scene at its height, for people who prefer no motion. */
export const STILL_AT = 5;

/** Paints the scene `t` seconds in: it opens, comes to its turning point, and closes. */
export function paintMoment(ctx: Ctx, m: Moment, t: number): void {
  const px = painter(ctx);
  const mid = MOMENT_W / 2;
  const cast = m.cast.slice(0, 13);
  const snow = m.weather === "雪";
  const outside = { phase: m.phase, weather: m.weather };
  const room = (id: "kids" | "garden" | "living" | "kitchen") => {
    const r = full;
    backdrop(ctx, m, id, MOMENT_W, MOMENT_H, (_, g) => paintRoom(g, id, r, m.season, snow, m.area, outside, m.homeKind));
    if (m.phase !== "night") return;
    // Lit rooms stay warm at night; the garden does not.
    ctx.fillStyle = id === "garden" ? "rgba(11,16,48,0.45)" : "rgba(60,36,40,0.2)";
    ctx.fillRect(r.x, r.y, r.w, r.h);
  };
  const sky = () => {
    const air = ctx.createLinearGradient(0, 0, 0, 68);
    skyColors(m.phase, m.weather).forEach((c, i, all) => air.addColorStop(i / (all.length - 1), c));
    ctx.fillStyle = air;
    ctx.fillRect(0, 0, MOMENT_W, 68);
  };
  /** Towns are painted in daylight; this brings them to the hour. */
  const dim = () => {
    if (m.phase === "day" || m.phase === "dawn") return;
    ctx.fillStyle = m.phase === "night" ? "rgba(11,16,48,0.42)" : "rgba(201,85,63,0.18)";
    ctx.fillRect(0, 0, MOMENT_W, MOMENT_H);
  };
  ctx.setTransform(MOMENT_SHARP, 0, 0, MOMENT_SHARP, 0, 0);
  ctx.clearRect(0, 0, MOMENT_W, MOMENT_H);
  switch (m.kind) {
    case "birth": {
      // They wait around the crib; then the baby is there.
      const born = 2.6;
      room("kids");
      const [babies, others] = [cast.filter((c) => c.age < 1), cast.filter((c) => c.age >= 1)];
      around(ctx, others, t, t < born ? "calm" : t < born + 2 ? "hop" : "calm", 40);
      if (t >= born) {
        const up = Math.max(0, 1 - (t - born) * 2.5) * 10;
        for (const b of babies.slice(0, 1)) blit(ctx, framesFor(b).front[Math.floor(t * 2) % 5 === 0 ? 1 : 0], mid, FLOOR - 7 + up - Math.round(Math.abs(Math.sin(t * 3)) * 2));
      }
      blit(ctx, crib(), mid, FLOOR + 3);
      if (t < born) dots(ctx, mid - 5, FLOOR - 24, t);
      else {
        sparkle(ctx, mid, FLOOR - 16, t - born);
        for (let i = 0; i < 4; i++) heart(ctx, mid - 18 + i * 11 + Math.sin(t * 2 + i) * 3, 48 - (((t - born) * 12 + i * 11) % 40));
      }
      break;
    }
    case "wedding": {
      // The two walk in from either side and meet under the arch.
      const meet = 2.8;
      room("garden");
      const [pair, guests] = [cast.slice(0, 2), cast.slice(2)];
      blit(ctx, arch(), mid, FLOOR + 1);
      around(ctx, guests, t, t < meet ? "calm" : "hop", 72);
      if (t < meet) {
        pair.forEach((p, i) => walk(ctx, p, i ? MOMENT_W + 10 : -10, mid + (i ? 9.5 : -9.5), t, meet, weddingWear));
        break;
      }
      row(ctx, pair, mid, t, "calm", 19, FLOOR, weddingWear);
      sparkle(ctx, mid, 34, t - meet);
      heart(ctx, mid - 2, 30 + Math.sin(t * 3) * 2);
      rain(ctx, t - meet, 34, ["#ffffff", "#ffc4d2", "#f7a8b8"], 22);
      break;
    }
    case "death": {
      // No colour and little movement: a quiet night with candles, and a light that goes up to be a star.
      px(0, 0, MOMENT_W, MOMENT_H, "#171a2e");
      px(0, 62, MOMENT_W, 22, "#23263d");
      px(0, 62, MOMENT_W, 1, "#33375a");
      for (let i = 0; i < 26; i++) {
        const glimmer = 0.45 + 0.4 * Math.sin(t * 1.3 + i * 2.1);
        dot(ctx, ((i * 53) % MOMENT_W) + 0.5, ((i * 19) % 44) + 0.5, 0.35 + (i % 3) * 0.13, `rgba(201,207,238,${glimmer.toFixed(2)})`);
      }
      const [gone, family] = [cast.slice(0, 1), cast.slice(1)];
      blit(ctx, frame(), mid, 55);
      for (const g of gone) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(mid - 15, 14, 30, 38);
        ctx.clip();
        // The face fills the frame, as in a real portrait: from a good day, not from the last one.
        const img = framesFor({ ...g, sickDays: 0, feelings: { ...g.feelings, joy: 80, sorrow: 0 } }).front[0];
        const neck = neckOf(g);
        const grow = neck ? 15 / neck.wide : 1.3;
        const foot = neck ? 39 + neck.up * grow : 51;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, mid - (widthOf(img) / 2 + (neck?.x ?? 0)) * grow, foot - heightOf(img) * grow, widthOf(img) * grow, heightOf(img) * grow);
        ctx.restore();
      }
      blit(ctx, altar(), mid, 75);
      for (const s of [-1, 1]) {
        blit(ctx, candle(), mid + s * 22, 57);
        flame(ctx, mid + s * 22, 45, 2.2 + Math.sin(t * 9 + s) * 0.25, Math.sin(t * 5 + s * 2) * 0.35);
      }
      blit(ctx, lilies(), mid, 72);
      around(ctx, family, t, "calm", 58);
      const rise = Math.min(1, Math.max(0, (t - 3) / 4));
      if (rise > 0) {
        const at = (k: number): [number, number] => [mid + 16 + k * 30 + Math.sin(k * 9) * 3, 34 - k * 28];
        const [x, y] = at(rise);
        // the way it came, fading behind it
        if (rise < 1) for (let i = 1; i < 14; i++) if (rise > i * 0.016) dot(ctx, ...at(rise - i * 0.016), 0.75 - i * 0.045, `rgba(255,210,116,${(0.6 - i * 0.042).toFixed(2)})`);
        const size = rise < 1 ? 2.4 : 4 + Math.sin(t * 2.4) * 0.8;
        const halo = ctx.createRadialGradient(x, y, 0, x, y, size * 1.8);
        halo.addColorStop(0, "rgba(255,240,184,0.55)");
        halo.addColorStop(1, "rgba(255,240,184,0)");
        dot(ctx, x, y, size * 1.8, halo);
        ctx.fillStyle = "#fff6d2";
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const far = i % 2 ? size * 0.2 : size;
          ctx.lineTo(x + Math.sin(i * 0.7854) * far, y - Math.cos(i * 0.7854) * far);
        }
        ctx.fill();
      }
      break;
    }
    case "newYear": {
      // The dark lifts from the garden, and the family is out under the blossoms with a packed lunch.
      backdrop(ctx, m, "wedding", MOMENT_W, MOMENT_H, (_, g) => paintRoom(g, "garden", full, "春", false, m.area));
      blit(ctx, blossom(), 20, 62);
      blit(ctx, blossom(), MOMENT_W - 20, 62);
      lanterns(ctx, -4, MOMENT_W + 4, 8, t);
      const seats = cast.length > FRONT_ROW ? Math.ceil(cast.length / 2) : cast.length;
      picnicCloth(ctx, mid, Math.max(76, seats * 18 + 24), FLOOR - (cast.length > FRONT_ROW ? 19 : 11), FLOOR + 6);
      row(ctx, cast, mid, t, "sit", 18, FLOOR - 4);
      blit(ctx, picnicFood(), mid, FLOOR + 5);
      const dark = Math.max(0, 1 - t / 2.6);
      if (dark > 0) px(0, 0, MOMENT_W, MOMENT_H, `rgba(20,26,58,${(dark * 0.7).toFixed(3)})`);
      else rain(ctx, t - 2.6, 46, ["#ffc4d2", "#ffe1e8", "#f7a8b8"], 14);
      break;
    }
    case "quake": {
      const shake = t < 3 ? Math.round(Math.sin(t * 46) * 3) : 0;
      ctx.setTransform(MOMENT_SHARP, 0, 0, MOMENT_SHARP, shake * MOMENT_SHARP, t < 3 ? Math.round(Math.cos(t * 39)) * MOMENT_SHARP : 0);
      // A little larger than the picture, so the shaking never shows its edge.
      ctx.save();
      ctx.translate(-4, -2);
      ctx.scale((MOMENT_W + 8) / MOMENT_W, (MOMENT_H + 4) / MOMENT_H);
      room("living");
      ctx.restore();
      // The lights go out, and come back when it is over.
      const lit = t > 4.4 || (t > 4 && Math.floor(t * 12) % 2 === 0);
      if (!lit) px(-4, -2, MOMENT_W + 8, MOMENT_H + 4, "rgba(9,14,52,0.42)");
      // They wait it out under the big table, then come out and find each other.
      const under = cast.slice(0, 9);
      if (t < 4.4) shelter(ctx, under, mid, t);
      else {
        bigTable(ctx, mid, FLOOR - 9, shelterWide(under.length));
        row(ctx, cast, mid, t, "calm", 17);
      }
      rain(ctx, t, t < 3 ? 22 : 6, ["#d8ccb8", "#b7aa94"], 60, 1, 2);
      break;
    }
    case "birthday": {
      // The candles are blown out, then everyone cheers.
      const blow = 2.8;
      room("kitchen");
      if (t < blow) px(0, 0, MOMENT_W, MOMENT_H, "rgba(30,18,40,0.4)");
      // The one whose day it is stands on a stool behind the table, so the cake does not hide a small face.
      const [star] = cast;
      const lift = star ? Math.max(0, 19 - (neckOf(star)?.up ?? 19)) : 0;
      const shown = cast.length > FRONT_ROW ? Math.ceil(cast.length / 2) : cast.length;
      row(ctx, centred(cast), shown % 2 ? mid : mid + 10, t, t < blow ? "calm" : "hop", 20, FLOOR, partyHat, star && { id: star.id, by: lift });
      blit(ctx, table(), mid, FLOOR + 9);
      blit(ctx, cake(), mid, FLOOR - 2);
      for (const x of [-6, -1, 4]) {
        if (t < blow) flame(ctx, mid + x + 0.5, FLOOR - 14.6, 1.3, Math.sin(t * 7 + x) * 0.25);
        else if (t < blow + 1.2) dot(ctx, mid + x + 0.5 + Math.sin(t * 6 + x), FLOOR - 17 - (t - blow) * 9, 0.7 + (t - blow) * 0.6, `rgba(255,255,255,${(0.65 - (t - blow) * 0.5).toFixed(2)})`);
      }
      if (t >= blow) rain(ctx, t - blow, 26, PARTY, 24, 2, 2);
      break;
    }
    case "move": {
      // The van pulls up, the family follows it, and everyone looks at the new house, in its own area.
      const [parked, there] = [1.6, 2.6];
      sky();
      if (m.phase !== "night" && m.weather === "晴れ") {
        for (const [x, y, r] of [[26, 15, 5], [128, 11, 4], [158, 24, 3.4]]) {
          for (const [dx, k] of [[-1.3, 0.7], [0, 1], [1.3, 0.75]]) dot(ctx, x + t * 0.9 + dx * r, y + (1 - k) * r, r * k, "rgba(255,255,255,0.85)");
        }
      }
      px(0, 50, MOMENT_W, 34, snow ? "#eef3f7" : "#8fbf6a");
      for (const [x, foot] of [[20, 60], [158, 61]]) blit(ctx, tree(false, m.season), x, foot);
      ctx.save();
      ctx.translate(mid - 48, -10);
      ctx.scale(1.5, 1.2);
      backdrop(ctx, m, "cafe", 64, 66, (_, g) => paintTown(g, "cafe", { x: 0, y: 0, w: 64, h: 66 }, m.area, m.season, m.weather));
      ctx.restore();
      px(0, 66, MOMENT_W, 18, "#cfc6b8");
      px(0, 66, MOMENT_W, 1, "#a39a8a");
      dim();
      const left = 1 - Math.min(1, t / parked);
      const jolt = left > 0 ? Math.floor(t * 12) % 2 * 0.5 : 0;
      ctx.drawImage(van(), 1 - left * left * 60, FLOOR - 23 - jolt, 44, 27);
      if (t < there) cast.slice(0, FRONT_ROW).forEach((p, i, list) => walk(ctx, p, -14 - (list.length - i) * 20, mid + 14 + (i - (list.length - 1) / 2) * 20, t, there));
      else row(ctx, cast, mid + 14, t, t < there + 2.4 ? "hop" : "calm");
      if (t >= there) blit(ctx, boxes(), 14, FLOOR + 9);
      break;
    }
    case "career": {
      const there = 2;
      px(0, 0, MOMENT_W, MOMENT_H, "#86c6ec");
      if (t < there) sky();
      else {
        // Slow beams of light turn in the sky behind the one who made it.
        ctx.fillStyle = "#a9d9f4";
        for (let i = 0; i < 8; i++) {
          const a = ((i * 2 - t * 0.5) / 8) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(mid, 60);
          for (const side of [0, 1]) ctx.lineTo(mid + Math.cos(a + (side * Math.PI) / 8) * 160, 60 + Math.sin(a + (side * Math.PI) / 8) * 160);
          ctx.fill();
        }
      }
      backdrop(ctx, m, "office", MOMENT_W, 78, (_, g) => {
        for (const x of [0, 112]) paintTown(g, "office", { x, y: -8, w: 64, h: 78 }, m.area, m.season, m.weather);
      });
      px(0, 60, MOMENT_W, 24, "#cfc6b8");
      px(0, 60, MOMENT_W, 1, "#a39a8a");
      // The family waits with flowers on both sides; the middle is for the one who comes from work.
      const [star, family] = [cast.slice(0, 1), cast.slice(1)];
      around(ctx, family, t, t < there ? "calm" : "hop", 34);
      if (t < there) {
        star.forEach((p) => walk(ctx, p, -12, mid, t, there));
        dim();
        break;
      }
      row(ctx, star, mid, t, "hold", 20, FLOOR, congratulated);
      sparkle(ctx, mid, FLOOR - 16, t - there);
      rain(ctx, t - there, 22, PARTY, 24, 2, 2);
      break;
    }
    case "fortune": {
      // The drum turns, slows, one golden ball drops, and gold light opens behind the family.
      const drop = 2.6;
      const [wx, wy] = [30, FLOOR - 20];
      const wall = ctx.createLinearGradient(0, 0, 0, 68);
      wall.addColorStop(0, "#7d2b22");
      wall.addColorStop(1, "#c9573a");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, MOMENT_W, 68);
      if (t >= drop) rays(ctx, mid + 20, 46, t - drop);
      ctx.drawImage(boards(), -1, 68, MOMENT_W + 2, MOMENT_H - 67);
      ctx.drawImage(festiveCloth(), -1, -1, MOMENT_W + 2, 22);
      lanterns(ctx, 0, MOMENT_W, 19, t);
      blit(ctx, drumStand(), wx, FLOOR + 2);
      // Two and a half turns, slower and slower until the ball is out.
      const turn = (1 - Math.pow(1 - Math.min(1, t / drop), 2)) * Math.PI * 5;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(turn);
      ctx.drawImage(drumWheel(), -15, -15, 30, 30);
      ctx.restore();
      const hand: [number, number] = [wx + Math.cos(turn) * 9, wy + Math.sin(turn) * 9];
      ctx.strokeStyle = "#6b4526";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(...hand);
      ctx.stroke();
      dot(ctx, ...hand, 1.6, "#f2c14e");
      blit(ctx, tray(), 50, FLOOR + 6);
      row(ctx, cast, mid + 22, t, t < drop ? "calm" : "hop", 19);
      if (t > drop - 0.5) {
        const y = Math.min(FLOOR + 1, 56 + Math.pow((t - drop + 0.5) * 2, 2) * 18);
        dot(ctx, 50, y, 2.5, "#7a5210");
        dot(ctx, 50, y, 2.1, "#f2c14e");
        dot(ctx, 49.3, y - 0.7, 0.6, "#fff6d2");
      }
      if (t >= drop) {
        sparkle(ctx, 50, FLOOR, t - drop);
        rain(ctx, t - drop, 34, ["#ffd274", "#f2c14e", "#fff0b8", "#ff9d8a", "#ffffff"], 40, 3, 3);
      }
      break;
    }
  }
  ctx.setTransform(MOMENT_SHARP, 0, 0, MOMENT_SHARP, 0, 0);
  curtain(ctx, Math.min(1, t / 0.6, (MOMENT_SECONDS[m.kind] - t) / 0.7));
}

/** A round opening that grows at the start and closes at the end; `open` runs from 0 to 1. */
function curtain(ctx: Ctx, open: number): void {
  if (open >= 1) return;
  ctx.fillStyle = "#1f1a17";
  ctx.beginPath();
  ctx.rect(0, 0, MOMENT_W, MOMENT_H);
  ctx.ellipse(MOMENT_W / 2, MOMENT_H / 2, Math.max(0, open) * 100, Math.max(0, open) * 91, 0, 0, Math.PI * 2);
  ctx.fill("evenodd");
}

/** Slow golden beams that spread from behind the family. */
function rays(ctx: Ctx, x: number, y: number, age: number): void {
  const reach = Math.min(1, age / 0.6) * 150;
  const light = ctx.createRadialGradient(x, y, 4, x, y, Math.max(5, reach));
  light.addColorStop(0, "rgba(255,226,140,0.95)");
  light.addColorStop(1, "rgba(255,196,84,0.1)");
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, MOMENT_W, 68);
  ctx.clip();
  ctx.fillStyle = light;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + age * 0.12;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
    ctx.lineTo(x + Math.cos(a + 0.23) * reach, y + Math.sin(a + 0.23) * reach);
    ctx.fill();
  }
  ctx.restore();
}

/** Rays that burst from a point and are gone within a second. */
function sparkle(ctx: Ctx, x: number, y: number, age: number): void {
  if (age < 0 || age > 0.8) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.globalAlpha = 1 - age;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const far = 8 + age * 44;
    ctx.strokeStyle = i % 2 ? "#ffffff" : "#ffd274";
    ctx.lineWidth = 1.6 - age;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    ctx.lineTo(x + Math.cos(a) * (far + 4), y + Math.sin(a) * (far + 4));
    ctx.stroke();
  }
  ctx.restore();
}

/** Three dots that come one by one: waiting. */
function dots(ctx: Ctx, x: number, y: number, t: number): void {
  for (let i = 0; i < 1 + (Math.floor(t * 2) % 3); i++) dot(ctx, x + i * 4 + 1, y + 1, 1.1, "#1f1a17");
}

/** One person walking from `from` to `to`, arriving after `seconds`. */
function walk(ctx: Ctx, m: Member, from: number, to: number, t: number, seconds: number, wear?: Wear): void {
  const x = from + (to - from) * Math.min(1, t / seconds);
  const frames = framesFor(m).walk;
  const img = frames[Math.floor(t * 8) % frames.length];
  shadow(ctx, x, FLOOR);
  ctx.save();
  ctx.translate(Math.round(x), 0);
  ctx.scale(to < from ? -1 : 1, 1);
  blit(ctx, img, 0, FLOOR + 1);
  wear?.(ctx, m, 0, FLOOR + 1);
  ctx.restore();
}

function heart(ctx: Ctx, x: number, y: number, c = "#e8452c"): void {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(x + 2.5, y + 4.6);
  ctx.bezierCurveTo(x - 1.6, y + 1.8, x + 0.2, y - 1.4, x + 2.5, y + 0.8);
  ctx.bezierCurveTo(x + 4.8, y - 1.4, x + 6.6, y + 1.8, x + 2.5, y + 4.6);
  ctx.fill();
}

/** Small marks for the same moments, for lists. */
const ICONS: Record<Kind, (px: Pen) => void> = {
  birth: (px) => { px.oval(5.5, 0.9, 1.4, 0.9, "#e8a25a"); px.round(4.4, 1.4, 2.2, 1.4, 0.4, "#ffffff"); px.round(3, 2.6, 5, 7.8, 1.2, "#ffffff"); px(3, 5.4, 5, 2.6, "#f7a8b8"); },
  death: (px) => { px.shape([[5.5, -0.2], [6.5, 2], [5.5, 3], [4.5, 2]], "#ffb23e"); px.round(4.2, 3.2, 2.6, 6, 0.4, "#fff4e8"); px.round(2, 9, 7, 1.6, 0.7, "#8a5a2b"); },
  wedding: (px) => { for (const [x, y] of [[3.8, 7.2], [7.2, 6.8]]) px.line(Array.from({ length: 17 }, (_, i): [number, number] => [x + Math.cos(i * 0.393) * 2.7, y + Math.sin(i * 0.393) * 2.7]), 1.1, "#f2c14e"); px.shape([[7.4, 3.6], [5.8, 1.6], [6.6, 0.4], [8.2, 0.4], [9, 1.6]], "#9fd3f0"); },
  newYear: (px) => { for (let i = 0; i < 5; i++) px.disc(5.5 + Math.sin(i * 1.257) * 3, 5.5 - Math.cos(i * 1.257) * 3, 2.1, "#ffc4d2"); px.disc(5.5, 5.5, 1.5, "#f2c14e"); },
  quake: (px) => { px.shape([[5.5, 0.6], [10.6, 10], [0.4, 10]], "#f2c14e"); px.round(5, 3.6, 1, 3.6, 0.4, "#1f1a17"); px.disc(5.5, 8.5, 0.6, "#1f1a17"); },
  birthday: (px) => { px.round(5, 1.8, 1, 3, 0.3, "#4a90c2"); px.oval(5.5, 0.9, 0.6, 1, "#ffb23e"); px.round(1, 4.4, 9, 6, 0.8, "#ffffff"); px.round(1, 4.2, 9, 2.4, 1, "#f7a8b8"); },
  move: (px) => { px.round(1.4, 4.6, 8.2, 5.8, 0.3, "#fff4e8"); px.shape([[5.5, 0], [11, 5], [0, 5]], "#c43a24"); px.round(4.5, 6.4, 2, 4, 0.3, "#8a5a2b"); },
  career: (px) => { px.line([[3.8, 3], [3.8, 1.4], [7.2, 1.4], [7.2, 3]], 0.9, "#3b2a1c"); px.round(0, 3, 11, 7, 1, "#8a5a2b"); px(0, 5.8, 11, 0.5, "#6b4320"); px.round(4.8, 5.2, 1.4, 1.8, 0.3, "#f2c14e"); },
  fortune: (px) => { px.disc(5.5, 5.4, 4.9, "#f2c14e"); px.disc(5.5, 5.4, 3.7, "#f8d984"); px.round(5, 3, 1, 4.8, 0.4, "#a8741a"); },
};
const iconUrls = new Map<Kind, string>();
export function momentIcon(kind: Kind): string {
  const url = iconUrls.get(kind) ?? built(11, 11, ICONS[kind]).toDataURL();
  iconUrls.set(kind, url);
  return url;
}
