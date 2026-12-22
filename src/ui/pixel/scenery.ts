/**
 * Pixel-art scenery: rooms (wall, floor, window, furniture), the road and the town.
 * Everything is painted once into one background canvas per home layout.
 */
import type { AreaKind, PlaceId, RoomId } from "../../sim/types";
import { dither, sprite, tone, type Paint } from "./art";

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

const WALL: Partial<Record<RoomId, [string, string]>> = {
  bedroom: ["#efe4dc", "#e3d3c8"],
  kids: ["#e4efe6", "#d2e2d5"],
  study: ["#e8e0d2", "#d8ccb8"],
  living: ["#f6ecd8", "#eadbbd"],
  kitchen: ["#f7f3ea", "#e6dfcf"],
};

/* ------------------------------ furniture ------------------------------ */

const wood = "#b07a45";
const woodDark = "#8a5a2b";

const bed = () =>
  sprite(26, 14, (px) => {
    px(0, 0, 4, 14, woodDark);
    px(4, 5, 22, 7, "#f4f0ea");
    px(4, 5, 7, 4, "#ffffff");
    px(11, 6, 15, 6, "#e8452c");
    px(11, 6, 15, 1, "#f26b55");
    px(4, 12, 22, 2, wood);
  });
const wardrobe = () =>
  sprite(14, 24, (px) => {
    px(0, 0, 14, 24, wood);
    px(7, 2, 1, 20, woodDark);
    px(5, 10, 1, 3, "#f2d27a");
    px(9, 10, 1, 3, "#f2d27a");
    px(0, 0, 14, 2, tone(wood, -0.2));
  });
const desk = (pc: boolean) =>
  sprite(20, 16, (px) => {
    px(0, 6, 20, 3, wood);
    px(1, 9, 2, 7, woodDark);
    px(17, 9, 2, 7, woodDark);
    if (pc) {
      px(6, 0, 9, 6, "#2c3440");
      px(7, 1, 7, 4, "#7fc3e8");
      px(9, 6, 3, 1, "#2c3440");
    } else {
      px(4, 3, 5, 3, "#f4f0ea");
      px(12, 2, 2, 4, "#e8452c");
    }
  });
const shelf = (books: boolean) =>
  sprite(14, 22, (px) => {
    px(0, 0, 14, 22, wood);
    for (const y of [2, 9, 16]) {
      px(1, y, 12, 5, tone(wood, 0.35));
      if (books) ["#e8452c", "#f08a24", "#3d6fa8", "#f4f0ea", "#4c9a2a"].forEach((c, i) => px(2 + i * 2, y + 1 + ((i + y) % 2), 2, 4 - ((i + y) % 2), c));
    }
  });
const sofa = () =>
  sprite(30, 14, (px) => {
    px(0, 2, 30, 10, "#d9603e");
    px(0, 0, 30, 5, "#c44d2e");
    px(0, 4, 4, 9, "#b8452a");
    px(26, 4, 4, 9, "#b8452a");
    px(5, 6, 9, 3, "#ee7b57");
    px(15, 6, 10, 3, "#ee7b57");
    px(2, 12, 2, 2, woodDark);
    px(26, 12, 2, 2, woodDark);
  });
const tv = () =>
  sprite(20, 18, (px) => {
    px(0, 0, 20, 12, "#26282c");
    px(1, 1, 18, 10, "#3a4656");
    px(2, 2, 6, 2, "#5a6a80");
    px(2, 12, 16, 6, wood);
    px(3, 14, 6, 1, woodDark);
    px(11, 14, 6, 1, woodDark);
  });
const plant = () =>
  sprite(8, 14, (px) => {
    px(1, 9, 6, 5, "#c0563f");
    px(0, 2, 3, 7, "#4c9a2a");
    px(3, 0, 3, 9, "#5fb83a");
    px(5, 3, 3, 6, "#3f8a24");
  });
const table = () =>
  sprite(24, 12, (px) => {
    px(0, 2, 24, 3, wood);
    px(0, 2, 24, 1, tone(wood, -0.25));
    px(2, 5, 2, 7, woodDark);
    px(20, 5, 2, 7, woodDark);
    px(5, 0, 4, 2, "#f4f0ea");
    px(14, 0, 4, 2, "#f4f0ea");
  });
const fridge = () =>
  sprite(12, 26, (px) => {
    px(0, 0, 12, 26, "#e6ebee");
    px(10, 0, 2, 26, "#c8d0d6");
    px(0, 9, 12, 1, "#a8b2ba");
    px(1, 3, 1, 4, "#8a949c");
    px(1, 12, 1, 6, "#8a949c");
  });
