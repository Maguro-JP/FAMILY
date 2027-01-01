/**
 * The home, cut open like a doll's house: the roof and the walls, the inside of each room (wall, floor, window),
 * the garden, and for flats the ground in front of the building. Furniture is in furniture.ts.
 */
import type { AreaKind, HomeKind, World } from "../../sim/types";
import { FLOORS, floorOf, HOUSE, ROAD, ROOF, VIEW_H, VIEW_W, WALL_H, type dayPhase, type Rect } from "../layout";
import { heightOf, tone, widthOf } from "./art";
import { built, type Pen } from "./builder";
import { HOME_STYLE, type HomeStyle, type IndoorRoom } from "./homeStyle";
import { box, fade, flecked, grass, put, shade, stand, within, type Ctx, type Layers } from "./layers";
import { hedge, lawn } from "./nature";
import { isWide, kitchen, living, windowX } from "./plan";
import { piece, treeOf } from "./set";
import { overcast, skyColors, underSky } from "./sky";

/** The sky outside: what the windows and the garden show. */
export interface Outside {
  phase: ReturnType<typeof dayPhase>;
  weather: World["weather"];
}

const LINE = "#4a3326"; // the dark line around everything

/* ------------------------------ the shell ------------------------------ */

/** Rows of round tiles between a ridge and a gutter. */
function tiles(px: Pen, w: number, h: number, color: string): void {
  const slope = (y: number) => 9 * (1 - y / h);
  px.shape([[9, 0], [w - 9, 0], [w, h - 3], [0, h - 3]], color);
  for (let row = 0; row < 3; row++) {
    const y = 2.6 + row * 4.3;
    px.line([[slope(y + 4) + 0.6, y + 4], [w - slope(y + 4) - 0.6, y + 4]], 0.7, tone(color, 0.32));
    for (let x = slope(y) + (row % 2) * 3.4; x < w - slope(y) - 2; x += 6.8) {
      px.line([[x, y], [x, y + 3.6]], 0.5, tone(color, 0.28));
      px.line([[x + 1.6, y + 0.6], [x + 1.6, y + 3]], 0.9, tone(color, -0.2));
    }
  }
  px.round(7, -0.4, w - 14, 3, 1.4, tone(color, -0.12));
  for (let x = 14; x < w - 10; x += 12) px.line([[x, 0.2], [x, 2.3]], 0.4, tone(color, 0.3));
  px.round(-0.2, h - 3.6, w + 0.4, 3.4, 0.9, "#fbf6ea");
  px(0.6, h - 1.4, w - 1.2, 0.5, "#cfc4ae");
}

function thatch(px: Pen, w: number, h: number, color: string): void {
  px.shape([[12, 1.4], [w - 12, 1.4], [w, h - 3.6], [w - 1, h], [1, h], [0, h - 3.6]], color);
  for (let x = 3; x < w - 3; x += 2.3) {
    const edge = Math.max(0, 12 - Math.min(x, w - x)) * 0.9;
    const wave = ((x * 7) % 5) * 0.5;
    px.line([[x, 2.6 + edge + wave], [x - 0.4, h - 5 + wave]], 0.35, tone(color, x % 3 > 1.2 ? 0.2 : -0.22));
  }
  px.round(0.4, h - 3.2, w - 0.8, 3, 1, tone(color, 0.24));
  for (let x = 2; x < w - 2; x += 1.9) px.line([[x, h - 2.8], [x, h - 0.5]], 0.3, tone(color, 0.45));
  px.round(9, -0.4, w - 18, 3.2, 1.5, "#7a5636");
  for (let x = 20; x < w - 14; x += 24) px.round(x, -1, 2.6, 4.6, 1, "#5e3f26");
}

