/** Furniture: which pieces stand in each room, how those in use look, and the seats people take. Where they stand is in plan.ts. */
import type { ActionId, Comfort, HomeKind, RoomId, World } from "../../sim/types";
import { floorOf, type Rect } from "../layout";
import { tone, widthOf } from "./art";
import { built } from "./builder";
import { HOME_STYLE } from "./homeStyle";
import { across, bedroom, beds, futons, garden, isWide, kids, kitchen, living, study, type Spot } from "./plan";
import { clothOf, piece, repaint, treeOf, type Colors } from "./set";

type G = CanvasRenderingContext2D;

/* ------------------------------ things in use ------------------------------ */

const PROGRAMMES = 4;
/** What is on television: the news, the countryside, a football match, a cooking show. Each has two pictures. */
const SHOWS: ((g: G, w: number, h: number, step: number) => void)[] = [
  (g, w, h, step) => {
    dab(g, 0, 0, w, h, ["#2f6fb0", "#8fc4e8"]);
    dab(g, w * 0.62, h * 0.12, w * 0.3, h * 0.4, ["#f6f1e2", "#f6f1e2"]);
    spot(g, w * 0.77, h * 0.32, h * 0.12, "#f2a53c");
    dab(g, w * 0.18, h * 0.5, w * 0.24, h * 0.5, ["#31405e", "#31405e"]);
    spot(g, w * 0.3, h * (0.34 + step * 0.015), h * 0.15, "#f3cda9");
    spot(g, w * 0.3, h * (0.26 + step * 0.015), h * 0.13, "#3b2a20");
    dab(g, 0, h * 0.8, w, h * 0.2, ["#e8642c", "#c94c1c"]);
    dab(g, w * 0.08, h * 0.87, w * (0.5 + step * 0.16), h * 0.05, ["#ffffff", "#ffffff"]);
  },
  (g, w, h, step) => {
    dab(g, 0, 0, w, h, ["#7fc6ee", "#e2f4fb"]);
    spot(g, w * 0.8, h * 0.24, h * 0.13, "#ffd257");
    spot(g, w * 0.3, h * 1.15, h * 0.62, "#74b85a");
    spot(g, w * 0.78, h * 1.25, h * 0.66, "#5da34a");
    for (const side of [-1, 1]) dab(g, w * (0.34 + step * 0.16), h * 0.32, side * w * 0.05, h * 0.035 * (step ? 1 : 2), ["#3b4048", "#3b4048"]);
  },
  (g, w, h, step) => {
    dab(g, 0, 0, w, h, ["#5fae4c", "#7cc763"]);
    for (let i = 0; i < 6; i += 2) dab(g, (w * i) / 6, 0, w / 6, h, ["rgba(255,255,255,0.14)", "rgba(255,255,255,0.14)"]);
    dab(g, w * 0.5, 0, w * 0.012, h, ["#ffffff", "#ffffff"]);
    for (const [x, c] of [[0.26 + step * 0.05, "#e8452c"], [0.68 - step * 0.05, "#2f6fb0"]] as const) {
      dab(g, w * x, h * 0.42, w * 0.07, h * 0.26, [c, c]);
      spot(g, w * (x + 0.035), h * 0.35, h * 0.08, "#f3cda9");
    }
    spot(g, w * (0.42 + step * 0.14), h * (0.72 - step * 0.2), h * 0.05, "#ffffff");
  },
  (g, w, h, step) => {
    dab(g, 0, 0, w, h, ["#ffe9c4", "#f7c98a"]);
    dab(g, 0, h * 0.78, w, h * 0.22, ["#a8683a", "#8a5028"]);
    dab(g, w * 0.34, h * 0.5, w * 0.32, h * 0.3, ["#d2452c", "#a8321f"]);
    dab(g, w * 0.3, h * 0.46, w * 0.4, h * 0.07, ["#f08a5a", "#f08a5a"]);
    for (const x of [0.42, 0.52, 0.6]) spot(g, w * (x + (step ? 0.015 : -0.015)), h * (0.3 - step * 0.05), h * 0.055, "rgba(255,255,255,0.9)");
  },
];
function dab(g: G, x: number, y: number, w: number, h: number, [top, bottom]: [string, string]): void {
  const run = g.createLinearGradient(0, y, 0, y + h);
  run.addColorStop(0, top);
  run.addColorStop(1, bottom);
  g.fillStyle = run;
  g.fillRect(x, y, w, h);
}
function spot(g: G, x: number, y: number, r: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

const TV_TALL = 29;
/** The television, switched off or with the n-th picture of the day's programme (two of each). */
export function tvFrame(wood: string, n?: number): HTMLCanvasElement {
  const img = piece("tv", TV_TALL, { wood });
  if (n === undefined) return img;
  return repaint(`tv${n}`, img, (g, w, h) => {
    const screen = [w * 0.096, h * 0.048, w * 0.81, h * 0.5] as const;
    g.save();
    g.beginPath();
    g.rect(...screen);
    g.clip();
    g.translate(screen[0], screen[1]);
    SHOWS[Math.floor(n / 2) % PROGRAMMES](g, screen[2], screen[3], n % 2);
    g.fillStyle = "rgba(255,255,255,0.13)";
    g.beginPath();
    for (const [x, y] of [[0.5, 0], [0.68, 0], [0.42, 1], [0.24, 1]]) g.lineTo(screen[2] * x, screen[3] * y);
    g.fill();
    g.restore();
  });
}
export const TV_PICTURES = PROGRAMMES * 2;

const STOVE_TALL = 27;
/** The stove: under a pot that boils, the gas burns and the oven glows. */
export function stoveFrame(n?: number): HTMLCanvasElement {
  const img = piece("stove", STOVE_TALL);
  if (n === undefined) return img;
  return repaint(`stove${n}`, img, (g, w, h) => {
    for (const [i, x] of [0.16, 0.23, 0.3, 0.37].entries()) {
      const tall = h * ((i + n) % 2 ? 0.055 : 0.04);
      for (const [k, color] of [[1, "#ff8a2a"], [0.55, "#ffe08a"]] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(w * (x - 0.03 * k), h * 0.27);
        g.quadraticCurveTo(w * (x - 0.03 * k), h * 0.27 - tall * 0.6 * k, w * x, h * 0.27 - tall * k);
        g.quadraticCurveTo(w * (x + 0.03 * k), h * 0.27 - tall * 0.6 * k, w * (x + 0.03 * k), h * 0.27);
        g.fill();
      }
    }
    const heat = g.createRadialGradient(w * 0.5, h * 0.82, 0, w * 0.5, h * 0.76, w * 0.42);
    heat.addColorStop(0, n ? "rgba(255,160,60,0.85)" : "rgba(255,140,50,0.75)");
    heat.addColorStop(1, "rgba(190,60,20,0.25)");
    g.fillStyle = heat;
    g.fillRect(w * 0.13, h * 0.555, w * 0.74, h * 0.29);
  });
}

/** The fan, still or with its blades turned. */
export function fanFrame(n?: number): HTMLCanvasElement {
  const img = piece("fan", 28);
  if (n === undefined) return img;
  return repaint(`fan${n}`, img, (g, w, h) => {
    const [cx, cy, r] = [w * 0.49, h * 0.3, h * 0.215];
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    g.translate(cx, cy);
    for (const turn of [0.5, 0.25]) {
      g.save();
      g.globalAlpha = turn === 0.5 ? 1 : 0.5; // one blade runs into the next
      g.rotate((n + turn) * 0.55);
      g.drawImage(img, -cx, -cy);
      g.restore();
    }
    g.restore();
  });
}

/** How the snowman grows: a ball, two balls, and then its face, bucket and scarf. */
export const snowmanFrame = (step: 0 | 1 | 2): HTMLCanvasElement => piece(["snowball", "snowman-plain", "snowman"][step]);

const TABLE_TALL = 26;
type Meal = "breakfast" | "lunch" | "dinner" | "hot-pot";
/** What is on the dining table: a meal for three, or between meals whatever the family can afford. */
export function tableFrame(wood: string, cloth: string, comfort: Comfort, meal?: Meal): HTMLCanvasElement {
  const img = piece("dining-table", TABLE_TALL, { wood, cloth });
  return repaint(`table${meal ?? comfort}`, img, (g, w, h) => {
    const k = h / TABLE_TALL;
    const set = (name: string, tall: number, x: number, foot: number) => {
      const dish = piece(name, tall);
      g.fillStyle = "rgba(60,35,20,0.25)";
      g.beginPath();
      g.ellipse(w * x + 0.4 * k, foot * k - 0.5 * k, widthOf(dish) * k * 0.46, 1.1 * k, 0, 0, Math.PI * 2);
      g.fill();
      g.drawImage(dish, w * x - (widthOf(dish) * k) / 2, (foot - tall) * k, widthOf(dish) * k, tall * k);
    };
    if (meal === "hot-pot") {
      set("hot-pot", 11.5, 0.5, 11.6);
      for (const x of [0.16, 0.84]) set("rice-balls", 6, x, 11);
    } else if (meal) {
      const dishes = { breakfast: ["breakfast", 7.4], lunch: ["curry", 7], dinner: ["salmon", 7.6] }[meal] as [string, number];
      for (const x of [0.18, 0.5, 0.82]) set(dishes[0], dishes[1], x, 11.4);
    } else if (comfort !== "節約") set(comfort === "ゆとり" ? "flowers" : "fruit", comfort === "ゆとり" ? 14 : 9.5, 0.5, 9.6);
  });
}
export const MEALS: Meal[] = ["breakfast", "lunch", "dinner", "hot-pot"];
/** What is for dinner, by the hour and the season. */
export const mealAt = (hour: number, season: string): Meal => (hour < 10 ? "breakfast" : hour < 16 ? "lunch" : season === "冬" ? "hot-pot" : "dinner");

/** The near side of the paddling pool, over the legs of those who sit in the water. */
const poolFront = () =>
  repaint("front", piece("pool"), (g, w, h) => {
    g.globalCompositeOperation = "destination-out";
    g.fillRect(0, 0, w, h * 0.33);
    g.beginPath();
    g.ellipse(w * 0.5, h * 0.33, w * 0.4, h * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = "source-over";
  });

/** A rug with a border and a fringe, lying flat. */
const rugs = new Map<string, HTMLCanvasElement>();
function rug(w: number, h: number, color: string): HTMLCanvasElement {
  const key = `${w}|${h}|${color}`;
  const img = rugs.get(key) ?? built(w, h, (px) => {
    px.oval(w / 2, h / 2, w / 2, h / 2, color);
    px.oval(w / 2, h / 2, w / 2 - 2.2, h / 2 - 1.5, tone(color, -0.45));
    px.oval(w / 2, h / 2, w / 2 - 3.4, h / 2 - 2.3, tone(color, -0.14));
    px.oval(w / 2, h / 2, w / 2 - 9, h / 2 - 5.4, tone(color, -0.42));
    px.oval(w / 2, h / 2, w / 2 - 10, h / 2 - 6, tone(color, -0.1));
  });
  rugs.set(key, img);
  return img;
}

/* ------------------------------ placement ------------------------------ */

export interface Furniture {
  /** Set for furniture the scene animates. */
  id?: "tv" | "stove" | "windy" | "fan" | "snowman" | "table" | "bed";
  img: HTMLCanvasElement;
  x: number; // centre
  base: number; // floor contact; also the depth
  /** Its near side, the same size, drawn over people who sit or lie in it. */
  front?: HTMLCanvasElement;
  flat?: boolean; // rugs: always under people
  /** How far back from its foot it is in people's way, when that is more than usual. */
  deep?: number;
}

const BED = { bed: 30, futon: 17 };
/** A bed or a futon: the whole of it, and its quilt alone. */
export function bedding(kind: "bed" | "futon", cover: string, wood: string): { whole: HTMLCanvasElement; quilt: HTMLCanvasElement } {
  const colors: Colors = { wood, cloth: cover };
  return { whole: piece(kind, BED[kind], colors), quilt: clothOf(kind, BED[kind], colors) };
}
/** From the middle of a bed's foot to the middle of its pillow. */
export const PILLOW = { bed: { x: -14.6, up: 13.6 }, futon: { x: -17.4, up: 5.4 } };

export function furnitureIn(room: Exclude<RoomId, "outside">, r: Rect, season: string, weather: World["weather"], kind: HomeKind = "一戸建て", comfort: Comfort = "ふつう", dog = false): Furniture[] {
  const style = HOME_STYLE[kind];
  const wood = style.wood.wood;
  const snow = weather === "雪";
  const floor = floorOf(room, r);
  const at = (img: HTMLCanvasElement, [x, depth]: Spot, more: Partial<Furniture> = {}): Furniture => ({ img, x: across(r, x), base: floor + depth, ...more });
  const wide = isWide(r.w);
  const sleeping = (cover: string) => beds(r.w).map((spot) => {
    const { whole, quilt } = bedding(style.floorLiving ? "futon" : "bed", cover, wood);
    return at(whole, spot, { id: "bed", front: quilt });
  });
  // Rugs are the first thing a family goes without.
  const pieces = (list: Furniture[]) => (comfort === "節約" ? list.filter((f) => !f.flat) : list);
  switch (room) {
    case "bedroom":
      return pieces([
        ...(wide ? [at(rug(60, 15, style.rug.bedroom), [r.w * 0.5, 34], { flat: true })] : []),
        at(piece(style.floorLiving ? "paper-lamp" : "nightstand", style.floorLiving ? 24 : 23, { wood }), bedroom.nightstand),
        ...(wide ? [at(piece(style.floorLiving ? "tansu" : "wardrobe", style.floorLiving ? 33 : 38, { wood, cloth: style.bedCover }), bedroom.wardrobe)] : []),
        ...(r.w > 160 ? [at(piece("dresser", 31, { wood, cloth: style.bedCover }), [116, 5])] : []),
        ...sleeping(style.bedCover),
      ]);
    case "kids":
      return pieces([
        ...(wide ? [at(rug(56, 15, "#f08a24"), [r.w - 36, 33], { flat: true }), at(piece("desk", 30, { wood, cloth: "#e8702c" }), kids.desk), at(piece("bookshelf", 37, { wood }), kids.shelf)] : []),
        ...sleeping("#4a90c2"),
        ...(wide ? [at(piece("toy-box", 17, { wood }), kids.toys[1]), at(piece("blocks", 14), kids.toys[2])] : []),
        at(piece("teddy", 16), kids.toys[0]),
      ]);
    case "study":
      return pieces([
        at(rug(54, 15, "#5a7a9a"), [study.chair[0], 32], { flat: true }),
        at(piece("pc-desk", 30, { wood }), study.desk),
        at(piece("bookshelf", 37, { wood }), study.shelf),
        at(piece("armchair", 25, { cloth: "#a8683c" }), study.chair),
        at(piece(style.floorLiving ? "bonsai" : "plant", 24, { wood }), study.plant),
      ]);
    case "living":
      return pieces([
        // Sofa, table and rug make one place to sit.
        at(rug(70, 17, style.rug.living), [living.sofa[0], 33], { flat: true }),
        at(comfort === "ゆとり" ? piece("aquarium", 32, { wood }) : piece(style.floorLiving ? "tansu" : "bookshelf", style.floorLiving ? 33 : 37, { wood }), living.shelf), // `hasBooks` in pastime.ts tells which homes have the books
        ...(style.floorLiving
          ? [-17, 0, 17].map((dx) => at(piece("floor-chair", 18, { wood, cloth: style.sofa[0] }), [living.sofa[0] + dx, living.sofa[1] - 2]))
          : [at(piece("sofa", 30, { wood, cloth: style.sofa[0] }), living.sofa)]),
        at(tvFrame(wood), living.tv, { id: "tv" }),
        at(piece(style.floorLiving ? "bonsai" : "plant", 26, { wood }), living.plant),
        at(piece(style.floorLiving ? "tea-table" : "low-table", 17, { wood }), living.table),
        ...(season === "冬" ? [at(piece("kotatsu", 27, { wood, cloth: style.quilt }), living.warm)] : []),
        ...(season === "夏" ? [at(fanFrame(), living.fan, { id: "fan" })] : []),
      ]);
    case "kitchen":
      return pieces([
        at(stoveFrame(), kitchen.stove, { id: "stove" }),
        at(piece("sink", 27, { wood }), kitchen.sink),
        at(comfort === "ゆとり" ? piece("cupboard", 38, { wood }) : piece("fridge", 38), kitchen.fridge),
        ...kitchen.chairs.map((dx) => at(piece("chair", 22, { wood, cloth: style.sofa[0] }), [kitchen.table[0] + dx, kitchen.chairDepth])),
        at(tableFrame(wood, style.sofa[0], comfort), kitchen.table, { id: "table", deep: kitchen.table[1] - kitchen.chairDepth + 4 }),
      ]);
    case "garden": {
      const dry = !["雨", "雪", "台風"].includes(weather);
      return [
        at(treeOf(true, season, snow), garden.tree, { id: "windy" }),
        at(piece(dry ? "laundry" : "washing-line", 38, {}, snow ? 0.8 : 0), garden.laundry, { id: "windy" }),
        ...(dog ? [at(piece("doghouse", 25, {}, snow ? 1.6 : 0), garden.kennel)] : []),
        ...(season === "冬" ? [] : [at(piece("vegetables", 26), garden.vegetables)]),
        at(piece("planter", 18, {}, snow ? 1.4 : 0), garden.planter),
        ...(season === "夏" && ["晴れ", "くもり", "猛暑"].includes(weather) ? [at(piece("pool"), garden.season, { front: poolFront() })] : []),
        ...(snow ? [at(snowmanFrame(2), garden.season, { id: "snowman" })] : []),
        ...(season === "秋" && weather !== "台風" ? [at(piece("leaves", 29), garden.season)] : []),
      ];
    }
  }
}

/* ------------------------------ seats ------------------------------ */

export type PoseKind = "stand" | "sit" | "sleep";
export interface Seat {
  x: number;
  y: number;
  /** Draw depth, when it differs from y (lying in a bed, sitting on a sofa). */
  z: number;
  pose: PoseKind;
  /** Nothing in the room to sit on here, so the person brings a stool. */
  stool?: boolean;
  /** Lying in a bed that stands there, or on a futon laid out for the night. */
  bed?: "bed" | "futon";
}

/** Where the n-th person doing `action` in `room` should be, or null to stand anywhere. In winter they gather at the heated table, in autumn they sweep the leaves. */
export function seatFor(room: string, action: ActionId, n: number, kind: "human" | "robot" | "pet", r: Rect, season = "", home: HomeKind = "一戸建て"): Seat | null {
  const floor = floorOf(room, r);
  const seat = ([x, depth]: Spot, pose: PoseKind, z = 0): Seat => ({ x: across(r, x), y: floor + depth, z: floor + depth + z, pose });
  const onStool = (spot: Spot): Seat => ({ ...seat(spot, "sit"), stool: true });
  if (kind === "robot") {
    if (action === "sleep") return seat([-14, 12], "sleep");
    if (action === "cook") return seat([kitchen.stove[0] + 3 + n * 20, 11], "stand");
    return null;
  }
  if (action === "sleep" || action === "rest") {
    if (kind === "pet") return seat([-12 - n * 22, 31], "sleep");
    const own = room === "bedroom" || room === "kids" ? beds(r.w) : [];
    const laid = futons(r.w);
    const made = own[n] && !HOME_STYLE[home].floorLiving;
    // Beds first; anyone else gets a futon on the floor in front.
    const [x, depth] = own[n] ?? laid[(n - own.length) % laid.length];
    const more = own[n] ? 0 : Math.floor((n - own.length) / laid.length) * 9;
    const pillow = PILLOW[made ? "bed" : "futon"];
    const foot = floor + depth;
    return { x: across(r, x) + pillow.x + more, y: foot - pillow.up, z: foot - 1, pose: "sleep", bed: own[n] ? "bed" : "futon" };
  }
  if (kind === "pet") return action === "eat" ? seat([-12 - n * 18, 31], "stand") : null;
  if (action === "cook") return seat([kitchen.stove[0] + 2 + n * 23, 11], "stand");
  // At the end of the table away from the stove, so that nobody hides the cook.
  if (action === "help") return seat([[kitchen.table[0] + 32, 29], [kitchen.table[0] + 51, 25], [kitchen.table[0] + 46, 36]][n % 3] as Spot, "stand");
  if (action === "eat") {
    const [x] = kitchen.table;
    if (n < 3) return seat([x + [-13, 13, 0][n], kitchen.chairDepth + 2], "sit");
    return onStool([[x - 33, 32], [x + 33, 32], [x + 50, 25], [x - 33, 22]][(n - 3) % 4] as Spot);
  }
  const [sofa, seatDepth] = living.sofa;
  // On the cushions of the sofa the feet stay clear of the floor; on a floor chair they rest on it.
  const up = HOME_STYLE[home].floorLiving ? 0 : 6;
  const onSofa = (i: number): Seat => seat([sofa + [-17, 17, 0][i], seatDepth - up], "sit", up + 1);
  if (season === "冬" && room === "living" && (action === "tv" || action === "idle")) {
    // Two with their legs under the quilt, three on the sofa beside them. The table is drawn over their legs.
    if (n < 2) return seat([living.warm[0] + [-13, 13][n], living.warm[1] - 19], "sit");
    if (n < 5) return onSofa(n - 2);
    return action === "idle" ? null : onStool([sofa + 36 + (n - 5) * 4, 22 + (n - 5) * 6]);
  }
  if (action === "tv") return n < 3 ? onSofa(n) : onStool([sofa + 46 + (n - 3) * 19, 26]);
  if (action === "hobby") {
    if (room === "bedroom") return onStool([isWide(r.w) ? r.w / 2 + n * 20 : 74, 32]);
    if (room === "study") return n === 0 ? seat([study.chair[0], study.chair[1] - 5], "sit", 6) : seat([study.desk[0] + (n - 1) * 20, 12], "stand");
    if (room === "kids") return n === 0 && isWide(r.w) ? seat([kids.desk[0], 11], "stand") : onStool([r.w - 30 - n * 19, 27]);
  }
  const [x, depth] = garden.season;
  if (action === "splash") return n < 2 ? seat([x + [-10, 10][n], depth - 17], "sit") : seat([[x - 33, x + 31][n % 2], depth - 4 - (n - 2) * 8], "stand");
  if (action === "snowman") return seat([x + ([-23, 23][n] ?? -36), depth - 2 - Math.max(0, n - 1) * 9], "stand");
  // Beside the heap, each a little further from it, so that the leaves fly towards it.
  if (action === "garden" && season === "秋") return seat([x - 25 - n * 14, depth - 2 + n * 3], "stand");
  // The can is in the left hand: right of the vegetables, of the tree, and of the flowers.
  if (action === "garden") return seat([[garden.vegetables[0] + 24, garden.vegetables[1]], [garden.tree[0] + 15, garden.tree[1] + 6], [garden.planter[0] - 20, garden.planter[1] + 14]][n % 3] as Spot, "stand");
  return null;
}