const stove = () =>
  sprite(20, 16, (px) => {
    px(0, 2, 20, 14, "#dfe4e7");
    px(0, 0, 20, 3, "#c8d0d6");
    px(2, 0, 5, 1, "#2c2c2c");
    px(12, 0, 5, 1, "#2c2c2c");
    px(3, 6, 14, 7, "#9aa3ad");
    px(4, 7, 12, 5, "#2c3440");
  });
const rug = (color: string) => sprite(28, 5, (px) => {
  px(0, 0, 28, 5, color);
  for (let i = 1; i < 28; i += 3) px(i, 2, 1, 1, tone(color, -0.3));
}, false);
const tree = (big: boolean) =>
  sprite(big ? 22 : 16, big ? 30 : 22, (px) => {
    const w = big ? 22 : 16;
    const h = big ? 30 : 22;
    px(w / 2 - 2, h - 9, 4, 9, "#7a5230");
    px(1, 3, w - 2, h - 12, "#5f9e4a");
    px(3, 0, w - 6, 4, "#5f9e4a");
    px(4, 4, 5, 4, "#7fc160");
    px(w - 7, 8, 4, h - 18, "#4a8538");
  });
const flowers = () =>
  sprite(20, 6, (px) => {
    px(0, 3, 20, 3, "#7a5230");
    ["#e8452c", "#f08a24", "#ffffff", "#e8452c", "#f2d27a"].forEach((c, i) => {
      px(1 + i * 4, 0, 2, 2, c);
      px(2 + i * 4, 2, 1, 1, "#4c9a2a");
    });
  });

/* ------------------------------ town buildings ------------------------------ */

const win = (px: Paint, x: number, y: number, w = 4, h = 4) => {
  px(x, y, w, h, "#9fd0ee");
  px(x, y, w, 1, "#d9efff");
};

const school = () =>
  sprite(48, 32, (px) => {
    px(0, 10, 48, 22, "#f1e6cf");
    px(0, 10, 48, 2, "#dccbaa");
    px(18, 0, 12, 12, "#f1e6cf");
    px(21, 2, 6, 6, "#ffffff");
    px(23, 3, 1, 3, "#1f1a17");
    px(24, 5, 2, 1, "#1f1a17");
    for (const x of [3, 10, 34, 41]) win(px, x, 15);
    for (const x of [3, 10, 34, 41]) win(px, x, 23);
    px(20, 20, 8, 12, woodDark);
  });
const office = () =>
  sprite(36, 40, (px) => {
    px(0, 0, 24, 40, "#8fa4b8");
    px(22, 0, 2, 40, "#7a8ea2");
    px(24, 12, 12, 28, "#a9b8c6");
    for (let y = 3; y < 36; y += 6) for (const x of [3, 9, 15]) win(px, x, y, 4, 3);
    for (let y = 15; y < 36; y += 6) win(px, 27, y, 6, 3);
    px(9, 34, 6, 6, "#4b5058");
  });
const shop = () =>
  sprite(46, 26, (px) => {
    px(0, 8, 46, 18, "#f6efe2");
    for (let x = 0; x < 46; x += 6) px(x, 4, 3, 6, "#e8452c");
    for (let x = 3; x < 46; x += 6) px(x, 4, 3, 6, "#ffffff");
    px(0, 2, 46, 2, "#c43a24");
    win(px, 3, 13, 14, 10);
    win(px, 29, 13, 14, 10);
    px(19, 12, 8, 14, woodDark);
    px(14, 5, 18, 1, "#1f1a17");
  });
const house = () =>
  sprite(36, 28, (px) => {
    for (let i = 0; i < 12; i++) px(i * 1.5, 12 - i, 36 - i * 3, 1, "#c0563f");
    px(0, 12, 36, 1, "#a2442f");
    px(3, 13, 30, 15, "#fbf4e6");
    win(px, 6, 16, 6, 5);
    win(px, 24, 16, 6, 5);
    px(15, 18, 6, 10, woodDark);
  });
const train = () =>
  sprite(56, 18, (px) => {
    px(0, 2, 56, 12, "#eef1f3");
    px(0, 9, 56, 2, "#e8452c");
    for (const x of [4, 15, 26, 37, 48]) win(px, x, 4, 6, 4);
    px(6, 14, 5, 4, "#2c2c2c");
    px(44, 14, 5, 4, "#2c2c2c");
  });
const bench = () =>
  sprite(18, 8, (px) => {
    px(0, 2, 18, 2, wood);
    px(0, 0, 18, 1, woodDark);
    px(2, 4, 2, 4, "#2c2c2c");
    px(14, 4, 2, 4, "#2c2c2c");
  });