/** The top of the building: a slab with a railing, or the balcony of the flat above. */
function slab(px: Pen, w: number, h: number, color: string, glass: boolean): void {
  if (glass) {
    px.fade(3, 1.6, w - 6, h - 6, ["#cfe6f0", "#a9cfe0"]);
    for (let x = 3; x < w - 8; x += 24.8) px.shape([[x + 6, 1.6], [x + 11, 1.6], [x + 6, h - 4.4], [x + 1, h - 4.4]], "rgba(255,255,255,0.45)");
  } else for (let x = 8; x < w - 6; x += 4) px(x, 1.4, 0.8, h - 6, "#6d7880");
  for (let x = 2; x < w; x += glass ? 24.8 : 32) px(x, 0.6, 1.4, h - 5, "#59636b");
  px.round(1, 0, w - 2, 1.7, 0.8, glass ? "#59636b" : "#7c878f");
  px.round(0, h - 5.4, w, 5.2, 0.8, color);
  px(0.6, h - 5, w - 1.2, 0.8, tone(color, -0.35));
}

const roofs = new Map<string, HTMLCanvasElement>();
function roofOf(kind: HomeKind, snow: boolean): HTMLCanvasElement {
  const key = `${kind}${snow}`;
  const { roof, roofColor } = HOME_STYLE[kind].shell;
  const img = roofs.get(key) ?? built(ROOF.w - 2, ROOF.h, (px) => {
    const [w, h] = [ROOF.w - 2, ROOF.h];
    if (roof === "tiles") tiles(px, w, h, roofColor);
    else if (roof === "thatch") thatch(px, w, h, roofColor);
    else slab(px, w, h, roofColor, roof === "balcony");
    if (!snow) return;
    if (roof === "flat" || roof === "balcony") px.round(0.6, -0.9, w - 1.2, 1.8, 0.9, "#ffffff");
    else {
      // snow on the slope, sliding a little over the gutter
      const edge = Array.from({ length: 77 }, (_, i): [number, number] => [(w * i) / 76, h - 3.6 + Math.sin(i * 1.7) * 0.8 + Math.sin(i * 0.6) * 0.7]);
      px.shape([[9, -0.8], [w - 9, -0.8], ...edge.reverse()], "#ffffff");
      px.line(edge.slice(1, -1), 0.7, "#c3d3e2");
    }
  });
  roofs.set(key, img);
  return img;
}

/** Everything of the building around its rooms: roof, outer walls, the floors between, and the ground it stands on. */
export function paintShell(g: Ctx, kind: HomeKind, rooms: Rect[], season: string, snow: boolean): void {
  const { face, cut } = HOME_STYLE[kind].shell;
  const strip = { x: 0, y: ROAD.y + ROAD.h, w: VIEW_W, h: VIEW_H - ROAD.y - ROAD.h };
  box(g, strip.x, strip.y, strip.w, strip.h, grass(season, snow)[1]);
  hedge(g, 0, strip.y + 3, VIEW_W, 16, snow ? "#e4edf0" : season === "秋" ? "#a08c4a" : season === "冬" ? "#7f9070" : "#5f9a4c");
  const { x, y, w, h } = HOUSE;
  box(g, x - 0.7, y, w + 1.4, h, LINE);
  box(g, x, y, w, h, cut);
  // the cut edge of walls and floors: light, with a shaded side and the siding showing at the corners
  for (const side of [x, x + w - 1.3]) box(g, side, y, 1.3, h, face);
  const between = FLOORS[1] - 4;
  box(g, x, between, w, 4, cut);
  box(g, x, between + 2.6, w, 1.4, tone(cut, 0.16));
  // the foundation, half in the ground
  const base = y + h - 6;
  box(g, x - 1.4, base, w + 2.8, 6, LINE);
  box(g, x - 0.8, base + 0.7, w + 1.6, 5.3, snow ? "#cfd6dc" : "#a9a69f");
  box(g, x - 0.8, base + 0.7, w + 1.6, 1, snow ? "#ffffff" : "#c9c6be");
  for (let at = x + 26; at < x + w; at += 37) box(g, at, base + 2, 0.5, 4, "rgba(50,45,40,0.35)");
  // a dark line around every room, as around the furniture
  for (const r of rooms) box(g, r.x - 0.6, r.y - 0.6, r.w + 1.2, r.h + 1.2, LINE);
  put(g, roofOf(kind, snow), ROOF.x, ROOF.y);
}

