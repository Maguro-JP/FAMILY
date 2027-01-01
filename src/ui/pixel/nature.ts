/**
 * What lies outdoors behind everything else, drawn with smooth shapes to sit beside the
 * illustrations: hills, hedges, lawns, clouds, the sun and the moon.
 */
import { fineCanvas, tone } from "./art";

type G = CanvasRenderingContext2D;
/** The same "random" number for the same n, so a picture never changes between two paintings. */
const chance = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

function disc(g: G, x: number, y: number, r: number): void {
  g.moveTo(x + r, y);
  g.arc(x, y, r, 0, Math.PI * 2);
}

/** Overlapping round tufts as one shape: a thin dark edge, then the filling. */
function tufts(g: G, puffs: [number, number, number][], fill: string | CanvasGradient, edge: string): void {
  for (const [more, style] of [[0.55, edge], [0, fill]] as const) {
    g.fillStyle = style;
    g.beginPath();
    for (const [x, y, r] of puffs) disc(g, x, y, r + more);
    g.fill();
  }
}

/** Hills along the whole width: `top` gives their height at x. `woods` lets round treetops stand along the ridge. */
export function hills(g: G, width: number, ground: number, top: (x: number) => number, color: string, woods = false): void {
  let highest = 0;
  for (let x = 0; x <= width; x += 4) highest = Math.max(highest, top(x));
  const shade = g.createLinearGradient(0, ground - highest - 3, 0, ground);
  shade.addColorStop(0, tone(color, 0.06));
  shade.addColorStop(1, tone(color, -0.28));
  g.fillStyle = shade;
  g.beginPath();
  g.moveTo(0, ground);
  for (let x = 0; x <= width; x += 1) g.lineTo(x, ground - top(x));
  g.lineTo(width, ground);
  g.fill();
  if (!woods) return;
  g.beginPath();
  for (let x = 0, i = 0; x < width + 4; i++) {
    const r = 2.2 + chance(i) * 2.2;
    disc(g, x, ground - top(x) + r * 0.35, r);
    x += r * 1.35;
  }
  g.fill();
  // rows of treetops further down the slope
  for (let row = 0; row < 3; row++)
    for (let x = row * 4, i = row * 50; x < width; i++) {
      const y = ground - top(x) + 5 + row * 5 + chance(i) * 2;
      const r = 2 + chance(i + 9) * 1.4;
      if (y < ground - 2) {
        g.strokeStyle = tone(color, -0.22);
        g.globalAlpha = 0.6;
        g.lineWidth = 0.6;
        g.beginPath();
        g.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
        g.globalAlpha = 1;
      }
      x += r * 2.4 + chance(i + 3) * 5;
    }
}

/** A clipped hedge from x to x+w, its bushy top at y. */
export function hedge(g: G, x: number, y: number, w: number, h: number, color: string): void {
  g.save();
  g.beginPath();
  g.rect(x, y - 6, w, h + 6);
  g.clip();
  const puffs: [number, number, number][] = [];
  for (let at = 0, i = 0; at < w + 4; at += 4.6, i++) puffs.push([x + at, y + 3 + chance(i) * 1.2, 3.4 + chance(i + 5) * 0.9]);
  const shade = g.createLinearGradient(0, y - 1, 0, y + h);
  shade.addColorStop(0, tone(color, -0.2));
  shade.addColorStop(1, tone(color, 0.22));
  tufts(g, puffs, shade, tone(color, 0.4));
  g.fillStyle = shade;
  g.fillRect(x, y + 3, w, h);
  g.restore();
}

/** A lawn with a soft light, tufts of grass and, in the warm seasons, small flowers. */
export function lawn(g: G, x: number, y: number, w: number, h: number, [light, dark]: [string, string], season: string, snow: boolean): void {
  const shade = g.createLinearGradient(0, y, 0, y + h);
  shade.addColorStop(0, tone(dark, 0.05));
  shade.addColorStop(Math.min(0.4, 6 / h), light);
  shade.addColorStop(1, tone(light, snow ? 0.04 : -0.1));
  g.fillStyle = shade;
  g.fillRect(x, y, w, h);
  g.lineCap = "round";
  for (let i = 0; i < (w * h) / 85; i++) {
    const [bx, by] = [x + 2 + chance(i + x) * (w - 4), y + 3 + chance(i * 7 + 3) * (h - 4)];
    g.lineWidth = 0.5;
    g.strokeStyle = i % 3 ? tone(dark, snow ? 0.05 : 0.12) : tone(light, -0.35);
    g.beginPath();
    for (const lean of [-0.9, 0, 0.9]) {
      g.moveTo(bx + lean * 0.4, by);
      g.quadraticCurveTo(bx + lean * 0.5, by - 1, bx + lean, by - (lean ? 1.5 : 2.1));
    }
    if (!snow || i % 4 === 0) g.stroke();
    if (snow || season === "冬" || season === "秋" || i % 6) continue;
    g.fillStyle = ["#ffffff", "#ffe27a", "#f7b6cb"][i % 3];
    g.beginPath();
    disc(g, bx + 2, by - 1, 0.6);
    g.fill();
  }
}