/* ------------------------------ painting ------------------------------ */

function blit(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number): void {
  ctx.drawImage(img, Math.round(x), Math.round(y));
}

/** Stands a sprite on the floor line at a fraction across the room. */
function place(ctx: CanvasRenderingContext2D, r: Rect, img: HTMLCanvasElement, frac: number, floorOffset = 0): void {
  const floor = r.y + wallHeight(r) + 6 + floorOffset;
  blit(ctx, img, r.x + r.w * frac - img.width / 2, floor - img.height);
}

export function paintRoom(ctx: CanvasRenderingContext2D, room: Exclude<RoomId, "outside">, r: Rect): void {
  const px: Paint = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const wh = wallHeight(r);
  if (room === "garden") {
    dither(px, r.x, r.y, r.w, r.h, "#86bf5e", "#76ad50", 0.3);
    for (let x = r.x + 2; x < r.x + r.w; x += 6) {
      px(x, r.y + 4, 2, wh - 2, "#f4efe4");
    }
    px(r.x, r.y + 8, r.w, 2, "#f4efe4");
    px(r.x, r.y + wh - 4, r.w, 2, "#e0d8c6");
    place(ctx, r, tree(true), 0.8, 2);
    place(ctx, r, flowers(), 0.3, 16);
    place(ctx, r, tree(false), 0.15, 0);
  } else {
    const [wall, wallDark] = WALL[room] ?? ["#f2eadb", "#e0d4bd"];
    // wall with a subtle pattern
    dither(px, r.x, r.y, r.w, wh, wall, wallDark, 0.12);
    px(r.x, r.y + wh - 3, r.w, 3, "#d8c2a0");
    px(r.x, r.y + wh - 3, r.w, 1, "#c4aa82");
    // floor
    if (room === "kitchen") {
      for (let y = r.y + wh; y < r.y + r.h; y += 4)
        for (let x = r.x; x < r.x + r.w; x += 4) px(x, y, 4, 4, ((x - r.x) / 4 + (y - r.y) / 4) % 2 === 0 ? "#ece6da" : "#d9d0c0");
    } else {
      const base = room === "study" ? "#a8805c" : "#c99d6b";
      px(r.x, r.y + wh, r.w, r.h - wh, base);
      for (let y = r.y + wh + 4; y < r.y + r.h; y += 5) px(r.x, y, r.w, 1, tone(base, 0.12));
      for (let y = r.y + wh, row = 0; y < r.y + r.h; y += 5, row++)
        for (let x = r.x + (row % 2) * 9; x < r.x + r.w; x += 18) px(x, y, 1, 4, tone(base, 0.12));
    }
    // window
    const wx = r.x + Math.round(r.w * 0.55);
    const wy = r.y + 6;
    px(wx - 1, wy - 1, 18, 14, "#7a5230");
    px(wx, wy, 16, 12, "#9fd3f0");
    px(wx, wy, 16, 2, "#c8e8f8");
    px(wx + 7, wy, 2, 12, "#7a5230");
    px(wx - 2, wy + 12, 20, 2, "#8a6038");
    // curtains
    const curtain = room === "kids" ? "#f08a24" : room === "kitchen" ? "#e8e2d4" : "#e8452c";
    px(wx - 4, wy - 2, 4, 15, curtain);
    px(wx + 16, wy - 2, 4, 15, curtain);
    px(wx - 4, wy - 3, 24, 1, "#5a3a1e");
    // wall decorations
    const dx = r.x + Math.round(r.w * 0.3);
    if (room === "living" || room === "bedroom" || room === "study") {
      px(dx, r.y + 8, 12, 9, "#5a3a1e");
      px(dx + 1, r.y + 9, 10, 7, room === "living" ? "#9cc47a" : "#f2d27a");
      px(dx + 1, r.y + 13, 10, 3, room === "living" ? "#5f9e4a" : "#e8452c");
    }
    if (room === "kitchen" || room === "living") {
      const cx = r.x + Math.round(r.w * (room === "kitchen" ? 0.35 : 0.12));
      px(cx, r.y + 6, 7, 7, "#1f1a17");
      px(cx + 1, r.y + 7, 5, 5, "#ffffff");
      px(cx + 3, r.y + 8, 1, 2, "#1f1a17");
      px(cx + 3, r.y + 9, 2, 1, "#1f1a17");
    }
    if (room === "kids") {
      for (let i = 0; i < 6; i++) px(r.x + 8 + i * 7, r.y + 6 + (i % 2) * 2, 4, 4, ["#e8452c", "#f08a24", "#4a90c2", "#f2d27a", "#4c9a2a", "#e8452c"][i]);
      px(r.x + 6, r.y + 7, 44, 1, "#8a6038");
    }
    // furniture
    switch (room) {
      case "bedroom":
        place(ctx, r, bed(), 0.2, 8);
        place(ctx, r, wardrobe(), 0.88);
        place(ctx, r, plant(), 0.4);
        break;
      case "kids":
        place(ctx, r, rug("#f08a24"), 0.45, 14);
        place(ctx, r, desk(false), 0.15);
        place(ctx, r, shelf(true), 0.88);
        break;
      case "study":
        place(ctx, r, desk(true), 0.22);
        place(ctx, r, shelf(true), 0.86);
        place(ctx, r, shelf(true), 0.7);
        break;
      case "living":
        place(ctx, r, rug("#e8c07a"), 0.45, 16);
        place(ctx, r, sofa(), 0.2, 6);
        place(ctx, r, tv(), 0.75);
        place(ctx, r, plant(), 0.95);
        break;
      case "kitchen":
        place(ctx, r, stove(), 0.12);
        place(ctx, r, table(), 0.45, 12);
        place(ctx, r, fridge(), 0.88);
        break;
    }
  }
  // room frame
  px(r.x, r.y, r.w, 1, "#1f1a17");
  px(r.x, r.y, 1, r.h, "#1f1a17");
  px(r.x + r.w - 1, r.y, 1, r.h, "#1f1a17");
  px(r.x, r.y + r.h - 1, r.w, 1, "#1f1a17");
}