/** The neighbours' flat beside ours: its outer wall, a window with somebody's curtains, and their balcony. */
export function paintNextDoor(layers: Layers, r: Rect, kind: HomeKind): void {
  const g = layers.pic;
  const { face } = HOME_STYLE[kind].shell;
  fade(g, r, [tone(face, 0.06), face, tone(face, -0.12)]);
  for (let y = r.y + 5; y < r.y + r.h; y += 5) box(g, r.x, y, r.w, 0.45, tone(face, 0.14));
  const [cx, top] = [r.x + r.w / 2, r.y + 14];
  box(g, cx - 17, top + 4, 34, 26, "#8fb7cf");
  fade(g, { x: cx - 17, y: top + 4, w: 34, h: 26 }, ["#5f7f96", "#9cc0d4"]);
  g.fillStyle = "rgba(255,255,255,0.3)";
  for (const at of [-12, 4]) {
    g.beginPath();
    for (const [x, y] of [[cx + at + 5, top + 4], [cx + at + 9, top + 4], [cx + at + 1, top + 30], [cx + at - 3, top + 30]]) g.lineTo(x, y);
    g.fill();
  }
  const pane = piece("window", 34, { cloth: "#d8b45a", wood: "#8c9aa4" });
  stand(layers, pane, cx, top + 34);
  const rail = built(r.w - 12, 20, (px) => {
    for (let x = 1; x < r.w - 13; x += 4) px(x, 1.4, 0.9, 17, "#7a858d");
    px.round(-0.4, 0, r.w - 11.2, 1.8, 0.8, "#5f6a72");
    px.round(-1, 17, r.w - 10, 3, 0.8, "#aab3b9");
  });
  const pots = piece("planter", 13, { wood: "#a9743f" });
  put(g, pots, r.x + 12, r.y + r.h - 7 - heightOf(pots));
  put(g, rail, r.x + 5, r.y + r.h - 24);
}
/** Where the neighbours' light is, for the evening. */
export const nextDoorLight = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + 32, radius: 30 });

/* ------------------------------ inside ------------------------------ */