/** Clouds of three shapes, white with a cool underside; the scene tints them for the hour and weather. */
export const clouds = (): HTMLCanvasElement[] =>
  [
    [[7, 9, 4], [13, 7, 5.5], [20, 6, 5], [26, 8.5, 4.2], [31, 10, 2.8]],
    [[6, 9.6, 3], [11, 8, 4.4], [17, 8.6, 3.8], [22, 10, 2.6]],
    [[6, 10, 2.8], [12, 7.6, 4.6], [18.5, 5.6, 5.2], [25, 7.4, 4.8], [31, 9, 3.8], [36, 10.4, 2.4]],
  ].map((puffs) =>
    fineCanvas(Math.max(...puffs.map(([x, , r]) => x + r)) + 2, 15, (g) => {
      const right = Math.max(...puffs.map(([x, , r]) => x + r));
      g.beginPath();
      for (const [x, y, r] of puffs) disc(g, x, y, r);
      g.roundRect(3, 9, right - 3, 4, 2);
      g.save();
      g.clip();
      const shade = g.createLinearGradient(0, 1, 0, 13);
      shade.addColorStop(0, "#ffffff");
      shade.addColorStop(0.55, "#fbfdff");
      shade.addColorStop(1, "#cfdfec");
      g.fillStyle = shade;
      g.fillRect(0, 0, right + 2, 15);
      // each puff catches the light on its own
      for (const [x, y, r] of puffs) {
        const light = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
        light.addColorStop(0, "rgba(255,255,255,0.95)");
        light.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = light;
        g.beginPath();
        disc(g, x, y, r);
        g.fill();
      }
      g.restore();
    }),
  );

/** A disc of light with a glow around it; `r` is the disc, the picture is three times as wide. */
function glowing(r: number, glow: string, draw: (g: G, c: number) => void): HTMLCanvasElement {
  const size = r * 6;
  return fineCanvas(size, size, (g) => {
    const c = size / 2;
    const halo = g.createRadialGradient(c, c, r * 0.8, c, c, c);
    halo.addColorStop(0, `${glow}99`);
    halo.addColorStop(0.35, `${glow}38`);
    halo.addColorStop(1, `${glow}00`);
    g.fillStyle = halo;
    g.fillRect(0, 0, size, size);
    draw(g, c);
  });
}

export const sun = (): HTMLCanvasElement =>
  glowing(5, "#ffd76a", (g, c) => {
    const face = g.createRadialGradient(c - 1.5, c - 1.5, 0.5, c, c, 5);
    face.addColorStop(0, "#fff6cf");
    face.addColorStop(0.6, "#ffd257");
    face.addColorStop(1, "#ffb63d");
    g.fillStyle = face;
    g.beginPath();
    disc(g, c, c, 5);
    g.fill();
  });

export const moon = (): HTMLCanvasElement =>
  glowing(4.5, "#e8ecff", (g, c) => {
    const face = g.createRadialGradient(c - 1.4, c - 1.4, 0.5, c, c, 4.5);
    face.addColorStop(0, "#fffdf0");
    face.addColorStop(1, "#e6ddb4");
    g.fillStyle = face;
    g.beginPath();
    disc(g, c, c, 4.5);
    g.fill();
    g.fillStyle = "rgba(178,166,120,0.35)";
    for (const [x, y, r] of [[1.4, -1.2, 1], [-1.3, 1.3, 1.2], [1.6, 1.9, 0.7], [-2, -1.4, 0.6]]) {
      g.beginPath();
      disc(g, c + x, c + y, r);
      g.fill();
    }
  });

export const star = (): HTMLCanvasElement =>
  fineCanvas(3, 3, (g) => {
    const light = g.createRadialGradient(1.5, 1.5, 0, 1.5, 1.5, 1.5);
    light.addColorStop(0, "#ffffff");
    light.addColorStop(0.3, "rgba(255,255,255,0.9)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = light;
    g.fillRect(0, 0, 3, 3);
  });
