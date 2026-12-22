/**
 * Tiny pixel-art toolkit. Sprites are painted with plain rectangles on a small
 * canvas, then outlined automatically, so every member can be drawn from their
 * own Look (children keep resembling their parents) without image files.
 */

export const INK = "#1f1a17";

export type Paint = (x: number, y: number, w: number, h: number, color: string) => void;

/** Paints a sprite of w×h pixels. `outline` adds a 1px dark border around every opaque pixel. */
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

function addOutline(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : img.data[(y * w + x) * 4 + 3]);
  const edge: [number, number][] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (a(x, y) === 0 && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) edge.push([x, y]);
  ctx.fillStyle = INK;
  for (const [x, y] of edge) ctx.fillRect(x, y, 1, 1);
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