function paintFloor(g: Ctx, f: Rect, how: HomeStyle["floorKind"] | "tiles", base: string, second = base): void {
  box(g, f.x, f.y, f.w, f.h, base);
  const [right, bottom] = [f.x + f.w, f.y + f.h];
  within(g, f, () => {
    if (how === "tiles") {
      for (let y = f.y, row = 0; y < bottom; y += 6, row++)
        for (let x = f.x, i = row; x < right; x += 9, i++) {
          box(g, x, y, 9, 6, i % 2 ? second : base);
          box(g, x, y, 9, 0.35, "rgba(255,255,255,0.35)");
          box(g, x, y, 0.35, 6, "rgba(70,60,50,0.16)");
        }
    } else if (how === "boards") {
      // long planks, each a little lighter or darker than its neighbours, with a streak of grain
      for (let y = f.y, row = 0; y < bottom; y += 6, row++)
        for (let x = f.x - ((row * 29) % 58), i = row * 3; x < right; x += 58, i++) {
          const c = tone(base, [0, -0.07, 0.05, -0.03][i % 4]);
          box(g, x, y, 58, 6, c);
          box(g, x, y + 0.5, 58, 0.4, tone(c, -0.14));
          g.strokeStyle = tone(c, 0.12);
          g.lineWidth = 0.3;
          for (const [from, long, at] of [[8 + ((i * 11) % 20), 16, 2.2], [30 - ((i * 7) % 18), 11, 4.1]]) {
            g.beginPath();
            g.moveTo(x + from, y + at);
            g.quadraticCurveTo(x + from + long / 2, y + at + 0.7, x + from + long, y + at);
            g.stroke();
          }
          box(g, x, y, 0.5, 6, tone(base, 0.28));
          box(g, x, y, 58, 0.5, tone(base, 0.28));
        }
    } else if (how === "parquet") {
      // short narrow blocks, each row shifted by half
      for (let y = f.y, row = 0; y < bottom; y += 4.5, row++)
        for (let x = f.x - (row % 2) * 7, i = row; x < right; x += 14, i++) {
          const c = tone(base, [0, 0.06, -0.12][i % 3]);
          box(g, x, y, 14, 4.5, c);
          box(g, x + 0.4, y, 13.6, 0.35, tone(c, -0.18));
          box(g, x, y + 4.1, 14, 0.4, tone(base, 0.18));
          box(g, x, y, 0.4, 4.5, tone(base, 0.18));
        }
    } else if (how === "carpet") {
      flecked(g, f, base, tone(base, 0.1), 0.2);
    } else {
      // straw mats: woven lines, cloth edges, laid in shifted rows
      const h = f.h / 2;
      for (let row = 0; row < 2; row++)
        for (let x = f.x - row * 24; x < right; x += 48) {
          const y = f.y + row * h;
          box(g, x, y, 48, h, tone(base, row ? -0.05 : 0.02));
          for (let i = 1; i < h; i += 0.9) box(g, x, y + i, 48, 0.3, tone(base, 0.08));
          for (const edge of [y, y + h - 1.3]) box(g, x, edge, 48, 1.3, "#55603f");
          box(g, x, y, 0.8, h, tone(base, 0.25));
        }
    }
  });
  // light falls on the middle of the floor; it is dimmer along the back wall
  fade(g, { ...f, h: 9 }, ["rgba(60,35,20,0.34)", "rgba(60,35,20,0)"]);
  fade(g, { ...f, y: bottom - 10, h: 10 }, ["rgba(255,240,210,0)", "rgba(255,240,210,0.2)"]);
}

/** The wall behind the furniture, by what it is papered with. */
function paintWall(g: Ctx, r: Rect, room: IndoorRoom, style: HomeStyle): void {
  const [wall, dark] = style.wall[room];
  const floor = r.y + WALL_H;
  fade(g, { ...r, h: WALL_H }, [tone(wall, 0.05), wall, tone(wall, -0.16)]);
  if (room === "kitchen") {
    // glazed tiles behind the counter, staggered like bricks
    const from = floor - 27;
    for (let y = from, row = 0; y < floor - 2; y += 5, row++)
      for (let x = r.x - (row % 2) * 4.5; x < r.x + r.w; x += 9) within(g, { ...r, y: from, h: 25 }, () => {
        box(g, x, y, 9, 5, dark);
        box(g, x + 0.5, y + 0.5, 8.3, 4.3, tone(wall, -0.25));
        box(g, x + 0.5, y + 0.5, 8.3, 0.7, "rgba(255,255,255,0.7)");
      });
    box(g, r.x, from - 1.4, r.w, 1.4, style.wood.wood);
    box(g, r.x, from - 1.4, r.w, 0.5, style.wood.woodLight);
  } else if (style.wallKind === "stripes") {
    // striped paper above a panelled base
    for (let x = r.x + 3; x < r.x + r.w; x += 8) box(g, x, r.y, 3, WALL_H - 13, tone(dark, -0.3));
    const from = floor - 13;
    box(g, r.x, from, r.w, 13, tone(dark, -0.2));
    for (let x = r.x + 2; x < r.x + r.w - 4; x += 13) {
      const w = Math.min(11, r.x + r.w - 2 - x);
      box(g, x, from + 2.6, w, 7, tone(dark, 0.06));
      box(g, x + 0.6, from + 3.2, w - 0.6, 6.4, tone(dark, -0.32));
    }
    box(g, r.x, from - 0.8, r.w, 1.8, style.wood.woodLight);
    box(g, r.x, from + 0.6, r.w, 0.5, style.wood.woodDark);
  } else if (style.wallKind === "timber") {
    // plaster between posts, under a heavy beam
    for (let x = r.x; x < r.x + r.w; x += 46) {
      box(g, x, r.y, 3.4, WALL_H, style.wood.woodDark);
      box(g, x + 0.4, r.y, 0.9, WALL_H, style.wood.wood);
    }
    box(g, r.x, r.y + 2, r.w, 3.6, style.wood.woodDark);
    box(g, r.x, r.y + 2.3, r.w, 1, style.wood.wood);
  }
  // cornice and skirting board
  box(g, r.x, r.y, r.w, 1.6, tone(wall, -0.5));
  box(g, r.x, r.y + 1.6, r.w, 0.5, tone(dark, 0.18));
  box(g, r.x, floor - 3, r.w, 3, style.wood.wood);
  box(g, r.x, floor - 3, r.w, 0.7, style.wood.woodLight);
  box(g, r.x, floor - 0.5, r.w, 0.5, style.wood.woodDark);
}

