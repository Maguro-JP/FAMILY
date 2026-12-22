/**
 * Furniture sprites, where they stand in each room, and the spots where people use them.
 * Furniture is separate from the painted room so people can pass in front of and behind it.
 */
import type { ActionId, Comfort, HomeKind, RoomId, World } from "../../sim/types";
import { sprite, tone, type Paint } from "./art";
import { HOME_STYLE, type Wood } from "./homeStyle";
import { wallHeight, type Rect } from "./scenery";

/* ------------------------------ sprites ------------------------------ */

const bed = (cover: string, { wood, woodDark, woodLight }: Wood) =>
  sprite(30, 15, (px) => {
    px(0, 0, 3, 15, woodDark);
    px(0, 0, 3, 1, woodLight);
    px(3, 5, 25, 7, "#f4f0ea");
    px(4, 4, 7, 5, "#ffffff");
    px(4, 8, 7, 1, "#d9d3ca");
    px(12, 5, 16, 7, cover);
    px(12, 5, 16, 1, tone(cover, -0.3));
    px(12, 7, 16, 1, "#ffffff");
    px(3, 12, 25, 2, wood);
    px(28, 5, 2, 10, woodDark);
  });
const wardrobe = ({ wood, woodDark, woodLight }: Wood) =>
  sprite(15, 25, (px) => {
    px(0, 0, 15, 25, wood);
    px(0, 0, 15, 2, woodLight);
    px(1, 3, 6, 15, tone(wood, -0.12));
    px(8, 3, 6, 15, tone(wood, -0.12));
    px(7, 2, 1, 17, woodDark);
    px(1, 20, 13, 3, tone(wood, -0.12));
    px(5, 10, 1, 3, "#f2d27a");
    px(9, 10, 1, 3, "#f2d27a");
    px(6, 21, 3, 1, "#f2d27a");
    px(13, 2, 2, 23, tone(wood, 0.18));
  });
const nightstand = ({ wood, woodDark, woodLight }: Wood) =>
  sprite(9, 15, (px) => {
    px(2, 0, 5, 4, "#f6d58a");
    px(1, 3, 7, 1, "#e0b45c");
    px(4, 4, 1, 3, woodDark);
    px(0, 7, 9, 8, wood);
    px(0, 7, 9, 1, woodLight);
    px(1, 10, 7, 1, woodDark);
    px(4, 12, 1, 1, "#f2d27a");
  });
const desk = (pc: boolean, { wood, woodDark, woodLight }: Wood) =>
  sprite(24, 17, (px) => {
    if (pc) {
      px(7, 0, 11, 7, "#2c3440");
      px(8, 1, 9, 5, "#7fc3e8");
      px(9, 2, 5, 1, "#d9efff");
      px(9, 4, 3, 1, "#d9efff");
      px(11, 7, 3, 1, "#2c3440");
    } else {
      px(3, 4, 7, 4, "#f4f0ea");
      px(4, 5, 4, 1, "#9aa3ad");
      px(14, 3, 2, 5, "#e8452c");
      px(17, 1, 1, 7, "#5b6670");
      px(15, 0, 6, 2, "#f2c14e");
    }
    px(0, 8, 24, 2, woodLight);
    px(0, 10, 24, 1, woodDark);
    px(1, 11, 2, 6, woodDark);
    px(15, 11, 8, 6, wood);
    px(16, 13, 6, 1, woodDark);
  });
const shelf = ({ woodDark, woodLight }: Wood) =>
  sprite(16, 24, (px) => {
    px(0, 0, 16, 24, woodDark);
    px(0, 0, 16, 1, woodLight);
    const colors = ["#e8452c", "#f08a24", "#3d6fa8", "#f4f0ea", "#4c9a2a", "#7a4f9a", "#f2c14e"];
    [2, 9, 16].forEach((y, row) => {
      px(1, y, 14, 6, "#5e3a1c");
      let x = 2;
      for (let i = 0; x < 13; i++) {
        const h = 4 + ((i * 3 + row) % 3 === 0 ? 1 : 0);
        px(x, y + 6 - h, i % 3 === 2 ? 1 : 2, h, colors[(i * 2 + row * 3) % colors.length]);
        x += i % 3 === 2 ? 1 : 2;
      }
    });
  });
