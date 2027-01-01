/**
 * The town with its faraway view: the sky stays transparent, so the moving sky shows behind it.
 * Painted once per home, season and weather. Its buildings are illustrations, one set for each kind of area.
 */
import type { AreaKind, PlaceId, World } from "../../sim/types";
import { VIEW_W, type Rect } from "../layout";
import { heightOf } from "./art";
import { built, isLit } from "./builder";
import { byTheDoor, streetRope } from "./festive";
import { box, flecked, grass, put, shade, stand, within, type Ctx, type Layers } from "./layers";
import { hills, lawn } from "./nature";
import { piece, treeOf } from "./set";

type Weather = World["weather"];

/** Street lamps stand between the places in town. */
export const LAMP_XS = [64, 128, 192, 256, 320];
/** From the foot of a street lamp up to its light. */
export const LAMP_UP = 34;

const AREAS: Record<AreaKind, string> = { 都会: "city", 郊外: "suburb", 下町: "downtown", 海辺の町: "seaside", 山あいの村: "village" };
/** The friend's house is an ordinary home of the area. */
const PLACES: Record<PlaceId, string> = { school: "school", office: "office", shop: "shop", cafe: "home", away: "away", park: "park" };
const pictureOf = (place: PlaceId, area: AreaKind, snow: boolean) => piece(`${AREAS[area]}-${PLACES[place]}`, 0, {}, snow ? 2.2 : 0);

/* ------------------------------ small things ------------------------------ */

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
/** Pulled up on the sand for the winter. */
const rowingBoat = (snow: boolean) =>
  built(28, 9, (px) => {
    px.shape([[0, 1], [28, 1], [24.4, 7.2], [21.6, 8.6], [6.4, 8.6], [3.6, 7.2]], "#a86a3c");
    px.line([[2.6, 4.6], [25.4, 4.6]], 0.35, "#7d4c28");
    px.round(-0.2, 0.3, 28.4, 1.8, 0.9, snow ? "#ffffff" : "#d8a070");
    px.line([[9, 1.2], [20, 7.2]], 0.9, "#e3c08c");
  });
const driftwood = () =>
  built(19, 6, (px) => {
    px.line([[1.4, 4.6], [7.6, 3.8], [17.2, 4.5]], 2.4, "#a08a72");
    px.line([[12, 3.6], [14.6, 0.9]], 1.3, "#a08a72");
    px.line([[2.4, 4.2], [7.6, 3.4], [15.2, 4]], 0.35, "#c4b199");
  });

/** Open water, deeper towards the viewer, with rows of rounded ripples that shorten into the distance. */
function water(g: Ctx, r: Rect, [far, near]: [string, string], ripple: string, rough = false): void {
  const deep = g.createLinearGradient(0, r.y, 0, r.y + r.h);
  deep.addColorStop(0, far);
  deep.addColorStop(1, near);
  box(g, r.x, r.y, r.w, r.h, deep);
  within(g, r, () => {
    g.strokeStyle = ripple;
    g.lineCap = "round";
    for (let y = 1.6, i = 0; y < r.h; y += 1.5 + y * 0.08, i++) {
      const long = (rough ? 4 : 2.4) + y * 0.22;
      g.lineWidth = (rough ? 0.7 : 0.35) + y * 0.02;
      for (let x = ((i * 17) % 13) - 6; x < r.w; x += 13 + ((i * 5 + Math.round(x)) % 4) * 3) {
        g.beginPath();
        g.moveTo(r.x + x, r.y + y);
        g.quadraticCurveTo(r.x + x + long / 2, r.y + y - (rough ? 1.7 : 0.7), r.x + x + long, r.y + y);
        g.stroke();
      }
    }
  });
}

/* ------------------------------ places ------------------------------ */

