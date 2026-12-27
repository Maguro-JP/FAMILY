/** Neighbours, their dogs and birds: life in the town that is only for show and never part of the world's rules. */
import { Container, Sprite, type Texture } from "pixi.js";
import type { Look, World } from "../../sim/types";
import { dayPhase } from "../layout";
import { seasonOf } from "../../sim/lifecycle";
import { heightOf, tone } from "./art";
import { browOf, neckOf } from "./people";
import { scarfOf, wrap } from "./scarf";
import { HAT_ANCHOR, hatsOut, putOn, strawHat, wearsHat } from "./strawhat";
import { built } from "./builder";
import { framesFor, type CharacterFrames, type Person } from "./characters";
import { VIEW_W } from "./scenery";
import { overcast, townLight } from "./sky";
import { tex } from "./textures";

type Weather = World["weather"];

const person = (age: number, sex: Person["sex"], look: Look, role: Person["role"] = "母"): Person => ({
  age, sex, look, role, sickDays: 0, action: "idle", feelings: { joy: 50, sorrow: 0, worry: 0 },
});
/** Quiet colours, so the family stays the brightest thing in the street. */
const NEIGHBOURS: Person[] = [
  person(35, "female", { skin: "#f1c9a5", hair: "#5a3b2e", hairStyle: "bob", outfit: "#8a9a86", accent: "#f4f0ea" }),
  person(44, "male", { skin: "#e9b98c", hair: "#1f1f1f", hairStyle: "short", outfit: "#5c6673", accent: "#c9d3dc" }),
  person(72, "female", { skin: "#f6d7bc", hair: "#6e5a3a", hairStyle: "bun", outfit: "#a08794", accent: "#e6d8bd" }),
  person(26, "male", { skin: "#d9a273", hair: "#3b2a1f", hairStyle: "spiky", outfit: "#a98f6b", accent: "#ffffff" }),
  person(68, "male", { skin: "#f1c9a5", hair: "#6e5a3a", hairStyle: "short", outfit: "#7f8a6a", accent: "#e6d8bd" }),
  person(24, "female", { skin: "#e9b98c", hair: "#8e3b46", hairStyle: "long", outfit: "#7f93a8", accent: "#ffffff" }),
];
const PUPILS: Person[] = [
  person(10, "male", { skin: "#f1c9a5", hair: "#1f1f1f", hairStyle: "short", outfit: "#66789a", accent: "#f2c14e" }),
  person(9, "female", { skin: "#f6d7bc", hair: "#5a3b2e", hairStyle: "bob", outfit: "#a87878", accent: "#f2c14e" }),
];
const DOG = person(4, "male", { skin: "#ffffff", hair: "#c9a06a", hairStyle: "short", outfit: "#ffffff", accent: "#4a90c2" }, "犬");
export const UMBRELLAS = ["#c9584a", "#5a7f9c", "#8a9a5a", "#e0b45c"];

const umbrella = (color: string) =>
  built(19, 15, (px) => {
    px.line([[16.4, 6], [16.4, 14], [15.6, 14.8], [14.8, 14]], 0.7, "#3b4048");
    px.round(9.1, -0.4, 0.8, 2, 0.4, "#3b4048");
    const rim: [number, number][] = [];
    for (let i = 0; i <= 20; i++) rim.push([9.5 - Math.cos((i / 20) * Math.PI) * 9.5, 7 - Math.sin((i / 20) * Math.PI) * 6.4]);
    for (const x of [15.8, 12.7, 9.5, 6.3, 3.2]) rim.push([x, 6], [x - 1.6, 6.9]);
    px.shape(rim, color);
    px.shape([[9.5, 0.7], [6.6, 1.6], [4.2, 4], [3.2, 6], [6.3, 6], [7.2, 3.4]], tone(color, -0.25));
    for (const x of [3.2, 6.3, 12.7, 15.8]) px.line([[9.5, 0.8], [(9.5 + x * 2) / 3, 2.7], [x, 6]], 0.25, tone(color, 0.22));
  });
