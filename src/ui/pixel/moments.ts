/**
 * Short pixel-art scenes for the big moments, played by the family members themselves.
 * Each is painted on a small canvas from the time in seconds, so it needs no state.
 */
import type { Spectacle } from "../../sim/spectacle";
import type { AreaKind, HomeKind, Member, World } from "../../sim/types";
import type { dayPhase } from "../layout";
import { densityOf, heightOf, type Paint, refined, sprite, widthOf } from "./art";
import { framesFor } from "./characters";
import { tree } from "./nature";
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
const blossom = lazy(() => tree(true, "春"));
const drum = lazy(() => sprite(32, 34, (px) => { px(4, 0, 22, 24, "#e8452c"); px(1, 3, 28, 18, "#e8452c"); px(6, 3, 18, 18, "#fff4e8"); px(14, 1, 2, 22, "#f2c14e"); px(4, 11, 22, 2, "#f2c14e"); px(3, 24, 3, 10, "#8a5a2b"); px(25, 24, 3, 10, "#8a5a2b"); px(29, 11, 3, 2, "#8a5a2b"); }));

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

/** More people than this stand in two rows. */
const FRONT_ROW = 7;

/** The people in a row, each with the frame for this instant. `x` is the middle of the row. */
function row(ctx: Ctx, cast: Member[], x: number, t: number, how: "calm" | "hop" | "talk" | "hold", gap = 20, base = FLOOR): void {
  if (cast.length > FRONT_ROW) {
    const front = Math.ceil(cast.length / 2);
    row(ctx, cast.slice(front), x + gap / 2, t, how, gap, base - 11); // seen between the shoulders
    return row(ctx, cast.slice(0, front), x, t, how, gap, base);
  }
  cast.forEach((m, i) => {
    const f = framesFor(m);
    const blink = Math.floor(t * 3 + i * 5) % 11 === 0 ? 1 : 0;
    const beat = Math.floor(t * 5 + i) % 2;
    const img = how === "talk" ? f.talk[beat] : how === "hold" ? f.hold[blink] : f.front[blink];
    const hop = how === "hop" ? Math.round(Math.abs(Math.sin(t * 5 + i * 0.9)) * 5) : 0;
    const cx = x + (i - (cast.length - 1) / 2) * gap;
    shadow(ctx, cx, base);
    blit(ctx, img, cx, base + 1 - hop);
  });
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
  const room = (id: "kids" | "garden" | "living" | "kitchen", r = full) => {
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
      if (t < born) dots(px, mid - 5, FLOOR - 24, t);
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
        pair.forEach((p, i) => walk(ctx, p, i ? MOMENT_W + 10 : -10, mid + (i ? 9.5 : -9.5), t, meet));
        break;
      }
      row(ctx, pair, mid, t, "calm", 19);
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
      const rise = Math.min(1, Math.max(0, (t - 3) / 4));
      if (rise > 0) {
        const x = Math.round(mid + 16 + rise * 30 + Math.sin(rise * 9) * 3);
        const y = Math.round(34 - rise * 28);
        const wide = rise < 1 ? 1 : 2 + (Math.floor(t * 2) % 2);
        px(x - wide, y, wide * 2 + 1, 1, "#fff0b8");
        px(x, y - wide, 1, wide * 2 + 1, "#fff0b8");
        px(x, y, 1, 1, "#ffffff");
        if (rise < 1) for (let i = 1; i < 5; i++) px(x - i * 1.5, y + i * 3, 1, 1, "#ffd274");
      }
      break;
    }
    case "newYear": {
      // The dark lifts from the garden, and the blossoms start to fall.
      backdrop(ctx, m, "wedding", MOMENT_W, MOMENT_H, (_, g) => paintRoom(g, "garden", full, "春", false, m.area));
      blit(ctx, blossom(), 20, 62);
      blit(ctx, blossom(), MOMENT_W - 20, 62);
      row(ctx, cast, mid, t, t < 2.6 || t > 4.6 ? "calm" : "hop");
      const dark = Math.max(0, 1 - t / 2.6);
      if (dark > 0) px(0, 0, MOMENT_W, MOMENT_H, `rgba(20,26,58,${(Math.ceil(dark * 5) / 5) * 0.7})`);
      else rain(ctx, t - 2.6, 46, ["#ffc4d2", "#ffe1e8", "#f7a8b8"], 14);
      break;
    }
    case "quake": {
      const shake = t < 3 ? Math.round(Math.sin(t * 46) * 3) : 0;
      ctx.setTransform(MOMENT_SHARP, 0, 0, MOMENT_SHARP, shake * MOMENT_SHARP, t < 3 ? Math.round(Math.cos(t * 39)) * MOMENT_SHARP : 0);
      room("living", { x: -4, y: -2, w: MOMENT_W + 8, h: MOMENT_H + 4 });
      // The lights go out, and come back when it is over.
      const lit = t > 4.4 || (t > 4 && Math.floor(t * 12) % 2 === 0);
      if (!lit) px(-4, -2, MOMENT_W + 8, MOMENT_H + 4, "rgba(9,14,52,0.42)");
      row(ctx, cast, mid, t, t < 4.4 ? "talk" : "calm", 17);
      rain(ctx, t, t < 3 ? 22 : 6, ["#d8ccb8", "#b7aa94"], 60, 1, 2);
      break;
    }
    case "birthday": {
      // The candles are blown out, then everyone cheers.
      const blow = 2.8;
      room("kitchen");
      if (t < blow) px(0, 0, MOMENT_W, MOMENT_H, "rgba(30,18,40,0.4)");
      row(ctx, centred(cast), mid, t, t < blow ? "calm" : "hop");
      blit(ctx, table(), mid, FLOOR + 9);
      blit(ctx, cake(), mid, FLOOR - 2);
      for (const x of [-6, -1, 4]) {
        if (t < blow) px(mid + x, FLOOR - 17 + (Math.floor(t * 8 + x) % 2), 1, 2, "#ffd274");
        else if (t < blow + 1.2) px(mid + x + Math.sin(t * 6 + x), FLOOR - 18 - (t - blow) * 9, 1, 2, "rgba(255,255,255,0.7)");
      }
      if (t >= blow) rain(ctx, t - blow, 26, PARTY, 24, 2, 2);
      break;
    }
    case "move": {
      // The family arrives and looks at its new house, in its own area.
      const there = 2.4;
      sky();
      px(0, 50, MOMENT_W, 34, snow ? "#eef3f7" : "#8fbf6a");
      ctx.save();
      ctx.translate(mid - 48, -10);
      ctx.scale(1.5, 1.2);
      backdrop(ctx, m, "cafe", 64, 66, (_, g) => paintTown(g, "cafe", { x: 0, y: 0, w: 64, h: 66 }, m.area, m.season, m.weather));
      ctx.restore();
      px(0, 66, MOMENT_W, 18, "#cfc6b8");
      px(0, 66, MOMENT_W, 1, "#a39a8a");
      dim();
      blit(ctx, boxes(), 20, FLOOR + 3);
      if (t < there) cast.slice(0, FRONT_ROW).forEach((p, i, list) => walk(ctx, p, -14 - (list.length - i) * 20, mid + 14 + (i - (list.length - 1) / 2) * 20, t, there));
      else row(ctx, cast, mid + 14, t, t < there + 2.4 ? "hop" : "calm");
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
        for (const x of [0, 112]) paintTown(g, "office", { x, y: 0, w: 64, h: 78 }, m.area, m.season, m.weather);
      });
      px(0, 68, MOMENT_W, 16, "#cfc6b8");
      if (t < there) {
        dim();
        cast.slice(0, 1).forEach((p) => walk(ctx, p, -12, mid, t, there));
        break;
      }
      row(ctx, cast, mid, t, "hop");
      sparkle(ctx, mid, FLOOR - 16, t - there);
      rain(ctx, t - there, 22, PARTY, 24, 2, 2);
      break;
    }
    case "fortune": {
      // The drum turns, one golden ball drops, and the coins come down.
      const drop = 2.6;
      px(0, 0, MOMENT_W, MOMENT_H, "#c43a24");
      for (let i = 0; i < 11; i++) px(i * 16, 0, 8, MOMENT_H, "#d94a30");
      px(0, 68, MOMENT_W, 16, "#8a5a2b");
      px(0, 68, MOMENT_W, 1, "#b98a5a");
      blit(ctx, drum(), 30, FLOOR + 2 + (t < drop - 0.5 ? Math.floor(t * 8) % 2 : 0));
      row(ctx, cast, mid + 20, t, t < drop ? "calm" : "hop");
      if (t > drop - 0.5) {
        const y = Math.min(FLOOR + 3, 58 + Math.pow((t - drop + 0.5) * 2, 2) * 16);
        px(46, y, 4, 4, "#f2c14e");
        px(47, y, 1, 1, "#ffffff");
      }
      if (t >= drop) {
        sparkle(ctx, 48, FLOOR, t - drop);
        rain(ctx, t - drop, 30, ["#ffd274", "#f2c14e", "#fff0b8"], 40, 3, 3);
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
function dots(px: Paint, x: number, y: number, t: number): void {
  for (let i = 0; i < 1 + (Math.floor(t * 2) % 3); i++) px(x + i * 4, y, 2, 2, "#1f1a17");
}

/** One person walking from `from` to `to`, arriving after `seconds`. */
function walk(ctx: Ctx, m: Member, from: number, to: number, t: number, seconds: number): void {
  const x = from + (to - from) * Math.min(1, t / seconds);
  const frames = framesFor(m).walk;
  const img = frames[Math.floor(t * 8) % frames.length];
  shadow(ctx, x, FLOOR);
  ctx.save();
  ctx.translate(Math.round(x), 0);
  ctx.scale(to < from ? -1 : 1, 1);
  blit(ctx, img, 0, FLOOR + 1);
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
  const url = iconUrls.get(kind) ?? refined(sprite(11, 11, ICONS[kind]), 3, true).toDataURL();
  iconUrls.set(kind, url);
  return url;
}
