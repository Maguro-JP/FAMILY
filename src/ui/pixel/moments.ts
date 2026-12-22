/**
 * Short pixel-art scenes for the big moments, played by the family members themselves.
 * Each is painted on a small canvas from the time in seconds, so it needs no state.
 */
import type { Spectacle } from "../../sim/spectacle";
import type { AreaKind, Member } from "../../sim/types";
import { sprite, type Paint } from "./art";
import { framesFor } from "./characters";
import { tree } from "./furniture";
import { paintRoom, paintTown } from "./scenery";

export const MOMENT_W = 176;
export const MOMENT_H = 84;
const FLOOR = 74; // where feet go

type Kind = Spectacle["kind"];
export interface Moment {
  kind: Kind;
  cast: Member[];
  season: string;
  area: AreaKind;
}

type Ctx = CanvasRenderingContext2D;
const painter = (ctx: Ctx): Paint => (x, y, w, h, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const blit = (ctx: Ctx, img: HTMLCanvasElement, cx: number, base: number) => ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(base - img.height));
const lazy = (make: () => HTMLCanvasElement) => {
  let c: HTMLCanvasElement | undefined;
  return () => (c ??= make());
};

const crib = lazy(() => sprite(30, 17, (px) => { px(0, 0, 2, 17, "#b98a5a"); px(28, 0, 2, 17, "#b98a5a"); px(2, 3, 26, 2, "#d9ad78"); px(2, 13, 26, 2, "#b98a5a"); for (let x = 5; x < 27; x += 4) px(x, 5, 1, 8, "#d9ad78"); px(2, 9, 26, 4, "#fff4e8"); }));
const cake = lazy(() => sprite(22, 15, (px) => { px(1, 7, 20, 8, "#fff4e8"); px(1, 7, 20, 2, "#f7a8b8"); px(3, 9, 2, 2, "#f7a8b8"); px(9, 9, 2, 3, "#f7a8b8"); px(16, 9, 2, 2, "#f7a8b8"); px(0, 14, 22, 1, "#c9ced6"); for (const x of [5, 10, 15]) { px(x, 3, 1, 4, "#4a90c2"); px(x - 1, 6, 3, 1, "#e8452c"); } }));
const table = lazy(() => sprite(44, 13, (px) => { px(0, 0, 44, 4, "#c98d55"); px(0, 3, 44, 1, "#9a6536"); px(3, 4, 3, 9, "#9a6536"); px(38, 4, 3, 9, "#9a6536"); }));
const arch = lazy(() => sprite(66, 58, (px) => {
  px(2, 10, 3, 48, "#ffffff"); px(61, 10, 3, 48, "#ffffff"); px(6, 3, 54, 3, "#ffffff"); px(3, 6, 6, 5, "#ffffff"); px(57, 6, 6, 5, "#ffffff");
  for (let i = 0; i < 15; i++) { const x = 3 + i * 4; const y = i < 2 || i > 12 ? 7 : 1 + (i % 2) * 2; px(x, y, 4, 4, i % 3 === 0 ? "#f7a8b8" : i % 3 === 1 ? "#e8452c" : "#6fa35a"); }
  for (let y = 14; y < 54; y += 7) { px(1, y, 3, 3, "#6fa35a"); px(62, y + 3, 3, 3, "#6fa35a"); px(2, y + 3, 2, 2, "#f7a8b8"); px(63, y, 2, 2, "#f7a8b8"); }
}));
const candle = lazy(() => sprite(5, 12, (px) => { px(1, 0, 3, 10, "#fff4e8"); px(0, 10, 5, 2, "#8a5a2b"); }));
const lilies = lazy(() => sprite(16, 16, (px) => { px(5, 9, 6, 7, "#9fb6cc"); for (const [x, y] of [[1, 3], [6, 0], [11, 3], [4, 5], [9, 5]]) { px(x, y, 4, 4, "#ffffff"); px(x + 1, y + 1, 2, 2, "#ffe08a"); } px(7, 7, 2, 2, "#4c9a2a"); }));
const boxes = lazy(() => sprite(26, 20, (px) => { px(0, 8, 15, 12, "#c98d55"); px(6, 8, 3, 12, "#e8d2a8"); px(14, 11, 12, 9, "#b57a45"); px(19, 11, 2, 9, "#e8d2a8"); px(3, 0, 10, 8, "#d9a066"); px(7, 0, 2, 8, "#e8d2a8"); }));
const drum = lazy(() => sprite(32, 34, (px) => { px(4, 0, 22, 24, "#e8452c"); px(1, 3, 28, 18, "#e8452c"); px(6, 3, 18, 18, "#fff4e8"); px(14, 1, 2, 22, "#f2c14e"); px(4, 11, 22, 2, "#f2c14e"); px(3, 24, 3, 10, "#8a5a2b"); px(25, 24, 3, 10, "#8a5a2b"); px(29, 11, 3, 2, "#8a5a2b"); }));