const sofa = ({ woodDark }: Wood, [body, seat]: [string, string]) =>
  sprite(44, 17, (px) => {
    px(2, 0, 40, 9, body);
    px(2, 0, 40, 1, tone(body, -0.3));
    px(21, 1, 1, 8, tone(body, 0.16));
    px(4, 8, 36, 5, seat);
    px(4, 8, 36, 1, tone(seat, -0.25));
    px(22, 9, 1, 4, body);
    px(0, 5, 5, 10, tone(body, 0.07));
    px(0, 5, 5, 1, tone(body, -0.3));
    px(39, 5, 5, 10, tone(body, 0.07));
    px(39, 5, 5, 1, tone(body, -0.3));
    px(5, 13, 34, 2, tone(body, 0.16));
    px(6, 3, 6, 6, "#f2c14e");
    px(6, 3, 6, 1, "#f8dc92");
    px(2, 15, 2, 2, woodDark);
    px(40, 15, 2, 2, woodDark);
  });
/** Three legless chairs in a row, for a room with straw mats. People sit where they would on the sofa. */
const floorChairs = ([body, seat]: [string, string]) =>
  sprite(44, 17, (px) => {
    for (const x of [4, 16, 28]) {
      px(x + 1, 3, 10, 9, body);
      px(x + 1, 3, 10, 1, tone(body, -0.3));
      px(x, 11, 12, 4, seat);
      px(x, 11, 12, 1, tone(seat, -0.25));
      px(x, 14, 12, 1, tone(body, 0.2));
    }
  });
/** Bedding laid straight on the mats. */
const futon = (cover: string) =>
  sprite(30, 12, (px) => {
    px(0, 2, 30, 9, "#f4f0ea");
    px(0, 10, 30, 2, "#cfc8ba");
    px(2, 1, 7, 6, "#ffffff");
    px(2, 6, 7, 1, "#d9d3ca");
    px(10, 2, 20, 8, cover);
    px(10, 2, 20, 2, "#ffffff");
    for (let x = 13; x < 29; x += 5) for (const y of [5, 8]) px(x + (y === 8 ? 2 : 0), y, 1, 1, tone(cover, -0.55));
  });
/** A paper lantern on legs. */
const paperLamp = () =>
  sprite(9, 27, (px) => {
    px(1, 1, 7, 13, "#f8e2ae");
    for (const x of [0, 8]) px(x, 0, 1, 27, "#452c1c");
    for (const y of [0, 7, 14]) px(0, y, 9, 1, "#452c1c");
    px(4, 1, 1, 13, "#dcbd7c");
    px(0, 23, 9, 1, "#452c1c");
  });
export const tvFrame = (state: "off" | 0 | 1, { wood, woodDark, woodLight }: Wood) =>
  sprite(24, 21, (px) => {
    px(0, 0, 24, 14, "#26282c");
    if (state === "off") {
      px(1, 1, 22, 12, "#3a4656");
      px(3, 2, 7, 2, "#5a6a80");
    } else {
      px(1, 1, 22, 12, state === 0 ? "#8fd0f0" : "#ffe3a0");
      px(1, 9, 22, 4, state === 0 ? "#6cbf5a" : "#e88a5a");
      px(state === 0 ? 6 : 13, 5, 4, 6, "#e8452c");
      px(state === 0 ? 7 : 14, 3, 2, 2, "#f7d2b0");
    }
    px(1, 14, 22, 7, wood);
    px(1, 14, 22, 1, woodLight);
    px(3, 17, 8, 2, woodDark);
    px(13, 17, 8, 2, woodDark);
  });
const plant = () =>
  sprite(11, 18, (px) => {
    px(2, 12, 7, 6, "#c0563f");
    px(1, 11, 9, 2, "#d8705a");
    px(0, 4, 3, 5, "#3f8a24");
    px(3, 0, 4, 11, "#5fb83a");
    px(4, 0, 1, 9, "#8ad862");
    px(8, 3, 3, 6, "#3f8a24");
    px(1, 8, 9, 3, "#4c9a2a");
  });