/** The window with its view, between curtains or, without a curtain colour, paper screens slid open. */
function paintWindow(layers: Layers, room: IndoorRoom, r: Rect, style: HomeStyle, { phase, weather }: Outside, land: string): void {
  const g = layers.pic;
  const cloth = style.curtain?.[room];
  const img = piece(cloth ? "window" : "shoji-window", room === "kitchen" ? 20 : cloth ? 31 : 28, { wood: style.wood.wood, cloth });
  const [w, h] = [widthOf(img), heightOf(img)];
  const [x, y] = [windowX(room, r) - w / 2, r.y + (room === "kitchen" ? 2.5 : 3)];
  const glass = { x: x + w * 0.17, y: y + h * (cloth ? 0.14 : 0.13), w: w * 0.66, h: h * (cloth ? 0.7 : 0.78) };
  const sky = skyColors(phase, weather);
  fade(g, glass, sky);
  if (phase === "night" && sky[0] === skyColors(phase, "晴れ")[0]) for (const [sx, sy, size] of [[0.14, 0.2, 0.4], [0.72, 0.34, 0.5], [0.4, 0.12, 0.35], [0.88, 0.14, 0.4]]) {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(glass.x + glass.w * sx, glass.y + glass.h * sy, size, 0, Math.PI * 2);
    g.fill();
  }
  const under = glass.y + glass.h;
  for (const [lift, color] of [[0.42, tone(land, -0.25)], [0.28, land]] as const) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(glass.x, under);
    for (let i = 0; i <= 12; i++) g.lineTo(glass.x + (glass.w * i) / 12, under - glass.h * (lift + Math.sin(i * 0.9 + lift * 9) * 0.06));
    g.lineTo(glass.x + glass.w, under);
    g.fill();
  }
  if (weather === "雨" || weather === "台風") {
    g.strokeStyle = "rgba(255,255,255,0.5)";
    g.lineWidth = 0.3;
    for (let i = 0; i < 14; i++) {
      const [sx, sy] = [glass.x + ((i * 0.37) % 1) * (glass.w - 2), glass.y + ((i * 0.61) % 1) * (glass.h - 4)];
      g.beginPath();
      g.moveTo(sx + 0.8, sy);
      g.lineTo(sx, sy + 3);
      g.stroke();
    }
  }
  put(g, img, x, y);
}

