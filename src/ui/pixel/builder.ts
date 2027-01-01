/**
 * Draws the things people built, from plain boxes and a few smooth shapes, at the scene's full
 * resolution. The outline follows by itself, and so does a second picture that holds only the
 * windows with a light on: whatever is painted over a pane hides its light as well.
 */
import { sizedCanvas } from "./art";

type G = CanvasRenderingContext2D;

/** Canvas pixels to one scene pixel, the same as in the finished scene. */
const SHARP = 8;
const EDGE = 0.75;

export interface Pen {
  /** A box, as in Paint, but it may lie between pixels. */
  (x: number, y: number, w: number, h: number, color: string): void;
  /** A box with round corners. */
  round: (x: number, y: number, w: number, h: number, r: number, color: string) => void;
  /** A box whose colour runs from the first at the top to the last at the bottom. */
  fade: (x: number, y: number, w: number, h: number, colors: string[]) => void;
  shape: (points: [number, number][], color: string) => void;
  disc: (x: number, y: number, r: number, color: string) => void;
  oval: (x: number, y: number, rx: number, ry: number, color: string) => void;
  /** A line with round ends through the points. */
  line: (points: [number, number][], width: number, color: string) => void;
  /** A window pane. Some are lit in the evening, always the same ones. */
  pane: (x: number, y: number, w: number, h: number) => void;
  /** A small round light, on every evening. */
  glow: (x: number, y: number, r: number, color: string) => void;
}

const lights = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** The lit windows of a building, in a picture of the same size. */
export const lightsOf = (picture: HTMLCanvasElement): HTMLCanvasElement | undefined => lights.get(picture);

/** Keeps the lit windows of a picture that was made elsewhere. */
export const lightUp = (picture: HTMLCanvasElement, lit: HTMLCanvasElement): void => void lights.set(picture, lit);

/** Whether someone is in, by where the window is. */
export const isLit = (x: number, y: number): boolean => (Math.floor(x / 5) * 7 + Math.floor(y / 5) * 5) % 3 !== 0;

/** A pane of glass: a thin frame, the sky in it, and a slanted shine. */
function glass(g: G, x: number, y: number, w: number, h: number, [top, bottom, shine]: [string, string, string]): void {
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = shine;
  g.beginPath();
  g.moveTo(x + w * 0.2, y);
  g.lineTo(x + w * 0.55, y);
  g.lineTo(x + w * 0.55 - h * 0.6, y + h);
  g.lineTo(x + w * 0.2 - h * 0.6, y + h);
  g.fill();
  g.restore();
}

/** Paints something of w×h scene pixels, with a one-pixel margin that holds its outline. Without one, the colours stay as given. */
export function built(w: number, h: number, draw: (px: Pen) => void, outline = true): HTMLCanvasElement {
  const plain = sizedCanvas(w + 2, h + 2, SHARP, () => {});
  const lit = sizedCanvas(w + 2, h + 2, SHARP, () => {});
  const [g, l] = [plain.getContext("2d")!, lit.getContext("2d")!];
  for (const c of [g, l]) c.translate(1, 1);
  const both = (color: string | CanvasGradient, path: (c: G) => void) => {
    l.globalCompositeOperation = "destination-out";
    for (const c of [g, l]) {
      c.fillStyle = c === l ? "#000000" : color;
      c.beginPath();
      path(c);
      c.fill();
    }
    l.globalCompositeOperation = "source-over";
  };
  const px = ((x, y, ww, hh, color) => both(color, (c) => c.rect(x, y, ww, hh))) as Pen;
  px.round = (x, y, ww, hh, r, color) => both(color, (c) => c.roundRect(x, y, ww, hh, r));
  px.fade = (x, y, ww, hh, colors) => {
    const run = g.createLinearGradient(0, y, 0, y + hh);
    colors.forEach((c, i) => run.addColorStop(i / Math.max(1, colors.length - 1), c));
    both(run, (c) => c.rect(x, y, ww, hh));
  };
  px.shape = (points, color) => both(color, (c) => points.forEach(([x, y]) => c.lineTo(x, y)));
  px.disc = (x, y, r, color) => both(color, (c) => c.arc(x, y, r, 0, Math.PI * 2));
  px.oval = (x, y, rx, ry, color) => both(color, (c) => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2));
  px.line = (points, width, color) => {
    l.globalCompositeOperation = "destination-out";
    for (const c of [g, l]) {
      c.strokeStyle = c === l ? "#000000" : color;
      c.lineWidth = width;
      c.lineCap = c.lineJoin = "round";
      c.beginPath();
      points.forEach(([x, y]) => c.lineTo(x, y));
      c.stroke();
    }
    l.globalCompositeOperation = "source-over";
  };
  px.pane = (x, y, ww, hh) => {
    px(x - 0.35, y - 0.35, ww + 0.7, hh + 0.7, "rgba(52,44,40,0.55)");
    glass(g, x, y, ww, hh, ["#86bfe4", "#bfe2f6", "rgba(255,255,255,0.5)"]);
    if (isLit(x, y)) glass(l, x, y, ww, hh, ["#ffe6a0", "#ffc65c", "rgba(255,250,225,0.45)"]);
  };
  px.glow = (x, y, r, color) => {
    px.disc(x, y, r, color);
    l.fillStyle = color;
    l.beginPath();
    l.arc(x, y, r, 0, Math.PI * 2);
    l.fill();
  };
  draw(px);
  if (!outline) return plain;
  // Light from above: the picture is a little brighter at the top than at the foot.
  const shade = g.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(255,255,255,0.14)");
  shade.addColorStop(0.45, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(50,25,30,0.16)");
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  const out = sizedCanvas(w + 2, h + 2, SHARP, (o) => {
    // The outline: the picture itself, spread outwards and darkened.
    for (let i = 0; i < 16; i++) o.drawImage(plain, Math.cos((i / 8) * Math.PI) * EDGE, Math.sin((i / 8) * Math.PI) * EDGE, w + 2, h + 2);
    o.globalCompositeOperation = "source-atop";
    o.fillStyle = "rgba(20,14,14,0.74)";
    o.fillRect(0, 0, w + 2, h + 2);
    o.globalCompositeOperation = "source-over";
    o.drawImage(plain, 0, 0, w + 2, h + 2);
  });
  lights.set(out, lit);
  return out;
}