const lowTable = ({ woodDark, woodLight }: Wood) =>
  sprite(26, 9, (px) => {
    px(0, 2, 26, 3, woodLight);
    px(0, 5, 26, 1, woodDark);
    px(2, 6, 2, 3, woodDark);
    px(22, 6, 2, 3, woodDark);
    px(6, 0, 3, 2, "#ffffff");
    px(14, 1, 6, 1, "#7fc3e8");
  });
const diningTable = ({ woodDark, woodLight }: Wood, comfort: Comfort) => {
  const up = comfort === "ゆとり" ? 6 : 0; // room for the flowers
  return sprite(40, 13 + up, (paint) => {
    const px: Paint = (x, y, w, h, c) => paint(x, y + up, w, h, c);
    px(0, 2, 40, 4, woodLight);
    px(0, 6, 40, 1, woodDark);
    px(12, 2, 16, 5, "#f4f0ea");
    px(12, 6, 16, 1, "#e8452c");
    px(2, 7, 2, 6, woodDark);
    px(36, 7, 2, 6, woodDark);
    if (comfort === "節約") {
      // rice balls on one plate
      px(16, 2, 8, 2, "#ffffff");
      for (const x of [17, 20]) px(x, 1, 2, 2, "#1f1a17");
      return;
    }
    px(18, 0, 4, 3, "#4a90c2");
    px(19, -1, 2, 2, "#f08a24");
    if (comfort === "ゆとり") {
      // a bunch of flowers and a cake
      px(16, -5, 3, 3, "#e8452c");
      px(19, -6, 3, 3, "#f7a8b8");
      px(22, -4, 2, 3, "#f2c14e");
      px(18, -2, 4, 2, "#4c9a2a");
      px(27, -1, 7, 3, "#fff3dc");
      px(27, -1, 7, 1, "#e8452c");
    }
    for (const x of [4, 13, 25, 33]) {
      px(x, 3, 4, 1, "#ffffff");
      px(x + 1, 2, 2, 1, "#f2c14e");
    }
  });
};
const chair = ({ wood, woodDark, woodLight }: Wood) =>
  sprite(8, 14, (px) => {
    px(0, 0, 8, 7, woodDark);
    px(1, 1, 6, 4, wood);
    px(0, 7, 8, 2, woodLight);
    px(0, 9, 2, 5, woodDark);
    px(6, 9, 2, 5, woodDark);
  });
const fridge = () =>
  sprite(13, 28, (px) => {
    px(0, 0, 13, 28, "#e6ebee");
    px(0, 0, 13, 1, "#ffffff");
    px(11, 0, 2, 28, "#c1cad1");
    px(0, 10, 13, 1, "#98a3ac");
    px(1, 4, 1, 4, "#7d8890");
    px(1, 13, 1, 6, "#7d8890");
    px(5, 3, 3, 3, "#f2c14e");
    px(6, 14, 3, 4, "#f7b7a8");
  });
export const stoveFrame = (state: "off" | 0 | 1) =>
  sprite(22, 21, (px) => {
    if (state !== "off") {
      px(3, 0, 7, 4, "#5b6670");
      px(3, 0, 7, 1, "#8f9aa4");
      px(state === 0 ? 4 : 6, 4, 2, 1, "#ffb03a");
      px(state === 0 ? 7 : 4, 4, 2, 1, "#e8452c");
    } else px(4, 1, 6, 3, "#c43a24");
    px(0, 5, 22, 16, "#dfe4e7");
    px(0, 5, 22, 2, "#b9c3ca");
    px(2, 8, 2, 1, "#4b5058");
    px(6, 8, 2, 1, "#4b5058");
    px(14, 8, 5, 1, "#e8452c");
    px(3, 11, 16, 8, "#9aa3ad");
    px(4, 12, 14, 6, state === "off" ? "#2c3440" : "#8a3a1e");
  });