/** Paints one place in town and answers how high it reaches, for its name to go above. */
export function paintTown(layers: Layers, place: PlaceId, r: Rect, area: AreaKind, season: string, weather: Weather): number {
  const { pic } = layers;
  const snow = weather === "雪";
  const ground = r.y + r.h - 10;
  const middle = r.x + r.w / 2;
  let top: number;
  if (place === "park") {
    top = area === "海辺の町" ? paintBeach(layers, r, ground, season, weather) : paintPark(layers, r, ground, area, season, weather);
  } else {
    flecked(pic, { x: r.x, y: ground, w: r.w, h: 10 }, snow ? "#e9eef2" : "#d3cabb", snow ? "#cfd9e2" : "#bcb2a1", 0.12);
    box(pic, r.x, ground, r.w, 0.7, snow ? "#ffffff" : "#a59c8b");
    const house = pictureOf(place, area, snow);
    // The lighthouse beside the fish hall stands on a rise of its own.
    if (place === "office" && area === "海辺の町") {
      pic.fillStyle = grass(season, snow)[1];
      pic.beginPath();
      pic.ellipse(middle + 25, ground + 3, 16, 19, 0, Math.PI, 0);
      pic.fill();
    }
    shade(pic, middle, ground + 3, r.w - 6);
    stand(layers, house, middle, ground + 3);
    top = ground + 3 - heightOf(house);
    // Everything is taken in before a typhoon.
    if (place === "shop" && weather !== "台風") {
      const tall = Math.min(heightOf(house) + 5, ground - r.y - 2);
      stand(layers, streetRope(season, r.w - 4, tall), middle, ground + 3);
      top = Math.min(top, ground + 3 - tall);
      stand(layers, byTheDoor(season, snow), r.x + r.w - 6, ground + 5);
    }
    if (place === "shop" && weather === "猛暑") stand(layers, iceFlag(), r.x + 6, ground + 4);
    for (let x = r.x + 6; x < r.x + r.w; x += 12) {
      box(pic, x, ground + 3.4, 0.4, 4.6, "rgba(90,80,68,0.35)");
      box(pic, x - 6, ground + 5.6, 12, 0.3, "rgba(90,80,68,0.22)");
    }
  }
  box(pic, r.x, r.y + r.h - 2, r.w, 2, snow ? "#b9c2ca" : "#9a9284"); // kerb
  box(pic, r.x, r.y + r.h - 2, r.w, 0.6, snow ? "#ffffff" : "#c3bbad");
  return top;
}

/** What makes each area's park its own, between two trees: a fountain, things to play on, a bridge, a water mill. */
function paintPark(layers: Layers, r: Rect, ground: number, area: AreaKind, season: string, weather: Weather): number {
  const snow = weather === "雪";
  const { pic } = layers;
  const river = area === "下町" || area === "山あいの村";
  lawn(pic, r.x, ground - 3, r.w, 13, grass(season, snow), season, snow);
  if (river) paintRiver(pic, r, ground, weather, area === "山あいの村");
  const tree = treeOf(false, season, snow);
  const sides = area === "下町" ? [9, 55] : area === "都会" ? [11, 53] : [15, 50];
  for (const x of sides) stand(layers, tree, r.x + x, ground - 1);
  const thing = pictureOf("park", area, snow);
  shade(pic, r.x + r.w / 2, ground + 4, r.w - 12, "rgba(30,50,20,0.22)");
  stand(layers, thing, r.x + r.w / 2, ground + 4);
  if (snow) stand(layers, piece("snowman", 17), r.x + 9, ground + 6);
  return ground - 1 - heightOf(tree);
}