const bird = (up: boolean, color: string) =>
  built(7, 3, (px) => {
    const [mid, tip] = up ? [0.4, 0.2] : [1, 2.6];
    px.line([[0.2, tip], [1.8, mid], [3.5, 1.7], [5.2, mid], [6.8, tip]], 0.7, color);
    px.oval(3.5, 1.7, 0.9, 0.55, color);
  }, false);

/** What someone wears and carries for the weather. */
function dress(body: Container, sprite: Sprite, who: Person, wet: boolean, cold: boolean, sunny: boolean): void {
  const neck = cold ? neckOf(who) : null;
  if (neck) {
    const scarf = new Sprite(tex(scarfOf(`${who.look.outfit}${who.look.hair}`)));
    scarf.anchor.set(0.5, 0);
    wrap(scarf, neck, sprite);
    body.addChild(scarf);
  }
  const brow = sunny && wearsHat(who.age) ? browOf(who) : null;
  if (brow) {
    const hat = new Sprite(tex(strawHat(`${who.look.outfit}${who.look.hair}`)));
    hat.anchor.set(0.5, HAT_ANCHOR);
    putOn(hat, brow, sprite);
    body.addChild(hat);
  }
  if (wet) {
    const s = new Sprite(tex(umbrellaOf(Math.floor(Math.random() * UMBRELLAS.length))));
    s.anchor.set(0.5, 1);
    s.scale.x = sprite.scale.x;
    s.position.set(0, -heightOf(framesFor(who).walk[0]) + 13);
    body.addChild(s);
  }
}

/** How many neighbours are out at that hour. */
export function neighboursOut(hour: number, weather: Weather): number {
  if (weather === "台風" || hour < 6 || hour >= 23) return 0;
  const usual = hour < 9 || (hour >= 15 && hour < 19) ? 5 : hour < 15 ? 3 : 1;
  return weather === "晴れ" || weather === "くもり" ? usual : Math.ceil(usual / 2);
}

interface Walker {
  who: Person;
  body: Container;
  legs: { s: Sprite; frames: CharacterFrames; hop: number }[];
  v: number;
  clock: number;
  /** Where they stop to look at the shop window, and for how much longer. */
  stopAt: number | null;
  pause: number;
}
/** Someone of the family who has arrived at the friend's house. */
export interface Guest { x: number; y: number; age: number }
/** The friend who comes out of the house to chat. */
interface Host { who: Person; body: Container; s: Sprite; frames: CharacterFrames; clock: number; doorX: number; facing: 1 | -1; wet: boolean }

/** How far apart people stand when they chat in the street. */
const CHAT_GAP = 17;
const HOST_SPEED = 16;
/** One speaks this long, then the other. */
const TURN = 2.2;

/** Beside the guests, on the right if there is room before `edge`, otherwise on the left. */
export function besideGuests(guests: Guest[], edge: number): number {
  const xs = guests.map((g) => g.x);
  const right = Math.max(...xs) + CHAT_GAP;
  return right <= edge ? right : Math.min(...xs) - CHAT_GAP;
}

/** A friend of about the same age, but nobody who is out in the street at the moment. */
function friendFor(age: number, busy: Person[]): Person {
  const pool = (age < 15 ? PUPILS : NEIGHBOURS).filter((p) => !busy.includes(p));
  const list = pool.length ? pool : age < 15 ? PUPILS : NEIGHBOURS;
  return list.reduce((best, p) => (Math.abs(p.age - age) < Math.abs(best.age - age) ? p : best));
}

interface Bird { s: Sprite; v: number; frames: Texture[]; clock: number }

export class TownLife {
  private walkers: Walker[] = [];
  private birds: Bird[] = [];
  private nextWalker = 0;
  private nextBirds = 6;
  private clock = 0;
  private wet = false;
  private host: Host | null = null;

  /** `street` is the depth-sorted layer people are in; `sky` lies behind the buildings. */
  constructor(private street: Container, private sky: Container) {}