/** Falling bits of paper, petals or coins: the same path every time, only the look differs. */
function rain(px: Paint, t: number, n: number, colors: string[], speed: number, w = 2, h = 1): void {
  for (let i = 0; i < n; i++) {
    const fall = (t * speed * (0.7 + ((i * 13) % 10) / 16) + i * 29) % (MOMENT_H + 10);
    px(((i * 47) % MOMENT_W) + Math.sin(t * 2 + i) * 4, fall - 5, w, h, colors[i % colors.length]);
  }
}

/** The people in a row, each with the frame for this instant. `x` is the middle of the row. */
function row(ctx: Ctx, cast: Member[], x: number, t: number, how: "calm" | "hop" | "talk" | "hold", gap = 20): void {
  cast.forEach((m, i) => {
    const f = framesFor(m);
    const blink = Math.floor(t * 3 + i * 5) % 11 === 0 ? 1 : 0;
    const beat = Math.floor(t * 5 + i) % 2;
    const img = how === "talk" ? f.talk[beat] : how === "hold" ? f.hold[blink] : f.front[blink];
    const hop = how === "hop" ? Math.round(Math.abs(Math.sin(t * 5 + i * 0.9)) * 5) : 0;
    const cx = x + (i - (cast.length - 1) / 2) * gap;
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(Math.round(cx) - 6, FLOOR - 1, 12, 2);
    blit(ctx, img, cx, FLOOR + 1 - hop);
  });
}

/** Puts the first person, whose day it is, in the middle of the row. */
function centred(cast: Member[]): Member[] {
  const [star, ...rest] = cast;
  if (!star) return cast;
  const at = Math.floor(rest.length / 2);
  return [...rest.slice(0, at), star, ...rest.slice(at)];
}

/** Splits a group into two halves so something can stand between them. */
const halves = <T,>(list: T[]): [T[], T[]] => [list.slice(0, Math.ceil(list.length / 2)), list.slice(Math.ceil(list.length / 2))];
function around(ctx: Ctx, cast: Member[], t: number, how: "calm" | "hop" | "talk", space: number): void {
  const [left, right] = halves(cast);
  row(ctx, left, MOMENT_W / 2 - space / 2 - (left.length * 20) / 2, t, how);
  row(ctx, right, MOMENT_W / 2 + space / 2 + (right.length * 20) / 2, t, how);
}

const full = { x: 0, y: 0, w: MOMENT_W, h: MOMENT_H };
const PARTY = ["#e8452c", "#f2c14e", "#4a90c2", "#ffffff", "#6fa35a"];