/** Sink with a tap, a drying rack and a cupboard below. */
const sink = ({ woodDark }: Wood) =>
  sprite(24, 18, (px) => {
    px(10, 0, 1, 4, "#8f9aa4");
    px(10, 0, 4, 1, "#c1cad1");
    px(2, 1, 1, 3, "#7fc3e8");
    px(4, 0, 1, 4, "#ffffff");
    px(6, 1, 1, 3, "#f2c14e");
    px(0, 4, 24, 2, "#d5dbe0");
    px(8, 4, 10, 1, "#8f9aa4");
    px(0, 6, 24, 12, "#e9d9b8");
    px(0, 6, 24, 1, "#c9b48a");
    px(11, 7, 1, 10, "#c9b48a");
    px(9, 10, 1, 3, woodDark);
    px(13, 10, 1, 3, woodDark);
    px(0, 16, 24, 2, "#b59f74");
  });
/** Low cabinet with a telephone and a vase. */
const cabinet = ({ wood, woodDark, woodLight }: Wood) =>
  sprite(16, 17, (px) => {
    px(2, 2, 5, 3, "#3b4048");
    px(1, 1, 7, 1, "#3b4048");
    px(11, 1, 3, 4, "#4a90c2");
    px(11, -1, 1, 2, "#4c9a2a");
    px(13, -1, 1, 2, "#e8452c");
    px(0, 5, 16, 11, wood);
    px(0, 5, 16, 1, woodLight);
    px(1, 7, 14, 3, woodLight);
    px(1, 11, 14, 3, woodLight);
    px(7, 8, 2, 1, "#f2c14e");
    px(7, 12, 2, 1, "#f2c14e");
    px(1, 16, 2, 1, woodDark);
    px(13, 16, 2, 1, woodDark);
  });
/** A tank of bright fish on the cabinet, for families with money to spare. */
const fishTank = ({ wood, woodDark, woodLight }: Wood) =>
  sprite(20, 21, (px) => {
    px(0, 0, 20, 11, "#5fb8d8");
    px(0, 0, 20, 1, "#3b4048");
    px(1, 1, 18, 1, "#c8ecf7");
    px(0, 9, 20, 2, "#d9c08a");
    for (const [x, h] of [[3, 5], [5, 3], [16, 4]]) px(x, 9 - h, 1, h, "#3f8a24");
    for (const [x, y, c] of [[8, 3, "#f08a24"], [12, 5, "#e8452c"], [6, 6, "#f2c14e"]] as const) {
      px(x, y, 3, 2, c);
      px(x + 3, y, 1, 1, c);
    }
    px(0, 11, 20, 10, wood);
    px(0, 11, 20, 1, woodLight);
    px(9, 13, 1, 6, woodDark);
    px(0, 20, 20, 1, woodDark);
  });
const basket = () =>
  sprite(11, 11, (px) => {
    px(1, 1, 4, 3, "#ffffff");
    px(5, 0, 4, 4, "#7fb8e0");
    px(0, 3, 11, 2, "#e3c48a");
    px(1, 5, 9, 6, "#cda868");
    for (let x = 2; x < 10; x += 2) px(x, 5, 1, 6, "#b48c4c");
  });
const rug = (w: number, color: string, h = 11) =>
  sprite(w, h, (px) => {
    px(0, 0, w, h, color);
    px(2, 2, w - 4, h - 4, tone(color, -0.35));
    px(3, 3, w - 6, h - 6, color);
    for (let i = 6; i < w - 6; i += 6) px(i, h - 6, 3, 1, tone(color, -0.55));
    for (let y = 0; y < h; y += 2) {
      px(-1, y, 1, 1, tone(color, -0.35));
      px(w, y, 1, 1, tone(color, -0.35));
    }
  });
const floorLamp = () =>
  sprite(9, 27, (px) => {
    px(1, 0, 7, 6, "#f6d58a");
    px(0, 4, 9, 2, "#e0b45c");
    px(4, 6, 1, 19, "#5b4a3a");
    px(2, 25, 5, 2, "#5b4a3a");
  });