/** What falls through the window onto the floor: the sun by day, the moon on a clear night. */
function paintWindowLight(g: Ctx, room: IndoorRoom, r: Rect, { phase, weather }: Outside): void {
  if (overcast(weather)) return;
  const [color, strong, lean] = ({ dawn: ["255,196,140", 0.42, 20], day: ["255,250,222", 0.5, 12], dusk: ["255,140,70", 0.45, -20], night: ["176,200,255", 0.4, -16] } as const)[phase];
  const top = r.y + WALL_H + 2;
  const x = windowX(room, r);
  const half = room === "kitchen" ? 8 : 13;
  const long = r.h - WALL_H - 6;
  const run = g.createLinearGradient(0, top, 0, top + long);
  run.addColorStop(0, `rgba(${color},${strong})`);
  run.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = run;
  for (const side of [-1, 1]) {
    const [from, to] = side < 0 ? [-half, -0.8] : [0.8, half];
    g.beginPath();
    for (const [dx, dy] of [[from, 0], [to, 0], [to * 1.25 + lean, long], [from * 1.25 + lean, long]]) g.lineTo(x + dx, top + dy);
    g.fill();
  }
}

/** What hangs on the wall: pictures, paper flags, a clock. Narrow rooms have less. */
function paintDecor(g: Ctx, room: IndoorRoom, r: Rect, style: HomeStyle): void {
  const wood = style.wood.wood;
  const hang = (name: string, tall: number, x: number, y: number) => {
    const img = piece(name, tall, { wood });
    box(g, r.x + x - widthOf(img) / 2 + 0.8, r.y + y + 1, widthOf(img), heightOf(img), "rgba(60,35,20,0.13)");
    put(g, img, r.x + x - widthOf(img) / 2, r.y + y);
  };
  if (room === "living") {
    hang("photos", 14, living.sofa[0] - 14, 6);
    put(g, piece("clock", 12, { wood }), r.x + living.tv[0] - 6, r.y + 4);
  }
  if (room === "bedroom") hang(style.floorLiving ? "scroll" : "seascape", style.floorLiving ? 27 : 12, 65, 5);
  if (room === "kids") {
    put(g, piece("garland", 9, { wood }), r.x + (isWide(r.w) ? 57 : 52), r.y + 2.5);
    if (!isWide(r.w)) put(g, piece("drawing", 13), r.x + 53, r.y + 15);
  }
  if (room === "kitchen") put(g, piece("hood", 15), r.x + kitchen.stove[0] - 9, r.y);
}
/** The middle of the clock on the living room wall. */
export const clockAt = (r: Rect) => ({ x: r.x + living.tv[0], y: r.y + 10, size: 12 });

export function paintRoom(layers: Layers, room: IndoorRoom, r: Rect, season: string, area: AreaKind, outside: Outside, kind: HomeKind): void {
  const g = layers.pic;
  const style = HOME_STYLE[kind];
  const snow = outside.weather === "雪";
  within(g, r, () => {
    paintWall(g, r, room, style);
    const floor = { x: r.x, y: r.y + WALL_H, w: r.w, h: r.h - WALL_H };
    if (room === "kitchen") paintFloor(g, floor, "tiles", ...style.kitchenFloor);
    else paintFloor(g, floor, style.floorKind, room === "study" ? style.floor.study : room === "bedroom" ? style.floor.bedroom : style.floor.main);
    // a view that follows the area and the season
    const land = snow ? "#ffffff" : area === "海辺の町" ? "#5fa8d6" : area === "都会" ? "#9fb0c0" : grass(season, false)[0];
    paintWindow(layers, room, r, style, outside, underSky(land, outside.phase, outside.weather));
    paintDecor(g, room, r, style);
    paintWindowLight(g, room, r, outside);
    // the corners are a little darker than the middle of the room
    for (const [x, colors] of [[r.x, ["rgba(50,28,16,0.24)", "rgba(50,28,16,0)"]], [r.x + r.w - 7, ["rgba(50,28,16,0)", "rgba(50,28,16,0.24)"]]] as const) fade(g, { x, y: r.y, w: 7, h: r.h }, [...colors], true);
    fade(g, { x: r.x, y: r.y, w: r.w, h: 6 }, ["rgba(50,28,16,0.26)", "rgba(50,28,16,0)"]);
    if (room !== "kitchen") put(g, ceilingLight(), r.x + r.w / 2 - 11, r.y - 1);
  });
}