export function paintMoment(ctx: Ctx, m: Moment, t: number): void {
  const px = painter(ctx);
  const cast = m.cast.slice(0, 6);
  const mid = MOMENT_W / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, MOMENT_W, MOMENT_H);
  switch (m.kind) {
    case "birth": {
      paintRoom(ctx, "kids", full, m.season, false, m.area);
      const [babies, others] = [cast.filter((c) => c.age < 1), cast.filter((c) => c.age >= 1)];
      around(ctx, others, t, "calm", 40);
      for (const b of babies.slice(0, 1)) blit(ctx, framesFor(b).front[Math.floor(t * 2) % 5 === 0 ? 1 : 0], mid, FLOOR - 7 - Math.round(Math.abs(Math.sin(t * 3)) * 2));
      blit(ctx, crib(), mid, FLOOR + 3);
      for (let i = 0; i < 4; i++) {
        const rise = (t * 12 + i * 11) % 40;
        heart(px, mid - 18 + i * 11 + Math.sin(t * 2 + i) * 3, 48 - rise);
      }
      break;
    }
    case "wedding": {
      paintRoom(ctx, "garden", full, m.season, false, m.area);
      const [pair, guests] = [cast.slice(0, 2), cast.slice(2)];
      blit(ctx, arch(), mid, FLOOR + 1);
      around(ctx, guests, t, "hop", 72);
      row(ctx, pair, mid, t, "calm", 19);
      heart(px, mid - 2, 30 + Math.sin(t * 3) * 2);
      rain(px, t, 34, ["#ffffff", "#ffc4d2", "#f7a8b8"], 22);
      break;
    }
    case "death": {
      // No colour and little movement: a quiet night with candles.
      px(0, 0, MOMENT_W, MOMENT_H, "#171a2e");
      px(0, 62, MOMENT_W, 22, "#23263d");
      px(0, 62, MOMENT_W, 1, "#33375a");
      for (let i = 0; i < 26; i++) if (Math.floor(t * 1.5 + i) % 7) px((i * 53) % MOMENT_W, (i * 19) % 44, 1, 1, "#c9cfee");
      const [gone, family] = [cast.slice(0, 1), cast.slice(1)];
      px(mid - 17, 12, 34, 42, "#8a5a2b");
      px(mid - 15, 14, 30, 38, "#e9e2d2");
      for (const g of gone) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(mid - 15, 14, 30, 38);
        ctx.clip();
        blit(ctx, framesFor(g).front[0], mid, 50);
        ctx.restore();
      }
      px(mid - 26, 56, 52, 4, "#b98a5a");
      px(mid - 24, 60, 48, 14, "#8a5a2b");
      for (const s of [-1, 1]) {
        blit(ctx, candle(), mid + s * 22, 57);
        const flick = Math.floor(t * 7 + s) % 2;
        px(mid + s * 22 - 1, 40 + flick, 2, 4 - flick, "#ffd274");
        px(mid + s * 22, 41 + flick, 1, 2, "#ffffff");
      }
      blit(ctx, lilies(), mid, 72);
      around(ctx, family, t, "calm", 58);
      for (let i = 0; i < 9; i++) px((i * 41) % MOMENT_W, 80 - ((t * 7 + i * 17) % 80), 1, 1, "#ffd274");
      break;
    }
    case "newYear": {
      paintRoom(ctx, "garden", full, "春", false, m.area);
      blit(ctx, tree(true, "春"), 20, 62);
      blit(ctx, tree(true, "春"), MOMENT_W - 20, 62);
      row(ctx, cast, mid, t, "calm");
      rain(px, t, 46, ["#ffc4d2", "#ffe1e8", "#f7a8b8"], 14);
      break;
    }
    case "quake": {
      const shake = t < 3 ? Math.round(Math.sin(t * 46) * 3) : 0;
      ctx.setTransform(1, 0, 0, 1, shake, t < 3 ? Math.round(Math.cos(t * 39)) : 0);
      paintRoom(ctx, "living", { x: -4, y: -2, w: MOMENT_W + 8, h: MOMENT_H + 4 }, m.season, false, m.area);
      ctx.fillStyle = "rgba(9,14,52,0.42)";
      ctx.fillRect(-4, -2, MOMENT_W + 8, MOMENT_H + 4);
      row(ctx, cast, mid, t, "talk", 17);
      rain(px, t, t < 3 ? 22 : 6, ["#d8ccb8", "#b7aa94"], 60, 1, 2);
      break;
    }
    case "birthday": {
      paintRoom(ctx, "kitchen", full, m.season, false, m.area);
      row(ctx, centred(cast), mid, t, "hop");
      blit(ctx, table(), mid, FLOOR + 9);
      blit(ctx, cake(), mid, FLOOR - 2);
      for (const x of [-6, -1, 4]) px(mid + x, FLOOR - 17 + (Math.floor(t * 8 + x) % 2), 1, 2, "#ffd274");
      rain(px, t, 26, PARTY, 24, 2, 2);
      break;
    }
    case "move": {
      // The new house stands in the family's own area.
      px(0, 0, MOMENT_W, MOMENT_H, "#9fd3f0");
      px(0, 50, MOMENT_W, 34, "#8fbf6a");
      ctx.save();
      ctx.translate(mid - 48, -10);
      ctx.scale(1.5, 1.2);
      ctx.imageSmoothingEnabled = false;
      paintTown(ctx, "cafe", { x: 0, y: 0, w: 64, h: 66 }, m.area, m.season, false);
      ctx.restore();
      px(0, 66, MOMENT_W, 18, "#cfc6b8");
      px(0, 66, MOMENT_W, 1, "#a39a8a");
      blit(ctx, boxes(), 20, FLOOR + 3);
      row(ctx, cast, mid + 14, t, "hop");
      break;
    }
    case "career": {
      px(0, 0, MOMENT_W, MOMENT_H, "#86c6ec");
      // Slow beams of light in the sky, drawn row by row so their edges stay on the pixel grid.
      for (let y = 0; y < 68; y++)
        for (let x = 0; x < MOMENT_W; x += 2) {
          const turn = (Math.atan2(y - 60, x - mid) / Math.PI) * 8 + t * 0.5;
          if (((Math.floor(turn) % 2) + 2) % 2 === 0) px(x, y, 2, 1, "#a9d9f4");
        }
      for (const x of [0, 112]) paintTown(ctx, "office", { x, y: 0, w: 64, h: 78 }, m.area, m.season, false);
      px(0, 68, MOMENT_W, 16, "#cfc6b8");
      row(ctx, cast, mid, t, "hop");
      rain(px, t, 22, PARTY, 24, 2, 2);
      break;
    }
    case "fortune": {
      px(0, 0, MOMENT_W, MOMENT_H, "#c43a24");
      for (let i = 0; i < 11; i++) px(i * 16, 0, 8, MOMENT_H, "#d94a30");
      px(0, 68, MOMENT_W, 16, "#8a5a2b");
      px(0, 68, MOMENT_W, 1, "#b98a5a");
      blit(ctx, drum(), 30, FLOOR + 2);
      row(ctx, cast, mid + 20, t, "hop");
      rain(px, t, 30, ["#ffd274", "#f2c14e", "#fff0b8"], 40, 3, 3);
      break;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function heart(px: Paint, x: number, y: number, c = "#e8452c"): void {
  px(x, y, 2, 2, c);
  px(x + 3, y, 2, 2, c);
  px(x, y + 1, 5, 1, c);
  px(x + 1, y + 2, 3, 1, c);
  px(x + 2, y + 3, 1, 1, c);
}

/** Small marks for the same moments, for lists. */
const ICONS: Record<Kind, (px: Paint) => void> = {
  birth: (px) => { px(4, 0, 3, 2, "#e8d2a8"); px(3, 2, 5, 8, "#ffffff"); px(3, 5, 5, 3, "#f7a8b8"); },
  death: (px) => { px(5, 0, 1, 3, "#ffd274"); px(4, 3, 3, 6, "#fff4e8"); px(2, 9, 7, 2, "#8a5a2b"); },
  wedding: (px) => { px(1, 4, 6, 6, "#f2c14e"); px(3, 6, 2, 2, "#ffffff"); px(5, 4, 6, 6, "#f2c14e"); px(7, 6, 2, 2, "#ffffff"); px(7, 1, 2, 2, "#9fd3f0"); },
  newYear: (px) => { px(4, 0, 3, 11, "#ffc4d2"); px(0, 4, 11, 3, "#ffc4d2"); px(4, 4, 3, 3, "#f2c14e"); },
  quake: (px) => { px(5, 1, 1, 2, "#f2c14e"); px(4, 3, 3, 3, "#f2c14e"); px(3, 6, 5, 2, "#f2c14e"); px(2, 8, 7, 2, "#f2c14e"); px(5, 4, 1, 3, "#1f1a17"); px(5, 8, 1, 1, "#1f1a17"); },
  birthday: (px) => { px(5, 0, 1, 3, "#ffd274"); px(1, 4, 9, 6, "#ffffff"); px(1, 4, 9, 2, "#f7a8b8"); },
  move: (px) => { px(4, 0, 3, 2, "#c43a24"); px(2, 2, 7, 2, "#c43a24"); px(0, 4, 11, 1, "#c43a24"); px(1, 5, 9, 5, "#fff4e8"); px(5, 6, 2, 4, "#8a5a2b"); },
  career: (px) => { px(4, 1, 3, 2, "#3b2a1c"); px(0, 3, 11, 7, "#8a5a2b"); px(5, 5, 1, 2, "#f2c14e"); },
  fortune: (px) => { px(3, 0, 5, 10, "#f2c14e"); px(1, 2, 9, 6, "#f2c14e"); px(5, 3, 1, 4, "#a8741a"); },
};
const iconUrls = new Map<Kind, string>();
export function momentIcon(kind: Kind): string {
  const url = iconUrls.get(kind) ?? sprite(11, 11, ICONS[kind]).toDataURL();
  iconUrls.set(kind, url);
  return url;
}