const toys = () =>
  sprite(22, 9, (px) => {
    px(0, 5, 4, 4, "#4a90c2");
    px(4, 5, 4, 4, "#f2c14e");
    px(2, 1, 4, 4, "#e8452c");
    px(13, 3, 6, 6, "#f08a24");
    px(14, 2, 4, 1, "#f08a24");
    px(14, 4, 2, 2, "#ffd9a8");
  });
const teddy = () =>
  sprite(9, 11, (px) => {
    px(0, 0, 2, 2, "#a8703c");
    px(7, 0, 2, 2, "#a8703c");
    px(1, 1, 7, 5, "#c08a52");
    px(2, 6, 5, 4, "#a8703c");
    px(3, 6, 3, 3, "#d9b080");
    px(2, 3, 1, 1, "#1f1a17");
    px(6, 3, 1, 1, "#1f1a17");
    px(4, 4, 1, 1, "#1f1a17");
    px(1, 9, 2, 2, "#c08a52");
    px(6, 9, 2, 2, "#c08a52");
  });
const armchair = ({ woodDark }: Wood) =>
  sprite(20, 17, (px) => {
    px(2, 0, 16, 10, "#3f6b5a");
    px(2, 0, 16, 1, "#6d9c89");
    px(4, 8, 12, 5, "#5a8a76");
    px(0, 5, 4, 10, "#345a4b");
    px(16, 5, 4, 10, "#345a4b");
    px(4, 13, 12, 2, "#2b4a3e");
    px(1, 15, 2, 2, woodDark);
    px(17, 15, 2, 2, woodDark);
  });
/** The washing line; the washing is taken in when it rains or snows. */
const laundry = (dry: boolean) =>
  sprite(34, 20, (px) => {
    px(0, 0, 1, 20, "#8a949c");
    px(33, 0, 1, 20, "#8a949c");
    px(0, 1, 34, 1, "#8a949c");
    if (!dry) return;
    px(4, 2, 7, 8, "#ffffff");
    px(4, 9, 7, 1, "#d3dbe2");
    px(14, 2, 6, 6, "#e8452c");
    px(13, 2, 1, 3, "#c43a24");
    px(20, 2, 1, 3, "#c43a24");
    px(24, 2, 5, 9, "#4a90c2");
    px(26, 7, 1, 4, "#357099");
  });
const LEAF: Record<string, [string, string, string]> = {
  春: ["#f3a9bd", "#ffd3de", "#d98aa2"],
  夏: ["#4f9a45", "#78c460", "#387a34"],
  秋: ["#dd7a2c", "#f4a94a", "#b4541f"],
  冬: ["#8a7a68", "#a39482", "#6e6052"],
};
export const tree = (big: boolean, season: string, snow = false) => {
  const w = big ? 26 : 18;
  const h = big ? 34 : 24;
  const [base, light, dark] = LEAF[season] ?? LEAF["夏"];
  return sprite(w, h, (px) => {
    const c = w / 2;
    const crown = h - 11;
    px(c - 2, h - 13, 4, 13, "#7a5230");
    px(c - 2, h - 13, 1, 13, "#99703f");
    px(c - 3, h - 1, 6, 1, "#5e3d22");
    if (season === "冬") {
      for (let i = 0; i < crown - 2; i += 3) {
        const reach = Math.round(2 + (i / crown) * (w / 2 - 3));
        px(c - reach, i + 3, reach * 2, 1, base);
        px(c - reach, i + 1, 1, 2, dark);
        px(c + reach - 1, i + 1, 1, 2, dark);
        if (snow) px(c - reach, i + 2, reach * 2, 1, "#ffffff");
      }
      px(c - 1, 0, 2, crown + 2, dark);
      return;
    }
    // A round crown built from rows, with light on the upper left and shade on the lower right.
    for (let y = 0; y < crown; y++) {
      const t = (y - crown / 2 + 0.5) / (crown / 2);
      const half = Math.max(2, Math.round(Math.sqrt(1 - t * t) * (w / 2)));
      px(c - half, y, half * 2, 1, base);
      if (y > crown * 0.55) px(c + half * 0.2, y, half * 0.8, 1, dark);
    }
    for (const [x, y] of [[0.28, 0.2], [0.5, 0.12], [0.2, 0.42], [0.45, 0.36], [0.62, 0.3]]) px(w * x, crown * y, 3, 2, light);
    for (const [x, y] of [[0.3, 0.68], [0.55, 0.6], [0.7, 0.5]]) px(w * x, crown * y, 2, 1, base);
    if (snow) px(c - w * 0.3, 0, w * 0.6, 2, "#ffffff");
  });
};
const flowerBed = (season: string) =>
  sprite(26, 9, (px) => {
    px(0, 5, 26, 4, "#7a5230");
    px(0, 5, 26, 1, "#99703f");
    const colors = season === "冬" ? ["#7a8f5a"] : season === "秋" ? ["#f08a24", "#c43a24", "#f2c14e"] : ["#e8452c", "#ffffff", "#f2c14e", "#f3a9bd"];
    for (let i = 0; i < 6; i++) {
      px(2 + i * 4, 2, 1, 3, "#4c9a2a");
      px(1 + i * 4, i % 2, 3, 2, colors[i % colors.length]);
    }
  });

