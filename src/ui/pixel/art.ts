/**
 * Tiny pixel-art toolkit. Sprites are painted with plain rectangles on a small
 * canvas, then outlined automatically, so every member can be drawn from their
 * own Look (children keep resembling their parents) without image files.
 */

export const INK = "#1f1a17";

export type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

/** Paints a sprite of w×h pixels. `outline` adds a 1px dark border around every opaque pixel, tinted by what it borders. */
export function sprite(w: number, h: number, draw: (px: Paint) => void, outline = true): HTMLCanvasElement {
  const pad = outline ? 1 : 0;
  const canvas = document.createElement("canvas");
  canvas.width = w + pad * 2;
  canvas.height = h + pad * 2;
  const ctx = canvas.getContext("2d")!;
  const px: Paint = (x, y, ww, hh, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x) + pad, Math.round(y) + pad, Math.round(ww), Math.round(hh));
  };
  draw(px);
  if (outline) addOutline(ctx, canvas.width, canvas.height);
  return canvas;
}

/** How many canvas pixels one scene pixel takes in a canvas made by fineCanvas (1 for plain sprites). */
const density = new WeakMap<HTMLCanvasElement, number>();
export const densityOf = (canvas: HTMLCanvasElement): number => density.get(canvas) ?? 1;
/** Size in scene pixels, whatever the canvas resolution. */
export const widthOf = (canvas: HTMLCanvasElement): number => canvas.width / densityOf(canvas);
export const heightOf = (canvas: HTMLCanvasElement): number => canvas.height / densityOf(canvas);
export const FINE = 6;

/** A canvas of w×h scene pixels drawn with smooth shapes at FINE times the resolution. */
export const fineCanvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement => sizedCanvas(w, h, FINE, draw);

/** A canvas of w×h scene pixels with `sharp` canvas pixels to each of them; `draw` works in scene pixels. */
export function sizedCanvas(w: number, h: number, sharp: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * sharp);
  canvas.height = Math.round(h * sharp);
  density.set(canvas, sharp);
  const g = canvas.getContext("2d")!;
  g.scale(sharp, sharp);
  draw(g);
  return canvas;
}

/**
 * The same picture with smooth contours, at 2^doublings times the resolution: each pass doubles the canvas and
 * cuts the corner of a step where two neighbours share a colour (the public Scale2x rule), so stairs of pixels
 * become curves while single pixels and straight edges stay. `cut` also rounds corners at the canvas border.
 */
export function refined(canvas: HTMLCanvasElement, doublings: number, cut: boolean): HTMLCanvasElement {
  let [w, h] = [canvas.width, canvas.height];
  let src = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, w, h).data.buffer);
  for (let i = 0; i < doublings; i++) {
    src = doubled(src, w, h, cut);
    [w, h] = [w * 2, h * 2];
  }
  const out = document.createElement("canvas");
  [out.width, out.height] = [w, h];
  out.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(src.buffer as ArrayBuffer), w, h), 0, 0);
  density.set(out, densityOf(canvas) * 2 ** doublings);
  return out;
}

/** One Scale2x pass over w×h packed pixels. Beyond the border lies nothing (`cut`) or more of the same. */
export function doubled(src: Uint32Array, w: number, h: number, cut: boolean): Uint32Array<ArrayBuffer> {
  const out = new Uint32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const e = src[i];
      const beyond = cut ? 0 : e;
      const up = y ? src[i - w] : beyond;
      const down = y < h - 1 ? src[i + w] : beyond;
      const left = x ? src[i - 1] : beyond;
      const right = x < w - 1 ? src[i + 1] : beyond;
      const o = y * w * 4 + x * 2;
      const step = up !== down && left !== right;
      out[o] = step && left === up ? left : e;
      out[o + 1] = step && right === up ? right : e;
      out[o + w * 2] = step && left === down ? left : e;
      out[o + w * 2 + 1] = step && right === down ? right : e;
    }
  return out;
}

/** A dark edge in the colour of whatever it borders: brown around wood, deep red around a red sofa. */
export function addOutline(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const d = ctx.getImageData(0, 0, w, h).data;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4);
  const edge: [number, number, string][] = [];
  const dark = (v: number) => Math.round(v * 0.3 + 14);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (d[at(x, y) + 3]) continue;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const j = at(x + dx, y + dy);
        if (j < 0 || !d[j + 3]) continue;
        edge.push([x, y, `rgb(${dark(d[j])},${dark(d[j + 1])},${dark(d[j + 2])})`]);
        break;
      }
    }
  for (const [x, y, color] of edge) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }
}

/** Mixes a #rrggbb colour toward black (amount > 0) or white (amount < 0). */
export function tone(color: string, amount: number): string {
  const n = parseInt(color.slice(1), 16);
  const ch = (shift: number) => {
    const v = (n >> shift) & 255;
    return Math.round(amount >= 0 ? v * (1 - amount) : v + (255 - v) * -amount);
  };
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

/** Ordered dither between two colours, for floors and grass that look hand-made. */
export function dither(px: Paint, x: number, y: number, w: number, h: number, a: string, b: string, density = 0.25): void {
  px(x, y, w, h, a);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][((j + y) % 4) * 4 + ((i + x) % 4)] / 16;
      if (bayer < density) px(x + i, y + j, 1, 1, b);
    }
}