const BUILDINGS: Record<PlaceId, () => HTMLCanvasElement> = { school, office, shop, park: () => tree(true), cafe: house, away: train };

export function paintTown(ctx: CanvasRenderingContext2D, place: PlaceId, r: Rect, area: AreaKind): void {
  const px: Paint = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const ground = r.y + r.h - 10;
  // pavement
  dither(px, r.x, ground, r.w, 10, place === "park" ? "#86bf5e" : "#c9c1b2", place === "park" ? "#76ad50" : "#b8b0a0", 0.25);
  px(r.x, ground, r.w, 1, "#9a9384");
  if (place === "park") {
    if (area === "海辺の町") {
      px(r.x, ground - 12, r.w, 12, "#6fb2d9");
      for (let x = r.x + 2; x < r.x + r.w; x += 8) px(x, ground - 9, 4, 1, "#ffffff");
      dither(px, r.x, ground, r.w, 10, "#ead9a8", "#dcc78e", 0.3);
    } else {
      blit(ctx, tree(true), r.x + 4, ground - 30);
      blit(ctx, tree(false), r.x + r.w - 20, ground - 22);
      blit(ctx, bench(), r.x + r.w / 2 - 9, ground - 6);
    }
  } else {
    const b = BUILDINGS[place]();
    blit(ctx, b, r.x + r.w / 2 - b.width / 2, ground - b.height + 2);
  }
  px(r.x + r.w - 1, r.y, 1, r.h, "rgba(31,26,23,0.35)");
}

/** Faraway scenery behind the town, by the family's area. */
export function paintBackdrop(ctx: CanvasRenderingContext2D, y: number, h: number, area: AreaKind): void {
  const px: Paint = (x, yy, w, hh, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(yy), Math.round(w), Math.round(hh));
  };
  const far = "#b9c9d6";
  if (area === "都会") {
    for (let x = 0, i = 0; x < VIEW_W; x += 14 + (i % 3) * 4, i++) px(x, y + 4 + ((i * 13) % 16), 12 + (i % 2) * 4, h, far);
  } else if (area === "山あいの村") {
    for (let x = 0; x < VIEW_W; x++) px(x, y + 6 + Math.abs(((x * 0.9) % 60) - 30) * 0.5, 1, h, far);
  } else if (area === "海辺の町") {
    px(0, y + h / 2, VIEW_W, h / 2, "#8cc0de");
    for (let x = 0; x < VIEW_W; x += 12) px(x + 3, y + h / 2 + 3, 5, 1, "#d6ecf7");
  } else if (area === "下町") {
    for (let x = 0; x < VIEW_W; x += 10) {
      px(x, y + 14, 10, h, far);
      for (let i = 0; i < 5; i++) px(x + i, y + 14 - i, 10 - i * 2, 1, far);
    }
    px(300, y, 3, h, far);
  } else {
    for (let x = 0; x < VIEW_W; x++) px(x, y + 10 + Math.sin(x / 30) * 4, 1, h, far);
  }
}