/* ------------------------------ placement ------------------------------ */

export interface Furniture {
  /** Set for furniture the scene animates. */
  id?: "tv" | "stove" | "windy";
  img: HTMLCanvasElement;
  x: number; // centre
  base: number; // floor contact; also the depth
  flat?: boolean; // rugs: always under people
}

export function furnitureIn(room: Exclude<RoomId, "outside">, r: Rect, season: string, weather: World["weather"], kind: HomeKind = "一戸建て", comfort: Comfort = "ふつう"): Furniture[] {
  const style = HOME_STYLE[kind];
  const w = style.wood;
  const snow = weather === "雪";
  const floor = r.y + wallHeight(r);
  const at = (img: HTMLCanvasElement, frac: number, depth: number, more: Partial<Furniture> = {}): Furniture => ({
    img,
    x: Math.round(Math.min(r.x + r.w - img.width / 2 - 1, Math.max(r.x + img.width / 2 + 1, r.x + r.w * frac))),
    base: floor + depth,
    ...more,
  });
  const sleepOn = (cover: string) => (style.floorLiving ? futon(cover) : bed(cover, w));
  // Rugs are the first thing a family goes without.
  const pieces = (list: Furniture[]) => (comfort === "節約" ? list.filter((f) => !f.flat) : list);
  switch (room) {
    case "bedroom":
      return pieces([
        at(rug(Math.round(r.w * 0.3), style.rug.bedroom), 0.6, 33, { flat: true }),
        at(nightstand(w), 0.35, 5),
        at(wardrobe(w), 0.9, 5),
        at(basket(), 0.6, 5),
        ...BEDS.map((f) => at(sleepOn(style.bedCover), f, 22)),
      ]);
    case "kids":
      return pieces([
        at(rug(Math.round(r.w * 0.28), "#f08a24"), 0.66, 34, { flat: true }),
        at(desk(false, w), 0.38, 5),
        at(shelf(w), 0.9, 5),
        ...BEDS.map((f) => at(sleepOn("#4a90c2"), f, 22)),
        at(teddy(), 0.93, 20),
        at(toys(), 0.74, 33),
      ]);
    case "study":
      return pieces([
        at(rug(Math.round(r.w * 0.36), "#5a7a9a"), 0.5, 33, { flat: true }),
        at(desk(true, w), 0.2, 6),
        at(shelf(w), 0.91, 5),
        at(plant(), 0.4, 4),
        at(armchair(w), 0.5, 22),
      ]);
    case "living":
      return pieces([
        // Sofa, table and rug make one place to sit.
        at(rug(62, style.rug.living, 21), SOFA, 33, { flat: true }),
        comfort === "ゆとり" ? at(fishTank(w), 0.545, 5) : at(cabinet(w), 0.56, 5),
        ...(r.w > 220 ? [at(shelf(w), 0.34, 5)] : []),
        at(style.floorLiving ? paperLamp() : floorLamp(), 0.03, 8),
        at(style.floorLiving ? floorChairs(style.sofa) : sofa(w, style.sofa), SOFA, 13),
        at(tvFrame("off", w), 0.72, 6, { id: "tv" }),
        at(plant(), 0.97, 6),
        at(lowTable(w), SOFA, 26),
      ]);
    case "kitchen":
      return pieces([
        at(stoveFrame("off"), 0.12, 5, { id: "stove" }),
        at(fridge(), 0.93, 5),
        at(sink(w), 0.62, 4),
        at(chair(w), 0.5 - 13 / r.w, 19),
        at(chair(w), 0.5, 19),
        at(chair(w), 0.5 + 13 / r.w, 19),
        at(diningTable(w, comfort), 0.5, 28),
      ]);
    case "garden":
      return pieces([
        at(tree(false, season, snow), 0.2, 6, { id: "windy" }),
        at(laundry(!["雨", "雪", "台風"].includes(weather)), 0.52, 8, { id: "windy" }),
        at(tree(true, season, snow), 0.87, 10, { id: "windy" }),
        at(flowerBed(season), 0.3, 32),
      ]);
  }
}

