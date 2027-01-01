/** The sheets a painting of the scene is made of, and the brushes used on them. */
import { heightOf, sizedCanvas, widthOf } from "./art";
import { lightsOf } from "./builder";
import type { Rect } from "../layout";

export type Ctx = CanvasRenderingContext2D;

export interface Layers {
  pic: Ctx;
  /** Only the windows with a light on, shown when it is dark. */
  glow: Ctx;
}

/** Empty sheets of w×h scene pixels, each `sharp` canvas pixels large. */
export function sheets(w: number, h: number, sharp: number): Layers {
  const [pic, glow] = [0, 1].map(() => sizedCanvas(w, h, sharp, () => {}).getContext("2d")!);
  return { pic, glow };
}

/** A box that may lie between pixels. */
export function box(g: Ctx, x: number, y: number, w: number, h: number, color: string | CanvasGradient): void {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

/** A box whose colour runs from the first at the top (or the left) to the last. */
export function fade(g: Ctx, r: Rect, colors: string[], sideways = false): void {
  const run = sideways ? g.createLinearGradient(r.x, 0, r.x + r.w, 0) : g.createLinearGradient(0, r.y, 0, r.y + r.h);
  colors.forEach((c, i) => run.addColorStop(i / Math.max(1, colors.length - 1), c));
  box(g, r.x, r.y, r.w, r.h, run);
}

/** Puts a picture with its top left corner at x, y. */
export function put(g: Ctx, img: HTMLCanvasElement, x: number, y: number): void {
  g.drawImage(img, x, y, widthOf(img), heightOf(img));
}

/** Stands a picture with the middle of its foot at x, y: it hides the lights behind it and brings its own. */
export function stand({ pic, glow }: Layers, img: HTMLCanvasElement, x: number, y: number): void {
  const [left, top] = [x - widthOf(img) / 2, y - heightOf(img)];
  put(pic, img, left, top);
  glow.globalCompositeOperation = "destination-out";
  put(glow, img, left, top);
  glow.globalCompositeOperation = "source-over";
  const lit = lightsOf(img);
  if (lit) put(glow, lit, left, top);
}

/** A soft shadow on the ground under something `w` wide that stands at x, y. */
export function shade(g: Ctx, x: number, y: number, w: number, color = "rgba(50,30,20,0.24)"): void {
  g.fillStyle = color;
  for (const [grow, thick] of [[2, 3.6], [0, 2.4]]) {
    g.beginPath();
    g.ellipse(x + 1, y - 0.4, (w + grow) / 2, thick / 2, 0, 0, Math.PI * 2);
    g.globalAlpha = 0.6;
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Runs `draw` with everything outside of `r` left untouched. */
export function within(g: Ctx, r: Rect, draw: () => void): void {
  g.save();
  g.beginPath();
  g.rect(r.x, r.y, r.w, r.h);
  g.clip();
  draw();
  g.restore();
}

/** Ground or carpet: one colour with small flecks of another, never two alike side by side. */
export function flecked(g: Ctx, r: Rect, base: string, fleck: string, many: number): void {
  box(g, r.x, r.y, r.w, r.h, base);
  within(g, r, () => {
    g.fillStyle = fleck;
    g.beginPath();
    const count = Math.round(r.w * r.h * many);
    for (let i = 0; i < count; i++) {
      const [x, y, size] = [r.x + ((i * 0.618034 + r.x * 0.01) % 1) * r.w, r.y + ((i * 0.754878 + 0.3) % 1) * r.h, 0.25 + ((i * 7) % 5) * 0.09];
      g.moveTo(x + size * 1.5, y);
      g.ellipse(x, y, size * 1.5, size, 0, 0, Math.PI * 2);
    }
    g.fill();
  });
}

/** Grass by season; white under snow. */
export function grass(season: string, snow: boolean): [string, string] {
  if (snow) return ["#eef3f7", "#d5e0ea"];
  if (season === "秋") return ["#b3b45c", "#9b9e4c"];
  if (season === "冬") return ["#b3b083", "#9e9b72"];
  return season === "夏" ? ["#7dbb52", "#66a544"] : ["#93ca66", "#7db556"];
}
