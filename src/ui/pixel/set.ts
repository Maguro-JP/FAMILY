/**
 * The illustrated things of the world: furniture, doors, trees, buildings, meals, cars.
 * Each is one picture (made by tools/set_prep.py). Wood, cloth and painted doors are recoloured for each
 * kind of home, by their hue, keeping the drawn light and shade.
 */
import { densityOf, sizedCanvas, withDensity } from "./art";
import { lightUp } from "./builder";

const FILES = import.meta.glob("./set/*.webp", { eager: true, import: "default" }) as Record<string, string>;
const pictures = new Map<string, HTMLImageElement>();
const painted = new Map<string, HTMLCanvasElement>();

export interface Colors {
  wood?: string;
  cloth?: string;
  /** The front door. */
  paint?: string;
}

/** Loads every picture. What does not arrive is left out of the scene, and the world goes on. */
export async function loadSet(): Promise<void> {
  if (pictures.size) return;
  await Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
        pictures.set(path.slice("./set/".length, -".webp".length), img);
      } catch (error) {
        console.warn("picture not loaded:", path, error);
      }
    }),
  );
}

/** Hue (0..360), how strong the colour is (0..1) and how light it is (0..1). */
function hueOf(r: number, g: number, b: number): [number, number, number] {
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const span = high - low;
  if (!span) return [0, 0, high / 255];
  const sector = high === r ? ((g - b) / span + 6) % 6 : high === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return [sector * 60, span / high, high / 255];
}

/** What to recolour: the hues and strengths that count, and the usual brightness of that part in the drawings. */
const PARTS = {
  wood: { from: 14, to: 36, strong: 0.42, usual: 110 },
  cloth: { from: 205, to: 230, strong: 0.42, usual: 128 },
  paint: { from: 350, to: 372, strong: 0.5, usual: 88 },
} as const;

const rgbOf = (color: string): number[] => {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function recolour(canvas: HTMLCanvasElement, colors: Colors): void {
  const g = canvas.getContext("2d")!;
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const jobs = (Object.keys(PARTS) as (keyof typeof PARTS)[]).flatMap((part) => (colors[part] ? [{ ...PARTS[part], to: rgbOf(colors[part]!), hues: [PARTS[part].from, PARTS[part].to] }] : []));
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [hue, strong] = hueOf(d[i], d[i + 1], d[i + 2]);
    for (const job of jobs) {
      const [from, to] = job.hues;
      const h = to > 360 && hue < 180 ? hue + 360 : hue;
      if (h < from || h > to || strong < job.strong - 0.14) continue;
      // Pale edges of the part are only partly coloured, so no rim of the old colour is left.
      const part = Math.min(1, (strong - job.strong + 0.14) / 0.14);
      const light = (d[i] + d[i + 1] + d[i + 2]) / 3 / job.usual;
      for (let c = 0; c < 3; c++) {
        const tinted = light <= 1 ? job.to[c] * light : job.to[c] + (255 - job.to[c]) * Math.min(1, (light - 1) * 0.6);
        d[i + c] = d[i + c] * (1 - part) + tinted * part;
      }
      break;
    }
  }
  g.putImageData(img, 0, 0);
}

/** A white cap along everything that faces the sky, as deep as `depth` scene pixels. */
function snowed(canvas: HTMLCanvasElement, perPixel: number, depth: number): void {
  const g = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  const d = g.getImageData(0, 0, w, h).data;
  const tops = Array.from({ length: w }, (_, x) => {
    for (let y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 120) return y;
    return -1;
  });
  for (const [deeper, color] of [[0.45, "#b9cbdc"], [0, "#ffffff"]] as const) {
    g.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const top = tops[x];
      // Nothing settles on thin twigs low down, nor on the ground beside the thing.
      if (top < 0 || top > h * 0.8) continue;
      const wave = 0.75 + 0.25 * Math.sin(x / (perPixel * 1.7)) + 0.16 * Math.sin(x / (perPixel * 0.6) + 2);
      g.fillRect(x, top - perPixel * 0.25, 1, (depth * wave + deeper) * perPixel);
    }
  }
}

/** Picture pixels to one scene pixel, as tools/set_prep.py made them. */
const NATURAL = 7;

/** One picture, `tall` scene pixels high (0 for its own size), its feet on the bottom edge. An empty one when it has not been loaded. */
export function piece(name: string, tall = 0, colors: Colors = {}, snow = 0): HTMLCanvasElement {
  const key = `${name}|${tall}|${colors.wood ?? ""}|${colors.cloth ?? ""}|${colors.paint ?? ""}|${snow}`;
  const hit = painted.get(key);
  if (hit) return hit;
  const img = pictures.get(name);
  if (!img) return sizedCanvas(1, 1, 1, () => {});
  const per = tall ? img.naturalHeight / tall : NATURAL;
  const out = copyOf(img, per);
  if (colors.wood || colors.cloth || colors.paint) recolour(out, colors);
  if (snow) snowed(out, per, snow);
  const lit = pictures.get(`${name}.lit`);
  if (lit) lightUp(out, copyOf(lit, per));
  painted.set(key, out);
  return out;
}

function copyOf(from: HTMLImageElement | HTMLCanvasElement, per: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = from instanceof HTMLImageElement ? [from.naturalWidth, from.naturalHeight] : [from.width, from.height];
  canvas.getContext("2d", { willReadFrequently: true })!.drawImage(from, 0, 0);
  return withDensity(canvas, per);
}

/** A picture with something painted over it: `draw` works in parts of its width and height. Kept under `key`. */
export function repaint(key: string, img: HTMLCanvasElement, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const known = `${key}|${keyOf(img)}`;
  const hit = painted.get(known);
  if (hit) return hit;
  const out = copyOf(img, densityOf(img));
  draw(out.getContext("2d")!, out.width, out.height);
  if (img.width > 1) painted.set(known, out); // not before the pictures are there
  return out;
}
const numbers = new WeakMap<HTMLCanvasElement, number>();
let count = 0;
function keyOf(img: HTMLCanvasElement): number {
  const n = numbers.get(img) ?? ++count;
  numbers.set(img, n);
  return n;
}

/** Only the cloth of a picture (the quilt of a bed), with its outline, in a canvas of the same size. */
export function clothOf(name: string, tall: number, colors: Colors): HTMLCanvasElement {
  const from = piece(name, tall);
  const cloth = from.getContext("2d")!.getImageData(0, 0, from.width, from.height);
  return repaint("cloth", piece(name, tall, colors), (g, w, h) => {
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) {
      const [hue, strong] = hueOf(cloth.data[i * 4], cloth.data[i * 4 + 1], cloth.data[i * 4 + 2]);
      if (cloth.data[i * 4 + 3] > 120 && hue >= PARTS.cloth.from && hue <= PARTS.cloth.to && strong > PARTS.cloth.strong) mask[i] = 1;
    }
    // The dark line around it belongs to it.
    const near = (x: number, y: number) => {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (mask[(y + dy) * w + x + dx]) return true;
      return false;
    };
    const img = g.getImageData(0, 0, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!near(x, y)) img.data[(y * w + x) * 4 + 3] = 0;
    g.putImageData(img, 0, 0);
  });
}

/** A tree of the season, tall or young. */
export const treeOf = (big: boolean, season: string, snow = false): HTMLCanvasElement => {
  const name = { 春: "spring", 夏: "summer", 秋: "autumn", 冬: "winter" }[season] ?? "summer";
  return piece(`${big ? "tree" : "sapling"}-${name}`, 0, {}, snow ? 1.6 : 0);
};