/** A round lamp under the ceiling. */
let flat: HTMLCanvasElement | undefined;
const ceilingLight = () =>
  (flat ??= built(20, 7, (px) => {
    const dome = (rx: number, ry: number): [number, number][] => Array.from({ length: 17 }, (_, i) => [10 - Math.cos((Math.PI * i) / 16) * rx, 1 + Math.sin((Math.PI * i) / 16) * ry]);
    px.shape(dome(8.6, 5.4), "#fff3d4");
    px.shape(dome(6.6, 3.8), "#fffdf4");
    px(0.4, 0, 19.2, 1.5, "#c9a877");
  }));

/* ------------------------------ outside ------------------------------ */

/** White pickets from x to x+w, standing at `foot`. */
function pickets(g: Ctx, x: number, w: number, foot: number): void {
  const img = built(w, 17, (px) => {
    for (const y of [4.4, 11.4]) px(0, y, w, 1.9, "#ddd5c3");
    for (let at = 0.8; at < w - 2; at += 5.1) {
      px.shape([[at, 2.2], [at + 1.7, 0], [at + 3.4, 2.2], [at + 3.4, 17], [at, 17]], "#f6f1e4");
      px(at + 2.6, 2.4, 0.8, 14.4, "#d8d0be");
      for (const y of [5.3, 12.3]) px.disc(at + 1.5, y, 0.35, "#9a917e");
    }
  });
  put(g, img, x - 1, foot - 18);
}