const BEDS = [0.14, 0.46];
const SOFA = 0.2;

export type PoseKind = "stand" | "sit" | "sleep";
export interface Seat {
  x: number;
  y: number;
  /** Draw depth, when it differs from y (lying on a bed, sitting on a sofa). */
  z: number;
  pose: PoseKind;
}

/** Where the n-th person doing `action` in `room` should be, or null to stand anywhere. */
export function seatFor(room: string, action: ActionId, n: number, kind: "human" | "robot" | "pet", r: Rect): Seat | null {
  const floor = r.y + wallHeight(r);
  const seat = (frac: number, depth: number, pose: PoseKind, z = 0, dx = 0): Seat => ({ x: Math.round(r.x + r.w * frac + dx), y: floor + depth, z: floor + depth + z, pose });
  if (kind === "robot") {
    if (action === "sleep") return seat(0.58, 9, "sleep");
    if (action === "cook") return seat(0.12, 12, "stand", 0, n * 12);
    return null;
  }
  if (action === "sleep" || action === "rest") {
    if (kind === "pet") return seat(0.6, 32, "sleep", 0, n * 20 - 10);
    if (room !== "bedroom" && room !== "kids") return seat(0.6, 30, "sleep", 0, n * 26);
    const f = BEDS[n];
    // Beds first; anyone else gets a futon on the floor in front.
    if (f !== undefined) {
      const x = Math.round(Math.max(r.x + 17, r.x + r.w * f));
      return { x, y: floor + 20, z: floor + 22.5, pose: "sleep" };
    }
    return seat(0.24, 36, "sleep", 0, (n - BEDS.length) * 30);
  }
  if (kind === "pet") return action === "eat" ? seat(0.86, 34, "stand", 0, -n * 18) : null;
  if (action === "cook") return seat(0.12, 12, "stand", 0, 2 + n * 12);
  if (action === "eat") {
    if (n < 3) return seat(0.5, 20, "sit", 0, [-13, 13, 0][n]);
    return seat(0.5, 37, "sit", 0, [-24, 24, -8, 8][(n - 3) % 4]);
  }
  if (action === "tv") {
    const x = Math.max(r.x + 24, r.x + r.w * SOFA);
    if (n < 3) return { x: Math.round(x + [-12, 12, 0][n]), y: floor + 13, z: floor + 14, pose: "sit" };
    return seat(0.5, 24, "sit", 0, (n - 3) * 16);
  }
  if (action === "hobby") {
    if (room === "bedroom") return seat(0.7, 31, "sit", 0, n * 16);
    if (room === "study") return n === 0 ? seat(0.5, 22, "sit", 1) : seat(0.2, 14, "stand", 0, (n - 1) * 14);
    if (room === "kids") return n === 0 ? seat(0.38, 13, "stand") : seat(0.6, 31, "sit", 0, (n - 1) * 15);
  }
  if (action === "garden") return seat(0.3, 22, "stand", 0, n * 16 - 6);
  return null;
}