  step(dt: number, world: World, walkY: number, shopX: number): void {
    this.clock += dt;
    const hour = Math.floor((world.minutes % 1440) / 60);
    const phase = dayPhase(world.minutes);
    const wet = ["雨", "雪", "台風"].includes(world.weather);
    if (wet !== this.wet) this.nextWalker = this.clock; // people with, or without, umbrellas come soon
    this.wet = wet;
    if (this.walkers.length < neighboursOut(hour, world.weather) && this.clock >= this.nextWalker) {
      this.nextWalker = this.clock + 2 + Math.random() * 4;
      this.addWalker(hour, wet, walkY, shopX, seasonOf(world.minutes) === "冬", hatsOut(world));
    }
    const light = townLight(phase, world.weather);
    this.walkers = this.walkers.filter((w) => {
      w.clock += dt;
      if (w.stopAt !== null && (w.stopAt - w.body.x) * w.v <= 0) {
        w.stopAt = null;
        w.pause = 2 + Math.random() * 2;
      }
      w.pause = Math.max(0, w.pause - dt);
      if (!w.pause) w.body.x += w.v * dt;
      for (const { s, frames, hop } of w.legs) {
        s.texture = tex(w.pause ? (frames.back[0] ?? frames.front[0]) : frames.walk[Math.floor(w.clock * 7 + hop) % frames.walk.length]);
      }
      for (const c of w.body.children) (c as Sprite).tint = light;
      if (w.body.x > -40 && w.body.x < VIEW_W + 40) return true;
      w.body.destroy({ children: true });
      return false;
    });

    if (this.clock > this.nextBirds) {
      this.nextBirds = this.clock + 18 + Math.random() * 22;
      if (phase !== "night" && (!overcast(world.weather) || world.weather === "くもり")) this.addBirds(world.home.area === "海辺の町" ? "#ffffff" : "#4b5560");
    }
    this.birds = this.birds.filter((b) => {
      b.clock += dt;
      b.s.x += b.v * dt;
      b.s.texture = b.frames[Math.floor(b.clock * 5) % 2];
      if (b.s.x > -30 && b.s.x < VIEW_W + 30) return true;
      b.s.destroy();
      return false;
    });
  }

  /** The friend comes out while there are guests, and goes back in after them. Returns whom the guests look at. */
  receive(dt: number, world: World, guests: Guest[], place: { x: number; w: number }): { x: number; speaking: boolean } | null {
    const wet = ["雨", "雪"].includes(world.weather);
    if (!this.host) {
      if (!guests.length || world.weather === "台風") return null;
      const who = friendFor(guests[0].age, this.walkers.map((w) => w.who));
      const frames = framesFor(who);
      const s = new Sprite(tex(frames.walk[0]));
      s.anchor.set(0.5, 1);
      const body = new Container();
      body.addChild(s);
      body.alpha = 0;
      const doorX = place.x + place.w / 2;
      body.position.set(doorX, guests[0].y - 4);
      this.street.addChild(body);
      this.host = { who, body, s, frames, clock: 0, doorX, facing: 1, wet };
      dress(body, s, who, wet, seasonOf(world.minutes) === "冬", hatsOut(world));
    }
    const h = this.host;
    h.clock += dt;
    if (wet !== h.wet) {
      // It has begun or stopped raining.
      h.wet = wet;
      for (const c of h.body.removeChildren().slice(1)) c.destroy();
      h.body.addChild(h.s);
      dress(h.body, h.s, h.who, wet, seasonOf(world.minutes) === "冬", hatsOut(world));
    }
    const goal = guests.length ? besideGuests(guests, place.x + place.w - 6) : h.doorX;
    const dx = goal - h.body.x;
    const arrived = Math.abs(dx) <= HOST_SPEED * dt;
    h.body.x = arrived ? goal : h.body.x + Math.sign(dx) * HOST_SPEED * dt;
    if (guests.length) h.body.y += Math.sign(guests[0].y - h.body.y) * Math.min(Math.abs(guests[0].y - h.body.y), 8 * dt);
    h.body.zIndex = h.body.y - 0.2;
    const leaving = !guests.length && arrived;
    h.body.alpha = Math.max(0, Math.min(1, h.body.alpha + (leaving ? -dt : dt) * 2.5));
    if (leaving && h.body.alpha === 0) {
      h.body.destroy({ children: true });
      this.host = null;
      return null;
    }
    const speaking = Math.floor(h.clock / TURN) % 2 === 0;
    if (!arrived) h.facing = dx < 0 ? -1 : 1;
    else if (guests.length) h.facing = guests[0].x < h.body.x ? -1 : 1;
    const { walk, talk, walkUp } = h.frames;
    h.s.texture = tex(!arrived ? walk[Math.floor(h.clock * 7) % walk.length] : leaving ? walkUp[0] : talk[speaking ? Math.floor(h.clock * 6) % 2 : h.clock % 1.7 < 0.25 ? 2 : 1]);
    h.s.scale.x = h.facing;
    const light = townLight(dayPhase(world.minutes), world.weather);
    for (const c of h.body.children) (c as Sprite).tint = light;
    return guests.length && arrived ? { x: h.body.x, speaking } : null;
  }