function paintBeach(layers: Layers, r: Rect, ground: number, season: string, weather: Weather): number {
  const { pic } = layers;
  const snow = weather === "雪";
  const rough = weather === "台風";
  water(pic, { x: r.x, y: ground - 14, w: r.w, h: 15 }, rough ? ["#5b8aa3", "#3f718e"] : ["#7fc0e4", "#4d9ccf"], rough ? "#ffffff" : "#e2f3fb", rough);
  flecked(pic, { x: r.x, y: ground - 3, w: r.w, h: 13 }, snow ? "#eef3f7" : "#f0dfae", snow ? "#d5e0ea" : "#d8c286", 0.12);
  // wet sand and foam where the water ends
  for (const [y, tall, color] of [[-2.4, 1.8, snow ? "#cfdbe4" : "#dcc78f"], [-3.5, 1, "#ffffff"]] as const) {
    pic.fillStyle = color;
    pic.beginPath();
    for (let x = 0; x <= r.w; x += 0.5) pic.lineTo(r.x + x, ground + y + Math.sin(x * 0.33) * 0.7 + tall);
    for (let x = r.w; x >= 0; x -= 0.5) pic.lineTo(r.x + x, ground + y + Math.sin(x * 0.33) * 0.7);
    pic.fill();
  }
  let top = ground - 20; // over the water, when nothing tall stands on the sand
  if (season === "夏" && ["晴れ", "くもり", "猛暑"].includes(weather)) {
    const parasol = pictureOf("park", "海辺の町", false);
    shade(pic, r.x + 42, ground + 4, 30, "rgba(120,90,40,0.25)");
    stand(layers, parasol, r.x + 41, ground + 4);
    top = ground + 4 - heightOf(parasol);
  } else if (season === "冬") {
    stand(layers, rowingBoat(snow), r.x + 44, ground + 4);
  } else {
    stand(layers, driftwood(), r.x + 46, ground + 4);
  }
  for (const [x, y, c] of [[14, 3, "#ffffff"], [25, 5, "#f7b7a8"], [58, 6, "#ffffff"]] as const) {
    pic.fillStyle = c;
    pic.beginPath();
    pic.ellipse(r.x + x, ground + y, 1, 0.7, 0.3, 0, Math.PI * 2);
    pic.fill();
  }
  return top;
}

/** Water between two banks: a wide slow river in the old town, a stream among stones in the village. */
function paintRiver(g: Ctx, r: Rect, ground: number, weather: Weather, stream: boolean): void {
  const full = weather === "雨" || weather === "台風"; // rain makes it high and brown
  const top = ground - (stream ? 5 : 8);
  water(g, { x: r.x, y: top, w: r.w, h: ground + 2 - top }, full ? ["#99937a", "#7d775c"] : ["#7fc0e4", "#4d9ccf"], full ? "#c9c3a8" : "#e2f3fb");
  box(g, r.x, top, r.w, 0.7, full ? "#6f6a52" : "#4a8db8");
}

export function paintLamps(layers: Layers, foot: number): void {
  for (const x of LAMP_XS) stand(layers, piece("street-lamp", 40), x, foot);
}