/** The garden seen from above, behind its white fence. */
export function paintYard(g: Ctx, r: Rect, season: string, snow: boolean): void {
  const top = floorOf("garden", r);
  within(g, { ...r, w: r.w + 2 }, () => {
    lawn(g, r.x, top - 6, r.w, r.y + r.h - top + 6, grass(season, snow), season, snow);
    fade(g, { x: r.x, y: top - 6, w: r.w, h: 10 }, ["rgba(30,50,20,0.35)", "rgba(30,50,20,0)"]);
    fade(g, { x: r.x, y: top - 6, w: 8, h: r.h }, ["rgba(30,50,20,0.3)", "rgba(30,50,20,0)"], true); // the shade of the house
    // stepping stones from the gate
    for (let i = 0; i < 9; i++) {
      const [x, y] = [r.x + 16 + Math.sin(i * 0.7) * 3.4, top + 8 + i * 9.4];
      for (const [lift, size, color] of [[0.9, 1, snow ? "#a9b6c0" : "#857f70"], [0, 1, snow ? "#dde5ea" : "#c9c3b4"], [-0.4, 0.72, snow ? "#f2f6f8" : "#dad5c8"]] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(x, y + lift, 5.4 * size, 2.7 * size, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  pickets(g, r.x + 0.5, 4.4, top);
  pickets(g, r.x + 27.6, r.w - 28, top);
  if (snow) for (const [x, w] of [[r.x, 5], [r.x + 27, r.w - 27]]) for (let at = x + 0.8; at < x + w - 1; at += 5.1) {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.ellipse(at + 1.7, top - 16.6, 2.2, 1.3, 0, 0, Math.PI * 2);
    g.fill();
  }
}

/** The ground in front of a building of flats: a small car park, or a paved court with a fountain. */
export function paintForecourt(layers: Layers, r: Rect, kind: HomeKind, season: string, snow: boolean): void {
  const g = layers.pic;
  const from = r.y + 17;
  const at = (img: HTMLCanvasElement, x: number, depth: number) => {
    shade(g, r.x + x, r.y + depth, widthOf(img) * 0.9);
    stand(layers, img, r.x + x, r.y + depth);
  };
  within(g, { ...r, y: from, h: r.h - 17 }, () => {
    if (kind === "マンション") {
      flecked(g, { ...r, y: from }, snow ? "#eef2f5" : "#d9d1c4", snow ? "#d5dfe7" : "#c5bbab", 0.1);
      for (let y = from, row = 0; y < r.y + r.h; y += 8, row++) {
        box(g, r.x, y, r.w, 0.5, "rgba(90,80,70,0.22)");
        for (let x = r.x + (row % 2) * 7; x < r.x + r.w; x += 14) box(g, x, y, 0.5, 8, "rgba(90,80,70,0.22)");
      }
      return;
    }
    flecked(g, { ...r, y: from }, snow ? "#dbe2e8" : "#8f949a", snow ? "#f6f9fb" : "#7e838a", 0.12);
    for (const y of [r.y + 92, r.y + 134, r.y + 176]) {
      box(g, r.x + 20, y, 56, 1.2, snow ? "#c3ced8" : "#f2f0e8");
      box(g, r.x + 20, y - 36, 1.2, 37, snow ? "#c3ced8" : "#f2f0e8");
    }
    fade(g, { x: r.x, y: from, w: 9, h: r.h }, ["rgba(30,30,40,0.34)", "rgba(30,30,40,0)"], true);
  });
  const tree = treeOf(false, season, snow);
  if (kind === "マンション") {
    at(tree, 16, 58);
    at(tree, 68, 62);
    at(piece("city-park", 30, {}, snow ? 1.6 : 0), 43, 104);
    at(piece("bench", 14, {}, snow ? 1 : 0), 17, 128);
    at(piece("bench", 14, {}, snow ? 1 : 0), 68, 128);
    at(piece("street-lamp", 40), 42, 150);
    at(piece("planter", 18, {}, snow ? 1 : 0), 20, 172);
    at(piece("planter", 18, {}, snow ? 1 : 0), 64, 172);
    return;
  }
  at(tree, 66, 56);
  at(piece("vending", 26), 14, 52);
  at(piece("post-box", 20, {}, snow ? 1 : 0), 33, 50);
  at(piece("hatchback", 20, { cloth: "#e0712f" }, snow ? 1.6 : 0), 50, 88);
  at(piece("street-lamp", 40), 10, 118);
  at(piece("camper", 23, { cloth: "#4b9a86" }, snow ? 1.6 : 0), 50, 130);
  at(piece("truck", 22, { cloth: "#f2f0ea" }, snow ? 1.6 : 0), 50, 172);
}
/** The lights that burn there at night, from the corner of the yard: a street lamp, and the drinks machine. */
export const forecourtLights = (kind: HomeKind, r: Rect) =>
  kind === "マンション" ? [{ x: r.x + 42, y: r.y + 116, radius: 46 }] : [{ x: r.x + 10, y: r.y + 84, radius: 44 }, { x: r.x + 14, y: r.y + 40, radius: 24 }];

/** A garden seen from its lawn, with the sky behind the hedge: the stage of weddings and picnics. */
export function paintGardenView(g: Ctx, r: Rect, season: string, { phase, weather }: Outside): void {
  const snow = weather === "雪";
  const back = Math.round(r.h * 0.42);
  const floor = r.y + back;
  fade(g, { ...r, h: back }, skyColors(phase, weather));
  hedge(g, r.x, r.y + 9, r.w, back - 9, snow ? "#e4edf0" : season === "秋" ? "#a08c4a" : season === "冬" ? "#7f9070" : "#5f9a4c");
  lawn(g, r.x, floor - 2, r.w, r.h - back + 2, grass(season, snow), season, snow);
  pickets(g, r.x - 1, r.w + 3, floor + 1);
  // A tree at either side; the middle is for the people.
  const tree = treeOf(true, season, snow);
  for (const x of [r.x + 20, r.x + r.w - 20]) {
    shade(g, x, floor + 27, 34);
    put(g, tree, x - widthOf(tree) / 2, floor + 27 - heightOf(tree));
  }
}