  private addWalker(hour: number, wet: boolean, walkY: number, shopX: number, cold: boolean, sunny: boolean): void {
    const from = (list: Person[]) => list[Math.floor(Math.random() * list.length)];
    const pupils = (hour >= 7 && hour < 9) || (hour >= 15 && hour < 17);
    // Nobody is in the street twice.
    const free = (list: Person[]) => list.filter((p) => p !== this.host?.who && !this.walkers.some((w) => w.who === p));
    const children = pupils ? free(PUPILS) : [];
    const who = children.length && Math.random() < 0.5 ? from(children) : from(free(NEIGHBOURS));
    const right = Math.random() < 0.5;
    const body = new Container();
    const y = walkY - (right ? 3 : 0); // two files, so they pass each other
    body.position.set(right ? -14 : VIEW_W + 14, y);
    body.zIndex = y - 0.5;
    const add = (frames: CharacterFrames, x: number, hop: number) => {
      const s = new Sprite(tex(frames.walk[0]));
      s.anchor.set(0.5, 1);
      s.scale.x = right ? 1 : -1;
      s.position.set(x, 1);
      body.addChild(s);
      return { s, frames, hop };
    };
    const frames = framesFor(who);
    const legs = [add(frames, 0, 0)];
    const dog = !wet && !PUPILS.includes(who) && Math.random() < 0.3;
    if (dog) legs.push(add(framesFor(DOG), right ? 17 : -17, 2));
    dress(body, legs[0].s, who, wet, cold, sunny);
    this.street.addChild(body);
    const v = (18 + Math.random() * 9) * (right ? 1 : -1);
    this.walkers.push({ who, body, legs, v, clock: Math.random(), stopAt: !dog && Math.random() < 0.4 ? shopX + Math.random() * 20 - 10 : null, pause: 0 });
  }

  private addBirds(color: string): void {
    const frames = [tex(birdOf(true, color)), tex(birdOf(false, color))];
    const right = Math.random() < 0.5;
    const y = 12 + Math.random() * 16;
    for (let i = 0; i < 3; i++) {
      const s = new Sprite(frames[0]);
      s.position.set((right ? -8 : VIEW_W + 8) + (right ? -1 : 1) * i * 9, y + (i % 2 ? 4 : 0) + i);
      this.sky.addChild(s);
      this.birds.push({ s, v: right ? 26 : -26, frames, clock: i * 0.13 });
    }
  }
}

const drawn = new Map<string, HTMLCanvasElement>();
function once(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
  const canvas = drawn.get(key) ?? make();
  drawn.set(key, canvas);
  return canvas;
}
export const umbrellaOf = (n: number) => once(`umbrella${n}`, () => umbrella(UMBRELLAS[n]));
const birdOf = (up: boolean, color: string) => once(`bird${up}${color}`, () => bird(up, color));