/** Faraway scenery behind the town, by the family's area: a pale far layer and a nearer one. */
export function paintBackdrop({ pic, glow }: Layers, ground: number, area: AreaKind, season: string, weather: Weather): void {
  const snow = weather === "雪";
  const rough = weather === "台風";
  const px = (x: number, y: number, w: number, h: number, c: string) => box(pic, x, y, w, h, c);
  const shape = (points: [number, number][], color: string) => {
    pic.fillStyle = color;
    pic.beginPath();
    for (const [x, y] of points) pic.lineTo(x, y);
    pic.fill();
  };
  const far = "#a9c3d8";
  const near = snow ? "#dbe5ec" : season === "秋" ? "#b98f5c" : season === "冬" ? "#93a08f" : season === "春" ? "#8fb98a" : "#6fa572";
  const ridge = (top: (x: number) => number, color: string, woods = false) => hills(pic, VIEW_W, ground, top, color, woods);
  if (area === "都会") {
    for (let layer = 0; layer < 2; layer++) {
      const color = layer ? "#8fa9c0" : "#b4cbdd";
      for (let x = -4, i = 0; x < VIEW_W; i++) {
        const w = 12 + ((i * 7) % 10);
        const h = (layer ? 34 : 46) + ((i * 29) % 22);
        px(x, ground - h, w, h, color);
        glow.clearRect(x, ground - h, w, h);
        if (i % 3 === 0) px(x + w / 2, ground - h - 4, 1, 4, color);
        if (layer) for (let y = ground - h + 3; y < ground - 4; y += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) {
          px(wx, y, 2, 2, "#a9d2ea");
          if (!isLit(wx, y)) continue;
          box(glow, wx, y, 2, 2, "#ffd98a");
        }
        x += w + (layer ? 3 : 0);
      }
    }
  } else if (area === "山あいの村") {
    const peak = (x: number) => 66 - Math.abs(((x + 30) % 96) - 48) * 0.75;
    ridge(peak, far);
    // white peaks, with an uneven lower edge
    pic.fillStyle = "#ffffff";
    for (let top = 18; top < VIEW_W + 48; top += 96) {
      pic.beginPath();
      pic.moveTo(top, ground - 66);
      pic.lineTo(top + 12, ground - 57);
      for (const [dx, h] of [[7, 59], [4, 56], [0, 59], [-4, 55.5], [-8, 59], [-12, 57]]) pic.lineTo(top + dx, ground - h);
      pic.fill();
    }
    ridge((x) => 36 + Math.sin(x / 17) * 6 + Math.sin(x / 7) * 2, near, true);
  } else if (area === "海辺の町") {
    ridge((x) => 42 + Math.max(0, 16 - Math.abs(x - 300) * 0.2), far);
    px(0, ground - 40, VIEW_W, 40, rough ? "#4a7f9c" : "#5fa8d6");
    px(0, ground - 40, VIEW_W, 1, "#d6ecf7");
    for (let i = 0; i < 60; i++) px((i * 53) % VIEW_W, ground - 37 + ((i * 7) % 34), rough ? 9 : 6, rough ? 2 : 1, rough ? "#e4f0f6" : "#8cc4e6");
    if (!["晴れ", "くもり", "猛暑"].includes(weather) || season === "冬") return;
    // a sailing boat
    px(212, ground - 53, 1, 13, "#7a5230");
    shape([[213, ground - 53], [221, ground - 43], [213, ground - 43]], "#ffffff");
    shape([[211.6, ground - 50], [211.6, ground - 43], [207, ground - 43]], "#f4e3d0");
    shape([[205.5, ground - 41.5], [222, ground - 41.5], [219, ground - 38], [208, ground - 38]], "#e8452c");
  } else if (area === "下町") {
    for (let layer = 0; layer < 2; layer++) {
      const color = layer ? "#93a5b3" : "#b4c8d6";
      const h = layer ? 34 : 44;
      for (let x = layer ? -6 : 0; x < VIEW_W; x += 20) {
        px(x, ground - h, 18, h, color);
        shape([[x - 1.5, ground - h + 1], [x + 5, ground - h - 5.5], [x + 13, ground - h - 5.5], [x + 19.5, ground - h + 1]], layer ? "#7d8f9d" : "#a3b8c8");
      }
    }
    // the old bathhouse chimney and overhead wires
    px(292, ground - 72, 6, 72, "#c4a89a");
    px(292, ground - 72, 6, 3, "#b0705a");
    pic.strokeStyle = "#7d8f9d";
    for (const [lift, width] of [[0, 0.7], [4, 0.45]]) {
      pic.lineWidth = width;
      pic.beginPath();
      pic.moveTo(0, ground - 64 - lift);
      for (let x = 0; x < VIEW_W; x += 96) pic.quadraticCurveTo(x + 48, ground - 54 - lift, x + 96, ground - 64 - lift);
      pic.stroke();
    }
  } else {
    ridge((x) => 50 + Math.sin(x / 38) * 8, far);
    ridge((x) => 34 + Math.sin(x / 24 + 2) * 6, near, true);
  }
}

/** A lone building for the big scenes, its foot at x, y and `tall` scene pixels high. */
export function paintBuilding(g: Ctx, place: PlaceId, area: AreaKind, snow: boolean, x: number, y: number, tall: number): void {
  const img = pictureOf(place, area, snow);
  const k = tall / heightOf(img);
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  put(g, img, -img.width / (img.height / heightOf(img)) / 2, -heightOf(img));
  g.restore();
}
