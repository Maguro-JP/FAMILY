/**
 * The buildings of the town. Every area has its own: towers in the city, workshops and
 * tiled shopfronts in the old town, a harbour by the sea, timber and thatch in the village.
 */
import type { AreaKind, PlaceId } from "../../sim/types";
import { tone } from "./art";
import { built, type Pen } from "./builder";

type Building = (snow: boolean) => HTMLCanvasElement;

const win = (px: Pen, x: number, y: number, w = 4, h = 4) => px.pane(x, y, w, h);
/** Snow lying on a flat roof edge. */
const cap = (px: Pen, x: number, y: number, w: number, snow: boolean) => {
  if (!snow) return;
  px(x, y + 0.6, w, 1.4, "#ffffff");
  for (let i = 1; i < w - 1; i += 3) px.disc(x + i + 0.7, y + 0.9 + (i % 2) * 0.3, 1.3, "#ffffff");
};

const school: Building = (snow) =>
  built(56, 42, (px) => {
    px(28, 0, 1, 7, "#8a949c");
    px.shape([[29, 0], [35.5, 1.8], [29, 4]], "#e8452c");
    px(0, 17, 56, 25, "#f1e6cf");
    px(0, 17, 56, 2, "#c9a878");
    px(0, 28, 56, 1, "#dccbaa");
    px(53, 19, 3, 23, "#dccbaa");
    px(20, 7, 16, 35, "#f7eedb");
    px(20, 7, 16, 2, "#c0563f");
    clock(px, 28, 15, 4);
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
  built(50, 56, (px) => {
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
  built(58, 34, (px) => {
    // grocer
    px(0, 4, 32, 30, "#f6efe2");
    px(3, 1, 26, 6, "#c43a24");
    px(7, 3, 4, 2, "#ffffff");
    px(13, 3, 4, 2, "#ffffff");
    px(19, 3, 4, 2, "#ffffff");
    awning(px, 0, 11, 32, "#e8452c");
    px(0, 10, 32, 1, "#8f2616");
    win(px, 2, 17, 14, 10);
    px(2, 27, 14, 5, "#b07a45");
    ["#e8452c", "#f2c14e", "#4c9a2a", "#f08a24"].forEach((c, i) => px.disc(3 + i * 3 + 1.5, 26.6, 1.6, c));
    px(19, 17, 10, 17, "#7a5230");
    win(px, 20, 18, 8, 12);
    // baker next door
    px(33, 9, 25, 25, "#f2d9a8");
    px(33, 7, 25, 3, "#8a5a2b");
    awning(px, 33, 14, 25, "#f08a24");
    win(px, 35, 20, 12, 8);
    px(37, 25, 3, 2, "#c98544");
    px(42, 25, 3, 2, "#c98544");
    px(50, 19, 7, 15, "#8a5a2b");
    cap(px, 3, 0, 26, snow);
    cap(px, 33, 6, 25, snow);
  });
const house = (snow: boolean) =>
  built(46, 36, (px) => {
    px(33, 1, 4, 9, "#a2442f");
    roof(px, 0, 1, 42, 15, 1.35, RED, snow);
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
    bush(px, 40, 28, 6, 8);
  });
const station = (snow: boolean) =>
  built(60, 34, (px) => {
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
    for (const x of [5, 14, 40, 49]) wheel(px, x, 29);
    px(0, 32, 60, 2, "#8a8378");
    cap(px, 0, 2, 60, snow);
  });

/* ------------------------------ parts ------------------------------ */

/** A sloping roof seen from the front: narrow at the ridge, `slope` pixels wider on each side per row. */
const roof = (px: Pen, x: number, y: number, w: number, h: number, slope: number, [light, dark]: [string, string], snow: boolean) => {
  const inset = (d: number) => (h - d) * slope; // d rows below the ridge
  const band = (from: number, to: number, color: string) =>
    px.shape([[x + inset(from), y + from], [x + w - inset(from), y + from], [x + w - inset(to), y + to], [x + inset(to), y + to]], color);
  band(0, h, light);
  // rows of tiles, each with a shadow under it, their joints side by side in every other row
  for (let d = 2, row = 0; d < h - 0.5; d += 2, row++) {
    band(d - 0.35, d + 0.15, dark);
    for (let tx = Math.ceil((x + inset(d - 2)) / 4) * 4 + (row % 2) * 2; tx < x + w - inset(d - 2) - 0.5; tx += 4) px(tx, y + d - 1.8, 0.35, 1.5, dark);
  }
  band(0, 0.8, tone(light, -0.25));
  if (snow) {
    band(0, h * 0.6, "#ffffff");
    for (let i = x + inset(h * 0.6) + 1.5, k = 0; i < x + w - inset(h * 0.6) - 1; i += 3, k++) px.disc(i, y + h * 0.6 - 0.4, 1.3 + (k % 3) * 0.35, "#ffffff");
  }
  px(x, y + h, w, 1, dark);
};
const wheel = (px: Pen, x: number, y: number) => {
  px.disc(x + 2.5, y + 0.8, 2.1, "#24262a");
  px.disc(x + 2.5, y + 0.8, 0.8, "#8a949c");
};
const clock = (px: Pen, x: number, y: number, r: number) => {
  px.disc(x, y, r + 0.5, "#7a6a58");
  px.disc(x, y, r, "#ffffff");
  px(x - 0.3, y - r * 0.7, 0.6, r * 0.7 + 0.3, "#1f1a17");
  px(x - 0.3, y - 0.3, r * 0.6, 0.6, "#1f1a17");
};
const bush = (px: Pen, x: number, y: number, w: number, h: number) => {
  px.shape([[x, y + h], [x, y + 2], [x + w, y + 2], [x + w, y + h]], "#4c9a2a");
  for (const [at, r] of [[0.25, 0.3], [0.75, 0.28], [0.5, 0.36]]) px.disc(x + w * at, y + 2, w * r, "#4c9a2a");
  px.disc(x + w * 0.42, y + 1.4, w * 0.17, "#78c460");
};
const TILE: [string, string] = ["#5d6b7a", "#465260"];
const THATCH: [string, string] = ["#b99a62", "#9c7f4c"];
const RED: [string, string] = ["#c0563f", "#a2442f"];
const BLUE: [string, string] = ["#4a86b8", "#386a94"];
/** Upright boards. */
const boards = (px: Pen, x: number, y: number, w: number, h: number, light: string, dark: string) => {
  px(x, y, w, h, light);
  for (let i = 3; i < w; i += 4) px(x + i, y, 1, h, dark);
};
/** A cloth hung over a shop door. */
const curtainOver = (px: Pen, x: number, y: number, w: number, color: string) => {
  px(x, y, w, 4, color);
  for (let i = 4; i < w; i += 5) px(x + i, y + 1, 1, 3, "#ffffff");
};
const awning = (px: Pen, x: number, y: number, w: number, color: string) => {
  for (let i = 0; i < w; i += 4) {
    const wide = Math.min(4, w - i);
    const c = i % 8 === 0 ? color : "#ffffff";
    px(x + i, y, wide, 3.5, c);
    px.disc(x + i + wide / 2, y + 3.5, wide / 2, c);
  }
  px(x, y, w, 0.6, "rgba(40,20,20,0.3)");
};

/* ------------------------------ city ------------------------------ */

const flats: Building = (snow) =>
  built(44, 52, (px) => {
    px(4, 4, 36, 48, "#d9c7b2");
    px(36, 4, 4, 48, "#bfab95");
    px(4, 4, 36, 2, "#efe2d2");
    px(26, 0, 8, 4, "#a89680");
    for (let y = 9; y < 40; y += 9) for (const x of [7, 21]) {
      win(px, x, y, 10, 5);
      px(x + 5, y, 1, 5, "#8a7a68");
      px(x - 1, y + 5, 12, 2, "#ffffff");
    }
    px(16, 43, 12, 9, "#5b4636");
    win(px, 18, 44, 8, 8);
    px(14, 41, 16, 2, "#c43a24");
    cap(px, 4, 3, 36, snow);
  });

/* ------------------------------ suburbs ------------------------------ */

const officePark: Building = (snow) =>
  built(58, 32, (px) => {
    px(0, 8, 58, 24, "#e6e1d6");
    px(0, 8, 58, 2, "#b8b0a0");
    for (const y of [12, 21]) for (const x of [3, 12, 39, 48]) win(px, x, y, 7, 5);
    px(22, 2, 14, 30, "#7f98ac");
    px(22, 2, 14, 2, "#a9bccf");
    win(px, 25, 7, 8, 9);
    px(24, 20, 10, 12, "#3b4048");
    win(px, 25, 21, 4, 11);
    win(px, 30, 21, 3, 11);
    for (const x of [1, 14, 38, 51]) bush(px, x, 28, 6, 4);
    cap(px, 0, 7, 22, snow);
    cap(px, 36, 7, 22, snow);
    cap(px, 22, 1, 14, snow);
  });
const supermarket: Building = (snow) =>
  built(60, 32, (px) => {
    px(0, 7, 60, 25, "#f4f0e6");
    px(0, 5, 60, 7, "#4c9a2a");
    px(0, 11, 60, 1, "#38761d");
    px(20, 2, 20, 9, "#ffffff");
    px(23, 4, 4, 4, "#e8452c");
    px(24, 3, 2, 1, "#4c9a2a");
    px(29, 5, 8, 1, "#3b4048");
    px(29, 7, 6, 1, "#3b4048");
    win(px, 3, 16, 17, 11);
    win(px, 40, 16, 17, 11);
    for (const x of [8, 14, 45, 51]) px(x, 16, 1, 11, "#ffffff");
    px(23, 15, 14, 17, "#8a949c");
    win(px, 24, 16, 6, 16);
    win(px, 31, 16, 5, 16);
    ["#e8452c", "#f2c14e", "#f08a24", "#78c460"].forEach((c, i) => px(3 + i * 4, 28, 4, 3, c));
    px(42, 28, 13, 1, "#8a949c");
    px(43, 29, 11, 2, "#c3cbd1");
    cap(px, 0, 4, 20, snow);
    cap(px, 40, 4, 20, snow);
  });

/* ------------------------------ old town ------------------------------ */

const workshop: Building = (snow) =>
  built(58, 46, (px) => {
    px(46, 0, 7, 30, "#a86a4c");
    px(45, 0, 9, 2, "#7a4a34");
    px(46, 7, 7, 2, "#ffffff");
    // saw-tooth roof with its high windows
    for (const x of [0, 15, 30]) {
      px.shape([[x, 24], [x + 15, 14.5], [x + 15, 24]], "#6f7d86");
      px.shape(snow ? [[x, 24], [x + 15, 14.5], [x + 15, 17], [x + 3, 24]] : [[x, 24], [x + 15, 14.5], [x + 15, 15.5], [x + 1.6, 24]], snow ? "#ffffff" : "#93a1aa");
    }
    for (const x of [11, 26, 41]) win(px, x, 16, 3, 7);
    px(0, 24, 58, 22, "#b9c0bd");
    for (let x = 2; x < 58; x += 3) px(x, 24, 1, 22, "#a5adaa");
    px(4, 29, 18, 17, "#5b6670");
    for (let y = 31; y < 46; y += 3) px(4, y, 18, 1, "#74808a");
    win(px, 27, 30, 10, 7);
    win(px, 42, 30, 10, 7);
    px(27, 40, 25, 6, "#8a6a48");
    px(27, 40, 25, 1, "#b58c60");
  });
const oldShops: Building = (snow) =>
  built(62, 40, (px) => {
    // two old shops side by side: living rooms above, shops below
    boards(px, 2, 9, 28, 31, "#a87c52", "#8f6640");
    roof(px, 0, 2, 32, 7, 0.7, TILE, snow);
    win(px, 6, 12, 8, 5);
    win(px, 18, 12, 8, 5);
    roof(px, 0, 20, 32, 3, 1, TILE, snow);
    px(4, 25, 24, 15, "#5b4030");
    win(px, 5, 26, 10, 9);
    curtainOver(px, 16, 25, 12, "#2f5d8a");
    ["#e8452c", "#f2c14e", "#78c460"].forEach((c, i) => px.disc(5 + i * 3 + 1.5, 37.6, 1.6, c));
    boards(px, 34, 13, 26, 27, "#c9a273", "#b08a5c");
    roof(px, 32, 6, 30, 7, 0.7, TILE, snow);
    win(px, 38, 15, 18, 4);
    awning(px, 34, 22, 26, "#e8452c");
    win(px, 36, 28, 11, 7);
    px(36, 35, 11, 4, "#8a5a2b");
    px(50, 28, 8, 12, "#6b4a33");
    // paper lantern
    px(47, 28, 3, 5, "#e8452c");
    px(47, 30, 3, 1, "#ffd9a0");
  });
const rowHouse: Building = (snow) =>
  built(48, 38, (px) => {
    boards(px, 4, 9, 40, 29, "#b48b60", "#9c7650");
    roof(px, 0, 1, 48, 8, 0.8, TILE, snow);
    win(px, 9, 12, 12, 6);
    win(px, 27, 12, 12, 6);
    for (const x of [15, 33]) px(x, 12, 1, 6, "#6b4a33");
    px(8, 18, 14, 1, "#6b4a33");
    px(26, 18, 14, 1, "#6b4a33");
    roof(px, 1, 21, 46, 3, 1, TILE, snow);
    px(18, 26, 13, 12, "#6b4a33");
    win(px, 19, 27, 5, 9);
    win(px, 25, 27, 5, 9);
    win(px, 34, 28, 7, 5);
    for (const x of [6, 11]) { px(x, 35, 4, 3, "#c0563f"); px(x, 32, 4, 3, "#4c9a2a"); }
  });
const tram: Building = (snow) =>
  built(60, 36, (px) => {
    px(0, 3, 60, 1, "#5b6670");
    px(28, 4, 1, 5, "#3b4048");
    px(26, 4, 5, 1, "#3b4048");
    px(6, 9, 46, 3, "#3f6b4f");
    px(4, 12, 50, 19, "#f1e2bd");
    px(4, 22, 50, 9, "#4f8a64");
    px(4, 22, 50, 1, "#f2c14e");
    for (const x of [14, 21, 28, 35]) win(px, x, 14, 6, 7);
    for (const x of [6, 44]) { px(x, 13, 7, 17, "#3f6b4f"); win(px, x + 1, 14, 5, 10); }
    px(52, 25, 2, 2, "#ffe9b0");
    for (const x of [11, 18, 36, 43]) wheel(px, x, 31);
    px(0, 34, 60, 2, "#8a8378");
    cap(px, 6, 8, 46, snow);
  });

/* ------------------------------ by the sea ------------------------------ */

const harbour: Building = (snow) =>
  built(60, 40, (px) => {
    // the fishermen's hall, with a small lighthouse behind it
    px(47, 6, 9, 34, "#ffffff");
    px(54, 6, 2, 34, "#d5dce2");
    for (const y of [12, 24]) px(47, y, 9, 5, "#e8452c");
    px(46, 5, 11, 1, "#3b4048");
    win(px, 49, 1, 5, 4);
    px(48, 0, 7, 1, "#c43a24");
    boards(px, 2, 16, 42, 24, "#cfdbe2", "#b7c6d0");
    roof(px, 0, 8, 46, 8, 0.9, BLUE, snow);
    px(5, 22, 20, 18, "#46586a");
    // crates of fish inside the open door
    for (const x of [7, 14]) { px(x, 34, 6, 5, "#5b9bc4"); px(x, 34, 6, 1, "#ffffff"); px(x + 1, 33, 4, 1, "#c3d3dd"); }
    win(px, 29, 22, 11, 6);
    px(29, 32, 12, 1, "#8a5a2b");
    for (let i = 0; i < 4; i++) px(30 + i * 3, 33, 2, 3, i % 2 ? "#f08a24" : "#f2c14e"); // floats
  });
const fishMarket: Building = (snow) =>
  built(60, 34, (px) => {
    boards(px, 2, 9, 30, 25, "#dfe7ea", "#c9d5da");
    roof(px, 0, 3, 34, 6, 0.8, BLUE, snow);
    awning(px, 2, 14, 30, "#3d6fa8");
    win(px, 4, 20, 14, 7);
    px(4, 27, 14, 5, "#8a5a2b");
    ["#9fb4c4", "#e8845c", "#9fb4c4", "#e8845c"].forEach((c, i) => { px(5 + i * 3, 26, 3, 1, c); });
    px(21, 20, 9, 14, "#5b7f9c");
    win(px, 22, 21, 7, 9);
    // the swim-ring and souvenir shop
    boards(px, 35, 13, 24, 21, "#f7e3b8", "#e5cd9c");
    roof(px, 34, 7, 26, 6, 0.7, RED, snow);
    win(px, 37, 19, 10, 8);
    px(50, 18, 7, 16, "#8a5a2b");
    px.disc(42, 31, 3.2, "#e8452c");
    px.disc(42, 31, 1.3, "#f7e3b8");
    px(39, 30, 1, 2, "#ffffff");
    px(44, 30, 1, 2, "#ffffff");
  });
const seaHouse: Building = (snow) =>
  built(48, 36, (px) => {
    px(4, 14, 38, 22, "#ffffff");
    px(39, 14, 3, 22, "#d5dce2");
    roof(px, 0, 4, 46, 10, 1.3, BLUE, snow);
    win(px, 8, 19, 8, 7);
    win(px, 28, 19, 8, 7);
    for (const x of [6, 16, 26, 36]) px(x, 19, 2, 7, "#4a86b8");
    px(19, 20, 7, 16, "#e0a84c");
    px(24, 28, 1, 2, "#7a5230");
    px(0, 31, 48, 1, "#ffffff");
    for (let x = 0; x < 18; x += 4) px(x, 29, 2, 7, "#ffffff");
    for (let x = 29; x < 48; x += 4) px(x, 29, 2, 7, "#ffffff");
  });
const ferry: Building = (snow) =>
  built(62, 38, (px) => {
    px(0, 28, 62, 8, "#4f97c4");
    for (const x of [2, 14, 40, 52]) px(x, 33, 7, 1, "#d6ecf7");
    px(33, 3, 7, 9, "#e8452c");
    px(33, 3, 7, 2, "#3b4048");
    px(18, 11, 28, 6, "#ffffff");
    px(12, 17, 38, 8, "#f1f4f6");
    for (let x = 21; x < 44; x += 6) win(px, x, 12, 4, 4);
    for (let x = 15; x < 48; x += 6) win(px, x, 19, 4, 4);
    px.shape([[4, 25], [57, 25], [51, 32], [10, 32]], "#2f5d8a");
    px.shape([[4, 25], [57, 25], [55.3, 27], [5.7, 27]], "#e8452c");
    // the pier people wait on
    px(0, 34, 62, 4, "#a07a50");
    px(0, 34, 62, 1, "#c79c6b");
    for (const x of [4, 24, 44]) px(x, 31, 3, 4, "#6b4a33");
    cap(px, 18, 10, 28, snow);
  });

/* ------------------------------ mountain village ------------------------------ */

const woodSchool: Building = (snow) =>
  built(58, 42, (px) => {
    boards(px, 2, 19, 54, 23, "#b98f64", "#a27a52");
    roof(px, 0, 11, 58, 8, 1, RED, snow);
    px(23, 4, 12, 15, "#c9a273");
    roof(px, 21, 0, 16, 5, 1.4, RED, snow);
    clock(px, 29, 11, 3.2);
    for (const x of [5, 13, 39, 47]) { win(px, x, 24, 6, 8); px(x + 3, 24, 1, 8, "#f3e8d6"); px(x, 28, 6, 1, "#f3e8d6"); }
    px(22, 27, 14, 15, "#7a5230");
    win(px, 24, 29, 4, 11);
    win(px, 30, 29, 4, 11);
  });
const sawmill: Building = (snow) =>
  built(58, 34, (px) => {
    boards(px, 3, 13, 36, 21, "#a87c52", "#8f6640");
    roof(px, 0, 4, 42, 9, 1.1, ["#8f7a5c", "#75634a"], snow);
    px(7, 19, 17, 15, "#4e3a2b");
    px(9, 28, 13, 2, "#d9ad78");
    px(9, 25, 11, 2, "#c99d6b");
    win(px, 28, 19, 8, 6);
    // logs waiting outside
    for (const [x, y] of [[41, 29], [47, 29], [53, 29], [44, 24], [50, 24], [47, 19]]) {
      px.disc(x + 2.5, y + 2.5, 2.9, "#8a5a2b");
      px.disc(x + 2.5, y + 2.5, 2.1, "#e3bd8a");
      px.disc(x + 2.5, y + 2.5, 1.2, "#c99d6b");
      px.disc(x + 2.5, y + 2.5, 0.7, "#e3bd8a");
    }
    if (snow) for (const [x, y] of [[41, 28], [53, 28], [44, 23], [50, 23], [47, 18]]) px(x, y, 5, 1, "#ffffff");
  });
const farmStand: Building = (snow) =>
  built(56, 32, (px) => {
    boards(px, 4, 11, 32, 21, "#b98f64", "#a27a52");
    roof(px, 0, 2, 40, 9, 1.2, THATCH, snow);
    px(6, 15, 28, 11, "#5b4030");
    win(px, 7, 16, 9, 6);
    curtainOver(px, 18, 15, 15, "#4c7a3a");
    // vegetables on the counter
    px(5, 26, 30, 6, "#d9ad78");
    px(5, 26, 30, 1, "#efcf9f");
    ["#e8452c", "#78c460", "#f08a24", "#ffffff", "#7a5aa8", "#f2c14e"].forEach((c, i) => px.disc(7 + i * 4 + 1.5, 24.6, 1.6, c));
    // post office
    px(41, 14, 14, 18, "#f1e6cf");
    roof(px, 39, 9, 17, 5, 0.9, RED, snow);
    win(px, 44, 18, 8, 5);
    px(50, 25, 4, 7, "#e8452c");
    px(51, 27, 2, 1, "#1f1a17");
  });
const thatched: Building = (snow) =>
  built(52, 38, (px) => {
    roof(px, 0, 2, 52, 19, 0.85, THATCH, snow);
    px(17, 0, 18, 3, snow ? "#ffffff" : "#7a6238");
    for (const x of [19, 25, 31]) px(x, 0, 2, 5, "#7a6238");
    boards(px, 5, 22, 42, 16, "#a87c52", "#8f6640");
    win(px, 9, 25, 12, 8);
    for (const x of [12, 15, 18]) px(x, 25, 1, 8, "#f3e8d6");
    px(7, 35, 17, 2, "#d9ad78");
    px(28, 25, 9, 13, "#5b4030");
    win(px, 39, 25, 5, 5);
    // persimmons drying under the eaves
    for (const x of [38, 41, 44]) { px(x, 22, 1, 2, "#e3d3b8"); px(x - 0.5, 23, 2, 2, "#f08a24"); }
  });
const ruralStop: Building = (snow) =>
  built(62, 34, (px) => {
    // a one-car train at a wooden halt
    px(18, 9, 42, 2, "#8a949c");
    px(16, 11, 46, 18, "#f1e2bd");
    px(16, 20, 46, 9, "#c0563f");
    for (const x of [26, 33, 40, 47]) win(px, x, 13, 6, 6);
    for (const x of [18, 55]) { px(x, 12, 6, 16, "#a2442f"); win(px, x + 1, 13, 4, 7); }
    for (const x of [22, 29, 45, 52]) wheel(px, x, 29);
    px(0, 32, 62, 2, "#8a8378");
    boards(px, 1, 15, 13, 17, "#a87c52", "#8f6640");
    roof(px, 0, 9, 16, 6, 0.8, ["#8f7a5c", "#75634a"], snow);
    win(px, 4, 18, 7, 5);
    px(2, 27, 11, 2, "#d9ad78");
    cap(px, 18, 8, 42, snow);
  });

/* ------------------------------ which stands where ------------------------------ */

type Places = Record<Exclude<PlaceId, "park">, Building>;
const TOWNS: Record<AreaKind, Places> = {
  都会: { school, office, shop, cafe: flats, away: station },
  郊外: { school, office: officePark, shop: supermarket, cafe: house, away: station },
  下町: { school, office: workshop, shop: oldShops, cafe: rowHouse, away: tram },
  海辺の町: { school, office: harbour, shop: fishMarket, cafe: seaHouse, away: ferry },
  山あいの村: { school: woodSchool, office: sawmill, shop: farmStand, cafe: thatched, away: ruralStop },
};

export function buildingFor(place: Exclude<PlaceId, "park">, area: AreaKind): Building {
  return TOWNS[area][place];
}
