/** What the weather does in front of the town and the garden: rain, snow, a typhoon, heat. */
import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { World } from "../../sim/types";
import { built, type Pen } from "./builder";
import { VIEW_W, type Rect } from "./scenery";
import { tex } from "./textures";

type Weather = World["weather"];
interface Drop { s: Sprite; region: Rect; vx: number; vy: number }
interface Splash { s: Sprite; ground: Rect; left: number }

const image = (w: number, h: number, draw: (px: Pen) => void) => {
  let made: Texture | null = null;
  return () => (made ??= tex(built(w, h, draw, false)));
};
const flake = image(2, 2, (px) => px.disc(1, 1, 1, "#ffffff"));
const smallFlake = image(1, 1, (px) => px.disc(0.5, 0.5, 0.55, "#ffffff"));
const nearRain = image(2, 6, (px) => px.line([[0.4, 0.3], [1.6, 5.7]], 0.6, "#cfe4f6"));
const farRain = image(1, 4, (px) => px.line([[0.3, 0.3], [0.7, 3.7]], 0.5, "#8fb0cc"));
const gust = image(9, 3, (px) => px.line([[0.4, 0.4], [8.6, 2.6]], 0.6, "#d5e2ec"));
const splash = image(5, 2, (px) => { px.line([[0.4, 0.3], [1.4, 1.6], [3.6, 1.6], [4.6, 0.3]], 0.5, "#e4f1fb"); });
const leaf = image(3, 2, (px) => { px.shape([[0, 0.8], [1.2, 0], [3, 1.4], [1.4, 1.9]], "#6fa53a"); px.line([[0.2, 0.8], [2.8, 1.4]], 0.2, "#4c7a2a"); });
const paper = image(4, 3, (px) => { px.shape([[0, 0.4], [3, 0], [4, 2.4], [1, 3]], "#ffffff"); px.shape([[1, 3], [0.7, 2.1], [3.7, 1.6], [4, 2.4]], "#cfd8df"); });
const shimmer = image(VIEW_W + 8, 1, (px) => { for (let x = 0; x < VIEW_W + 8; x += 7) px(x, 0, 4, 1, "#ffffff"); });

/** How each falling thing moves: across and down in pixels a second. */
const FALL: Partial<Record<Weather, { image: () => Texture; count: number; vx: number; vy: number; alpha: number }[]>> = {
  雨: [
    { image: farRain, count: 90, vx: 22, vy: 130, alpha: 0.55 },
    { image: nearRain, count: 110, vx: 60, vy: 210, alpha: 0.8 },
  ],
  雪: [
    { image: smallFlake, count: 70, vx: 3, vy: 10, alpha: 0.8 },
    { image: flake, count: 80, vx: 5, vy: 17, alpha: 0.95 },
  ],
  台風: [
    { image: nearRain, count: 80, vx: 130, vy: 230, alpha: 0.6 },
    { image: gust, count: 150, vx: 330, vy: 120, alpha: 0.7 },
    { image: leaf, count: 9, vx: 190, vy: 26, alpha: 1 },
    { image: paper, count: 3, vx: 150, vy: 14, alpha: 1 },
  ],
};

export class WeatherLayer {
  readonly view = new Container();
  private drops: Drop[] = [];
  private splashes: Splash[] = [];
  private haze: Sprite[] = [];
  private flash = new Graphics();
  private flashIn = Infinity;
  private clock = 0;
  private key = "";
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** `street` runs from the top of the sky to the kerb; `road` and the garden take the splashes. */
  sync(weather: Weather, street: Rect, road: Rect, garden: Rect | null): void {
    const key = `${weather}|${JSON.stringify([street, road, garden])}`;
    if (key === this.key) return;
    this.key = key;
    this.view.removeChildren();
    for (const d of [...this.drops, ...this.splashes]) d.s.destroy();
    for (const s of this.haze) s.destroy();
    [this.drops, this.splashes, this.haze] = [[], [], []];
    this.flashIn = Infinity;

    for (const kind of FALL[weather] ?? [])
      for (let i = 0; i < kind.count; i++) {
        const region = garden && i % 4 === 3 ? garden : street;
        const s = this.add(kind.image(), region.x + Math.random() * region.w, region.y + Math.random() * region.h, kind.alpha);
        // Nothing falls in step: each is a little faster or slower.
        const pace = 0.85 + Math.random() * 0.3;
        this.drops.push({ s, region, vx: kind.vx * pace, vy: kind.vy * pace });
      }
    if (weather === "雨" || weather === "台風") {
      for (let i = 0; i < 26; i++) {
        const ground = garden && i % 3 === 2 ? { ...garden, y: garden.y + garden.h * 0.5, h: garden.h * 0.45 } : road;
        this.splashes.push({ s: this.add(splash(), 0, 0, 0), ground, left: Math.random() * 0.4 });
      }
    }
    if (weather === "猛暑") for (let i = 0; i < 6; i++) this.haze.push(this.add(shimmer(), -4, road.y + road.h - 4 - i * 3, 0.3 - i * 0.035));
    if (weather === "台風" && !this.calm) {
      this.flash.clear().rect(street.x, street.y, street.w, street.h).fill(0xffffff);
      this.flash.alpha = 0;
      this.view.addChild(this.flash);
      this.flashIn = 5 + Math.random() * 6;
    }
  }

  step(dt: number): void {
    this.clock += dt;
    for (const d of this.drops) {
      d.s.x += d.vx * dt;
      d.s.y += d.vy * dt;
      const { x, y, w, h } = d.region;
      if (d.s.y > y + h - d.s.height) d.s.position.set(x + Math.random() * w, y);
      if (d.s.x > x + w - d.s.width) d.s.x = x;
    }
    for (const p of this.splashes) {
      p.left -= dt;
      p.s.alpha = p.left > 0 && p.left < 0.15 ? 0.85 : 0;
      if (p.left > 0) continue;
      p.left = 0.2 + Math.random() * 0.5;
      p.s.position.set(Math.round(p.ground.x + Math.random() * (p.ground.w - 5)), Math.round(p.ground.y + Math.random() * (p.ground.h - 3)));
    }
    this.haze.forEach((s, i) => (s.x = -4 + Math.round(Math.sin(this.clock * 2.2 + i * 1.3) * 3)));
    this.flash.alpha = Math.max(0, this.flash.alpha - dt * 1.6);
    if ((this.flashIn -= dt) <= 0) {
      // One soft flash, never a flicker.
      this.flash.alpha = 0.32;
      this.flashIn = 8 + Math.random() * 9;
    }
  }

  private add(texture: Texture, x: number, y: number, alpha: number): Sprite {
    const s = new Sprite(texture);
    s.position.set(x, y);
    s.alpha = alpha;
    this.view.addChild(s);
    return s;
  }
}
