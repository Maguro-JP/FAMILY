/**
 * The house-and-town view, drawn with PixiJS.
 * The world (src/sim) stays the source of truth; this class only shows it:
 * people walk to where the rules put them (along the road when they go out),
 * light follows the time of day, and weather falls outside.
 */
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { seasonOf } from "../../sim/lifecycle";
import type { Member, World } from "../../sim/types";
import { isPet } from "../../sim/family";
import { dayOf, placeOf } from "../../sim/world";
import { areasFor, AT_HOME, dayPhase, floorOf, layout, nextDoor, ROAD, VIEW_H, VIEW_W, YARD, type Rect } from "../layout";
import { heightOf, widthOf } from "./art";
import { built } from "./builder";
import { framesFor, type CharacterFrames } from "./characters";
import { loadCast } from "./people";
import { doorTextures, ENTRANCE_ROOM, HOME_ROOMS, type Door } from "./doors";
import { MOOD_EVERY, moodCloud, moodMark, moodSize, type Mood } from "./moods";
import { browOf, neckOf } from "./people";
import { scarfOf, wrap } from "./scarf";
import { HAT_ANCHOR, hatsOut, putOn, strawHat, wearsHat } from "./strawhat";
import { bedding, fanFrame, furnitureIn, PILLOW, mealAt, MEALS, seatFor, snowmanFrame, stoveFrame, tableFrame, TV_PICTURES, tvFrame, type PoseKind, type Seat } from "./furniture";
import { lampsIn, paintLighting } from "./lighting";
import { carImage, heldFor, PARTICLES, stool, type ParticleKind } from "./props";
import { isTown, reroute, type Street, type Waypoint } from "./route";
import { HOME_STYLE } from "./homeStyle";
import { flecked, shade, sheets } from "./layers";
import { doorX, entranceX, FREE_FROM, garden } from "./plan";
import { clockAt, forecourtLights, nextDoorLight, paintForecourt, paintNextDoor, paintRoom, paintShell, paintYard } from "./rooms";
import { loadSet } from "./set";
import { clouds, moon, star, sun } from "./nature";
import { mix, overcast, skyColors, townLight } from "./sky";
import { LAMP_XS, paintBackdrop, paintLamps, paintTown } from "./town";
import { TownLife, UMBRELLAS, umbrellaOf } from "./townlife";
import { ballAt, pairUp } from "./catchball";
import { hasBooks, laughAt, pastimeOf, type Pastime } from "./pastime";
import { STROLL_SPEED, looksAtGoods, strollTo, strolls } from "./stroll";
import { WeatherLayer } from "./weather";
import { aroundFurniture, standAt, type Block, type Floor } from "./floor";
import { forgetTexture, SCENE_SHARP, sceneTexture, tex } from "./textures";

/** Pixels between two people talking in town; at home everyone is drawn larger. */
const TALK_GAP = 19;
const LETTERS_PER_SECOND = 7;
/** Room for the longest room name and its head count, in screen pixels. */
const ROOM_NAME_W = 104;
/** The same letters as the rest of the window. */
const FONT = ["Segoe UI", "Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", "sans-serif"];
const INK = 0x2a211b;
const CLOUD_H = 15;
const FADE_SPEED = 5; // alpha per second
const WALK_SPEED = 46; // view pixels per second
/** Going through a door: a few slow steps into the doorway while fading, and the same coming out. */
const DOOR_DEPTH = 5;
const DOOR_SPEED = 12; // view pixels per second
const DOOR_FADE = 2.4; // alpha per second
const DOOR_NEAR = 14; // the door opens when someone is this close
interface Actor {
  id: string;
  body: Container;
  sprite: Sprite;
  shadow: Sprite;
  label: Text;
  bubble: Container;
  bubbleText: Text;
  bubbleBg: Graphics;
  zz: Text;
  /** Thought cloud, and on its own clock when the present mood began. */
  cloud: Sprite;
  mood?: Mood;
  moodFrom: number;
  x: number;
  y: number;
  path: Waypoint[];
  /** 0..1; people fade out through a door and fade back in on the other side. */
  alpha: number;
  fadingOut: boolean;
  facing: 1 | -1;
  /** Which walking frames to show: along the wall, toward the viewer or away. */
  heading: "walk" | "walkDown" | "walkUp";
  area: string;
  /** The room or town place they are in right now, while `area` is where they are headed. */
  here: string;
  frames: CharacterFrames;
  member: Member;
  clock: number;
  blinkAt: number;
  /** On its own clock: when it finishes saying what is in the bubble. */
  speakUntil: number;
  prop: Sprite;
  umbrella: Sprite;
  scarf: Sprite;
  hat: Sprite;
  stool: Sprite;
  /** A futon of their own for the night, when every bed is taken: what lies under them and what covers them. */
  futon: [Sprite, Sprite];
  /** Pose and depth once the walk is over; null means standing on the floor. */
  seat: Seat | null;
  /** What someone idle has turned to, once they are there. */
  pastime: Pastime;
  /** At work, at school or on the train: once there they go in, and only the name stays outside, at this spot. */
  indoors: { x: number; y: number } | null;
  nextParticle: number;
  /** How far the name has moved up or down, in canvas pixels, to keep clear of a neighbour's. */
  nameShift: number;
  /** How far the name has moved aside, to lie clear of the others. */
  nameAside: number;
}

/** Covers for a night on the floor: everyone has their own. */
const QUILTS = ["#d9694e", "#e3a24a", "#6a9bc7", "#7fa86a", "#a983b5", "#5f979c"];
/** Pictures per second. */
const FRAME_RATE = { tv: 0.9, cook: 6, fan: 14 };
/** Seconds until the television turns to the next programme. */
const PROGRAMME = 24;
type Animated = { sprite: Sprite; frames: { off: Texture; on: Texture[] }; use: "tv" | "cook" | "fan" | "snowman" | "eat" };

/** Whether people in this place are inside the building (or on the train). Work and school empty out at noon. */
function goesIn(place: string, minutes: number): boolean {
  if (place === "away") return true;
  return (place === "office" || place === "school") && Math.floor((minutes % 1440) / 60) !== 12;
}

/** Whether someone is at the friend's house to see them. */
const visits = (a: Actor) => a.area === "cafe" && !a.fadingOut && a.member.action === "friends" && !isPet(a.member);

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

export class FamilyScene {
  private app = new Application();
  private ready = false;
  private world: World | null = null;
  private selectedId: string | null = null;
  private scale = 2;
  private root = new Container();
  private skyLayer = new Container();
  private background = new Sprite();
  private people = new Container();
  private fx = new Container();
  /** What the hour takes from the colours of the home, and the glow of its lamps. */
  private shade = new Sprite();
  private shine = new Sprite();
  private town = new Sprite();
  private townGlow = new Sprite();
  private furniture: Sprite[] = [];
  /** The quilts of the beds that stand in the rooms; they rise and fall with the breath of who sleeps there. */
  private quilts: Sprite[] = [];
  private floors = new Map<string, Floor>();
  private resized = new ResizeObserver(() => {
    // Also while the world is paused and no update comes.
    this.app.resize();
    this.fit();
  });
  private animated: Animated[] = [];
  private particles: { s: Sprite; vx: number; vy: number; life: number; max: number; sway: number; x: number }[] = [];
  private cars: { s: Sprite; v: number }[] = [];
  private nextCar = 4;
  private carCount = Math.floor(Math.random() * 5);
  private nextLeaf = 1;
  private clock = 0;
  /** Where the sky meets the town. */
  private readonly skyBottom = ROAD.y - 10;
  private night = false;
  /** Where people walk along the street, on the pavement clear of the cars. */
  private readonly walkY = ROAD.y - 1;
  private ui = new Container();
  private actors = new Map<string, Actor>();
  private bgKey = "";
  private skyKey = "";
  private lightKey = "";
  private weather = new WeatherLayer();
  private birds = new Container();
  private townLife = new TownLife(this.people, this.birds);
  /** Where the friend's house stands. */
  private friendsPlace = { x: 0, w: 0 };
  private balls: Sprite[] = [];
  private windy: Sprite[] = [];
  private clouds: Sprite[] = [];
  private sun = new Sprite();
  private moon = new Sprite();
  private stars: Sprite[] = [];
  /** Top edge of each room at home. */
  private ceilings = new Map<string, number>();
  private arrow = new Sprite();
  /** The hands of the clock in the living room. */
  private hands = new Graphics();
  private readonly roadY = ROAD.y + ROAD.h / 2;
  private doorLayer = new Container();
  private doors = new Map<string, Door>();

  constructor(
    private host: HTMLElement,
    private onSelect: (id: string) => void,
    /** Told each time the town is painted: how high each place in it reaches. */
    private onTown: (tops: Record<string, number>) => void,
  ) {}

  async start(): Promise<void> {
    await this.app.init({ resizeTo: this.host, antialias: false, background: "#1f1a17", autoDensity: true, resolution: window.devicePixelRatio || 1 });
    await Promise.all([loadCast(), loadSet()]); // the illustrations, before anything is drawn
    this.host.appendChild(this.app.canvas);
    this.root.addChild(this.skyLayer, this.birds, this.town, this.townGlow, this.background, this.hands, this.doorLayer, this.people, this.fx, this.weather.view, this.shade, this.shine);
    this.shade.blendMode = "multiply";
    this.shine.blendMode = "screen";
    this.app.stage.addChild(this.root, this.ui);
    this.people.sortableChildren = true;
    this.buildSky();
    this.arrow.texture = tex(built(5, 4, (px) => px.shape([[0.2, 0.2], [4.8, 0.2], [2.5, 3.4]], "#e8452c"), false));
    this.arrow.visible = false;
    this.people.addChild(this.arrow);
    this.arrow.zIndex = 10000;
    this.app.ticker.maxFPS = 30; // left open all day; walking is drawn at 8 frames a second
    this.app.ticker.add((t) => this.step(t.deltaMS / 1000));
    this.ready = true;
    this.resized.observe(this.host);
    if (this.world) this.update(this.world, this.selectedId);
  }

  destroy(): void {
    this.resized.disconnect();
    if (this.ready) this.app.destroy({ removeView: true }, { children: true });
  }

  update(world: World, selectedId: string | null): void {
    this.world = world;
    this.selectedId = selectedId;
    if (!this.ready) return;
    this.fit();
    this.paintBackground(world);
    this.night = dayPhase(world.minutes) === "night";
    const phase = dayPhase(world.minutes);
    this.town.tint = townLight(phase, world.weather);
    // Windows light up one after another: some at dusk, all at night.
    this.townGlow.visible = this.night || phase === "dusk" || world.weather === "台風";
    this.townGlow.alpha = this.night ? 1 : 0.7;
    this.paintSky(world);
    this.paintLight(world);
    this.setClock(world);
    this.syncWeather(world);
    this.syncActors(world);
  }

  /* -------------------------- layout and painting -------------------------- */

  private fit(): void {
    const s = this.host.clientWidth / VIEW_W;
    if (Math.abs(s - this.scale) > 0.001) {
      this.scale = s;
      this.root.scale.set(s);
    }
  }

  private paintBackground(world: World): void {
    const season = seasonOf(world.minutes);
    const snow = world.weather === "雪";
    const outside = { phase: dayPhase(world.minutes), weather: world.weather };
    const { kind, area } = world.home;
    const dog = world.members.some((m) => m.role === "犬");
    const key = `${kind}|${world.money.comfort}|${area}|${world.home.rooms.join(",")}|${season}|${outside.phase}|${world.weather}|${dog}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    const areas = areasFor(world);
    if (areas.cafe) this.friendsPlace = areas.cafe;

    // The town: its sky stays transparent so the real sky shows through.
    const town = sheets(VIEW_W, VIEW_H, SCENE_SHARP);
    paintBackdrop(town, this.skyBottom, area, season, world.weather);
    const home = sheets(VIEW_W, VIEW_H, SCENE_SHARP);
    const ground = home.pic;
    const old = new Set([...this.furniture.map((f) => f.texture), ...this.animated.flatMap((a) => [a.frames.off, ...a.frames.on])]);
    for (const f of this.furniture) f.destroy();
    this.furniture = [];
    this.quilts = [];
    this.animated = [];
    this.windy = [];
    this.floors.clear();
    this.ceilings.clear();

    const inside = Object.entries(areas).filter(([id]) => !isTown(id) && id !== "garden");
    const beside = nextDoor(world);
    paintShell(ground, kind, [...inside.map(([, r]) => r!), ...(beside ? [beside] : [])], season, snow);
    if (beside) paintNextDoor(home, beside, kind);
    if (areas.garden) paintYard(ground, YARD, season, snow);
    else paintForecourt(home, YARD, kind, season, snow);
    const tops: Record<string, number> = {};
    for (const [id, a] of Object.entries(areas)) {
      const r = a!;
      if (isTown(id)) {
        tops[id] = paintTown(town, id as never, r, area, season, world.weather);
        continue;
      }
      if (id !== "garden") paintRoom(home, id as never, r, season, area, outside, kind);
      this.furnish(id, r, world, season, dog, ground);
    }
    paintLamps(town, ROAD.y);
    this.paintRoad(town.pic, world.weather, outside.phase);
    this.placeDoors(areas, kind);
    // What the new home no longer shows need not stay in the graphics memory.
    const used = new Set([...this.furniture.map((f) => f.texture), ...this.animated.flatMap((a) => [a.frames.off, ...a.frames.on])]);
    for (const t of old) if (!used.has(t)) forgetTexture(t);

    replace(this.town, town.pic.canvas);
    replace(this.townGlow, town.glow.canvas);
    replace(this.background, home.pic.canvas);
    this.onTown(tops);
  }

  /** Puts the furniture of a room in place: sprites among the people, shadows on the floor, and what is in the way. */
  private furnish(id: string, r: Rect, world: World, season: string, dog: boolean, ground: CanvasRenderingContext2D): void {
    const floor = floorOf(id, r);
    const { kind } = world.home;
    const { wood, sofa } = HOME_STYLE[kind];
    const blocks: Block[] = [];
    this.ceilings.set(id, r.y);
    this.floors.set(id, { area: { x: r.x + 10, y: floor + 11, w: r.w - 20, h: r.y + r.h - 5 - (floor + 11) }, blocks });
    const add = (img: HTMLCanvasElement, x: number, base: number, z: number) => {
      const s = new Sprite(tex(img));
      s.anchor.set(0.5, 1);
      s.position.set(x, base + 1);
      s.zIndex = z;
      this.people.addChild(s);
      this.furniture.push(s);
      return s;
    };
    const animate = (sprite: Sprite, use: Animated["use"], off: HTMLCanvasElement, on: HTMLCanvasElement[]) => this.animated.push({ sprite, use, frames: { off: tex(off), on: on.map(tex) } });
    for (const f of furnitureIn(id as never, r, season, world.weather, kind, world.money.comfort, dog)) {
      const s = add(f.img, f.x, f.base, f.flat ? 0 : f.front ? f.base - 9 : f.base);
      if (f.front) {
        const near = add(f.front, f.x, f.base, f.base);
        if (f.id === "bed") this.quilts.push(near);
      }
      if (!f.flat && f.id !== "snowman") shade(ground, f.x, f.base + 1, widthOf(f.img) * 0.94);
      // Things against the wall end above the floor people use; the rest stand in the way.
      if (!f.flat && f.base > floor + FREE_FROM) {
        const half = widthOf(f.img) / 2 + 4;
        blocks.push({ left: f.x - half, right: f.x + half, top: f.base - (f.deep ?? Math.min(9, heightOf(f.img) * 0.6)), bottom: f.base + 2, hides: f.base - heightOf(f.img) + 12 });
      }
      if (f.id === "windy") this.windy.push(s);
      if (f.id === "tv") animate(s, "tv", f.img, Array.from({ length: TV_PICTURES }, (_, n) => tvFrame(wood.wood, n)));
      if (f.id === "stove") animate(s, "cook", f.img, [0, 1].map(stoveFrame));
      if (f.id === "snowman") animate(s, "snowman", f.img, [snowmanFrame(0), snowmanFrame(1)]);
      if (f.id === "fan") animate(s, "fan", f.img, [0, 1, 2, 3].map(fanFrame));
      if (f.id === "table") animate(s, "eat", f.img, MEALS.map((meal) => tableFrame(wood.wood, sofa[0], world.money.comfort ?? "ふつう", meal)));
    }
  }

  private paintRoad(lane: CanvasRenderingContext2D, weather: World["weather"], phase: ReturnType<typeof dayPhase>): void {
    const snow = weather === "雪";
    flecked(lane, ROAD, snow ? "#c3ccd4" : "#4d4e54", snow ? "#dfe7ed" : "#3f4046", 0.1);
    if (snow) {
      // Two wheel tracks through the snow.
      lane.fillStyle = "#8d959c";
      for (const dy of [-1.8, 3.2]) lane.fillRect(0, this.roadY + dy, VIEW_W, 1.5);
    } else {
      lane.fillStyle = "#f4efe4";
      for (let x = 4; x < VIEW_W; x += 16) lane.fillRect(x, this.roadY - 0.4, 8, 0.8);
    }
    if (!["雨", "台風"].includes(weather)) return;
    // Puddles that hold the colour of the sky.
    const [, , , low] = skyColors(phase, weather);
    for (let i = 0; i < 9; i++) {
      const [x, y, w] = [(i * 91 + 20) % (VIEW_W - 24), ROAD.y + 2.5 + ((i * 3) % (ROAD.h - 4)), 9 + ((i * 5) % 9)];
      for (const [dx, dy, size, color] of [[0, 0, 1, mix(low, "#45464b", 0.3)], [-w * 0.08, -0.25, 0.6, mix(low, "#ffffff", 0.25)]] as const) {
        lane.fillStyle = color;
        lane.beginPath();
        lane.ellipse(x + w / 2 + dx, y + dy, (w / 2) * size, 1.25 * size, 0, 0, Math.PI * 2);
        lane.fill();
      }
    }
  }

  private buildSky(): void {
    // Placed by the corner of the disc, not of the glow around it.
    this.sun.texture = tex(sun());
    this.sun.anchor.set(1 / 3);
    this.moon.texture = tex(moon());
    this.moon.anchor.set(1 / 3);
    const twinkle = tex(star());
    for (let i = 0; i < 34; i++) {
      const s = new Sprite(twinkle);
      s.position.set((i * 97) % VIEW_W, 2 + ((i * 23) % 56));
      s.scale.set(0.6 + ((i * 7) % 5) * 0.12);
      this.stars.push(s);
    }
    const shapes = clouds().map(tex);
    for (let i = 0; i < 5; i++) {
      const c = new Sprite(shapes[i % shapes.length]);
      c.position.set(i * 83 + 20, 4 + ((i * 17) % 34));
      this.clouds.push(c);
    }
    this.skyLayer.addChild(new Graphics(), ...this.stars, this.sun, this.moon, ...this.clouds);
  }

  private paintSky(world: World): void {
    const phase = dayPhase(world.minutes);
    const hour = Math.floor((world.minutes % 1440) / 60);
    const sunX = Math.min(VIEW_W - 12, Math.max(2, (((world.minutes % 1440) / 60 - 5) / 14) * (VIEW_W - 14)));
    this.sun.visible = phase !== "night" && !overcast(world.weather);
    // A low arc: near the horizon in the morning and evening, high at noon.
    this.sun.position.set(sunX, Math.round(44 - Math.sin((sunX / VIEW_W) * Math.PI) * 38));
    const clear = phase === "night" && !overcast(world.weather);
    this.moon.visible = clear;
    this.moon.position.set(VIEW_W * 0.7, 9);
    for (const s of this.stars) s.visible = clear;
    this.sun.scale.set(world.weather === "猛暑" ? 1.6 : 1);
    const key = `${phase}|${world.weather}|${hour}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const g = this.skyLayer.children[0] as Graphics;
    g.clear();
    const colors = skyColors(phase, world.weather);
    // Bands blended between the four colours, thin enough to read as one gradient.
    const steps = 96;
    const band = this.skyBottom / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i / (steps - 1)) * (colors.length - 1);
      const k = Math.min(colors.length - 2, Math.floor(t));
      g.rect(0, band * i, VIEW_W, band + 0.5).fill(mix(colors[k], colors[k + 1], t - k));
    }
    const cloud = { dawn: "#ffe3d6", day: "#ffffff", dusk: "#f0a08a", night: "#50587a" }[phase];
    for (const c of this.clouds) c.tint = world.weather === "台風" ? "#4e5865" : world.weather === "雨" && phase !== "night" ? "#9aa3ad" : cloud;
  }

  private paintLight(world: World): void {
    const phase = dayPhase(world.minutes);
    const areas = areasFor(world);
    const busy = (room: string) => [...new Set(world.members.filter((m) => m.room === room && m.role !== "犬" && m.role !== "猫").map((m) => m.action))].sort();
    const key = `${phase}|${world.home.rooms.map(busy).join("/")}|${this.bgKey}|${world.weather}`;
    if (key === this.lightKey) return;
    this.lightKey = key;
    const rooms = Object.entries(areas)
      .filter(([id]) => !isTown(id))
      .map(([id, rect]) => ({ id, rect: rect!, lamps: lampsIn(id, rect!, busy(id)) }));
    const beside = nextDoor(world);
    const outside = [...(beside ? [nextDoorLight(beside)] : []), ...(areas.garden ? [] : forecourtLights(world.home.kind, YARD))];
    const { shade, shine } = paintLighting({ phase, overcast: overcast(world.weather), rooms, lampXs: LAMP_XS, outside });
    replace(this.shade, shade);
    replace(this.shine, shine);
  }

  private syncWeather(world: World): void {
    this.weather.sync(world.weather, { x: 0, y: 0, w: VIEW_W, h: ROAD.y + ROAD.h + 14 }, ROAD, YARD);
  }

  /** One door per home room, on its back wall (a gate for the garden), and the front door. */
  private placeDoors(areas: ReturnType<typeof areasFor>, kind: World["home"]["kind"]): void {
    for (const d of this.doors.values()) d.sprite.destroy();
    this.doors.clear();
    const hang = (id: string, which: "gate" | "entrance" | "door", x: number, floor: number) => {
      const { closed, open } = doorTextures(which, kind);
      const sprite = new Sprite(closed);
      sprite.anchor.set(0.5, 1);
      sprite.position.set(x, floor + (which === "gate" ? 1.6 : 0.8));
      this.doorLayer.addChild(sprite);
      this.doors.set(id, { sprite, closed, open, foot: { x, y: floor + 4 }, openFor: 0 });
    };
    for (const id of HOME_ROOMS) {
      const r = areas[id as keyof typeof areas];
      if (!r) continue;
      hang(id, id === "garden" ? "gate" : "door", doorX(id, r), floorOf(id, r));
      if (id === ENTRANCE_ROOM) hang("entrance", "entrance", entranceX(r), floorOf(id, r));
    }
  }

  /** Turns the hands of the living room clock to the hour of the world. */
  private setClock(world: World): void {
    const r = areasFor(world).living;
    this.hands.clear();
    if (!r) return;
    const { x, y, size } = clockAt(r);
    const minutes = world.minutes % 1440;
    for (const [turn, long, width] of [[minutes / 720, 0.23, 0.9], [(minutes % 60) / 60, 0.34, 0.6]] as const)
      this.hands.moveTo(x, y).lineTo(x + Math.sin(turn * Math.PI * 2) * size * long, y - Math.cos(turn * Math.PI * 2) * size * long).stroke({ width, color: 0x2b2018, cap: "round" });
    this.hands.circle(x, y, 0.7).fill(0xd0392b);
  }

  private openDoor(id: string | undefined): void {
    const d = id ? this.doors.get(id) : undefined;
    if (d) d.openFor = 0.7;
  }

  /* -------------------------- characters -------------------------- */

  private targetOf(m: Member, spot: { x: number; area: string }, areas: ReturnType<typeof areasFor>): { x: number; y: number } {
    const r = areas[spot.area as keyof typeof areas];
    if (!r) return { x: VIEW_W / 2, y: this.roadY };
    if (placeOf(m)) return { x: spot.x, y: r.y + r.h - 5 };
    const first = floorOf(spot.area, r) + 11;
    return { x: spot.x, y: first + hash(`${m.id}:${m.action}`) * Math.max(0, r.y + r.h - 5 - first) };
  }

  private syncActors(world: World): void {
    const spots = layout(world);
    const areas = areasFor(world);
    const seated = new Map<string, number>();
    const street: Street = { feet: new Map([...this.doors].map(([id, d]) => [id, d.foot])), walkY: this.walkY, gateY: this.roadY + 3 };
    const alive = new Set(world.members.map((m) => m.id));
    for (const [id, actor] of this.actors) {
      if (!alive.has(id)) {
        actor.body.destroy({ children: true });
        (actor.label as Text & { bg?: Graphics }).bg?.destroy();
        actor.label.destroy();
        actor.bubble.destroy({ children: true });
        actor.cloud.destroy();
        actor.zz.destroy();
        this.actors.delete(id);
      }
    }
    // Furniture comes first: sofa, bed, table. Everyone else then stands where there is room.
    const seats = new Map<string, Seat>();
    const taken = new Map<string, { x: number; y: number }[]>();
    const stands = new Map<string, { x: number; y: number; area: string }>();
    for (const m of world.members) {
      const spot = spots.get(m.id);
      const box = spot && areas[spot.area as keyof typeof areas];
      if (!spot || !box || isTown(spot.area)) continue;
      const kind = m.role === "ロボット" ? "robot" : m.role === "犬" || m.role === "猫" ? "pet" : "human";
      const season = seasonOf(world.minutes);
      const warm = season === "冬" && spot.area === "living";
      const shared = m.action === "rest" ? "sleep" : warm && m.action === "idle" ? "tv" : m.action;
      const group = `${spot.area}|${shared}|${kind}`;
      const n = seated.get(group) ?? 0;
      seated.set(group, n + 1);
      const seat = seatFor(spot.area, m.action, n, kind, box, season, world.home.kind);
      if (!seat) continue;
      // A baby at the heated table sits on a cushion, or only the hair would show above it.
      if (warm && kind === "human" && n < 2 && m.age < 3) seat.y -= 6;
      seats.set(m.id, seat);
      taken.set(spot.area, [...(taken.get(spot.area) ?? []), seat]);
    }
    let idlers = 0;
    for (const m of world.members) {
      const spot = spots.get(m.id);
      if (!spot) continue;
      const seat = seats.get(m.id) ?? null;
      let target = seat ? { x: seat.x, y: seat.y } : this.targetOf(m, { x: spot.x, area: spot.area }, areas);
      let indoors: Actor["indoors"] = null;
      const place = areas[spot.area as keyof typeof areas];
      if (place && goesIn(spot.area, world.minutes)) {
        indoors = target;
        target = { x: place.x + place.w / 2, y: target.y - 4 };
      }
      if (place && strolls(m.action, spot.area)) target.x = strollTo(spot.area, this.clock, hash(m.id), target.x, place);
      let pastime: Pastime = "none";
      if (place && !seat && spot.area === "living" && m.action === "idle" && !isPet(m) && m.role !== "ロボット" && m.age >= 3) {
        const p = pastimeOf(idlers++, this.clock, place, hasBooks(world));
        pastime = p.kind;
        if (pastime !== "none") target = { x: p.x, y: floorOf(spot.area, place) + p.depth };
      }
      const floor = this.floors.get(spot.area);
      if (!seat && floor) {
        const others = taken.get(spot.area) ?? [];
        // Two people talking stand side by side, close enough to see who speaks with whom.
        const partner = m.action === "talk" ? stands.get(m.partnerId ?? "") : undefined;
        if (partner?.area === spot.area) {
          const right = partner.x < floor.area.x + floor.area.w / 2;
          target = { x: partner.x + (right ? 1 : -1) * TALK_GAP * AT_HOME, y: partner.y };
        }
        target = standAt(target, others, floor);
        taken.set(spot.area, [...others, target]);
        stands.set(m.id, { ...target, area: spot.area });
      }
      let actor = this.actors.get(m.id);
      const added = !actor;
      if (!actor) {
        actor = this.createActor(m, target);
        if (indoors) actor.alpha = 0;
        this.actors.set(m.id, actor);
      }
      actor.member = m;
      actor.seat = seat;
      actor.indoors = indoors;
      actor.pastime = pastime;
      actor.frames = framesFor(m);
      const last = actor.path.length ? actor.path[actor.path.length - 1] : { x: actor.x, y: actor.y };
      if (Math.abs(last.x - target.x) > 0.5 || Math.abs(last.y - target.y) > 0.5) {
        actor.path = aroundFurniture(actor, actor.here, reroute(actor, actor.here, actor.path, actor.fadingOut, spot.area, target, street), this.floors);
      }
      actor.area = spot.area;
      actor.here ||= spot.area;
      actor.label.text = m.name;
      const mood = moodMark(m);
      if (mood !== actor.mood) {
        // A family that has just appeared does not think all at once; later changes show right away.
        actor.moodFrom = actor.clock - (added ? hash(`${m.id} mood`) * MOOD_EVERY : 0);
        actor.mood = mood;
        if (mood) actor.cloud.texture = tex(moodCloud(mood));
      }
      const says = m.says && m.action === "talk" ? m.says : "";
      if (says !== actor.bubbleText.text) actor.speakUntil = actor.clock + says.length / LETTERS_PER_SECOND;
      actor.bubbleText.text = says;
      actor.bubble.visible = !!says;
      if (says) {
        const w = actor.bubbleText.width + 20;
        const h = actor.bubbleText.height + 12;
        const shape = (dy: number, fill: { color: number; alpha: number }) =>
          actor.bubbleBg.roundRect(0, dy, w, h, 11).fill(fill).moveTo(w / 2 - 6, h + dy).quadraticCurveTo(w / 2 - 1, h + dy + 1, w / 2, h + dy + 7).quadraticCurveTo(w / 2 + 1, h + dy + 1, w / 2 + 6, h + dy).fill(fill);
        actor.bubbleBg.clear();
        shape(2.5, { color: INK, alpha: 0.28 });
        shape(0, { color: 0xfffdf8, alpha: 1 });
        actor.bubbleText.position.set(10, 6);
      }
    }
  }

  private createActor(m: Member, at: { x: number; y: number }): Actor {
    const frames = framesFor(m);
    const body = new Container();
    const shadow = new Sprite(tex(built(12, 3, (px) => {
      for (const k of [1, 0.8, 0.6]) px.oval(6, 1.5, 6 * k, 1.5 * k, "rgba(0,0,0,0.12)");
    }, false)));
    shadow.anchor.set(0.5, 0.5);
    const s = new Sprite(tex(frames.front[0]));
    s.anchor.set(0.5, 1);
    s.eventMode = "static";
    s.cursor = "pointer";
    s.on("pointertap", () => this.onSelect(m.id));
    const prop = new Sprite();
    prop.anchor.set(0.5, 0.5);
    prop.visible = false;
    const umbrella = new Sprite(tex(umbrellaOf([...m.id].reduce((n, c) => n + c.charCodeAt(0), 0) % UMBRELLAS.length)));
    umbrella.anchor.set(0.5, 1);
    umbrella.visible = false;
    const scarf = new Sprite(tex(scarfOf(m.id)));
    scarf.anchor.set(0.5, 0);
    scarf.visible = false;
    const hat = new Sprite(tex(strawHat(m.id)));
    hat.anchor.set(0.5, HAT_ANCHOR);
    hat.visible = false;
    const seat = new Sprite(tex(stool()));
    seat.anchor.set(0.5, 1);
    seat.y = -1;
    seat.visible = false;
    const bed = bedding("futon", QUILTS[Math.floor(hash(m.id) * QUILTS.length)], "#8a5a2b");
    const futon = [bed.whole, bed.quilt].map((img) => {
      const part = new Sprite(tex(img));
      part.anchor.set(0.5, 1);
      // Laid so that its pillow is where the head is, at its own size.
      part.scale.set(1 / AT_HOME);
      part.position.set(-PILLOW.futon.x / AT_HOME, (PILLOW.futon.up + 1) / AT_HOME);
      part.visible = false;
      return part;
    }) as [Sprite, Sprite];
    body.addChild(shadow, seat, futon[0], s, scarf, hat, prop, umbrella, futon[1]);
    this.people.addChild(body);
    const label = new Text({ text: m.name, style: { fontFamily: FONT, fontSize: 12, fill: INK, fontWeight: "600", padding: 2 } });
    label.anchor.set(0.5, 0);
    const labelBg = new Graphics();
    this.ui.addChild(labelBg);
    (label as Text & { bg?: Graphics }).bg = labelBg;
    const bubbleBg = new Graphics();
    const bubbleText = new Text({ text: "", style: { fontFamily: FONT, fontSize: 13, lineHeight: 19, fill: INK, wordWrap: true, wordWrapWidth: 176, breakWords: true } });
    const bubble = new Container();
    bubble.addChild(bubbleBg, bubbleText);
    bubble.visible = false;
    const zz = new Text({ text: "Zz", style: { fontFamily: FONT, fontSize: 14, fontStyle: "italic", fill: 0xf1efff, stroke: { color: INK, width: 3, join: "round" }, fontWeight: "700", padding: 3 } });
    zz.visible = false;
    this.ui.addChild(label, zz, bubble);
    const cloud = new Sprite();
    cloud.anchor.set(0.5, 1);
    cloud.visible = false;
    this.ui.addChildAt(cloud, 0); // over the evening light, under names and talk
    return { id: m.id, body, prop, umbrella, scarf, hat, stool: seat, futon, seat: null, indoors: null, pastime: "none", nextParticle: 0, nameShift: 0, nameAside: 0, sprite: s, shadow, label, bubble, bubbleText, bubbleBg, zz, cloud, moodFrom: 0, x: at.x, y: at.y, path: [], alpha: 1, fadingOut: false, facing: 1, heading: "walk", area: "", here: "", frames, member: m, clock: Math.random() * 3, blinkAt: 2 + Math.random() * 3, speakUntil: 0 };
  }

  /* -------------------------- per-frame -------------------------- */

  /** The friend comes out to those who have arrived at the friend's house. */
  private stepVisit(dt: number): { x: number; speaking: boolean } | null {
    const guests = [...this.actors.values()].filter((a) => a.path.length === 0 && visits(a)).map((a) => ({ x: a.x, y: a.y, age: a.member.age }));
    return this.townLife.receive(dt, this.world!, guests, this.friendsPlace);
  }

  /** People at play in the same place throw one ball to each other. Returns who plays with whom. */
  private stepCatch(): Map<string, Actor> {
    const players = [...this.actors.values()].filter((a) => a.path.length === 0 && !a.fadingOut && a.area === "park" && a.member.action === "play" && !isPet(a.member));
    const pairs = pairUp(players);
    const mates = new Map<string, Actor>();
    pairs.forEach(([left, right], i) => {
      mates.set(left.id, right).set(right.id, left);
      if (!this.balls[i]) {
        const s = new Sprite(tex(heldFor("play")!.img));
        s.anchor.set(0.5);
        this.people.addChild(s);
        this.balls[i] = s;
      }
      const ball = ballAt(this.clock + i * 0.7, left, right);
      this.balls[i].position.set(ball.x, ball.y);
      this.balls[i].rotation = ball.turn;
      this.balls[i].zIndex = Math.max(left.y, right.y) + 0.5;
      this.balls[i].tint = left.sprite.tint;
    });
    this.balls.forEach((s, i) => (s.visible = i < pairs.length));
    return mates;
  }

  private step(dt: number): void {
    if (!this.world) return;
    const S = this.scale;
    // Names and words keep their size on the screen; only on a phone they shrink with the picture.
    const letters = Math.min(1, Math.max(0.75, S / 1.8));
    this.clock += dt;
    this.stepScenery(dt);
    for (const c of this.clouds) {
      c.x += dt * (["台風"].includes(this.world.weather) ? 30 : 3);
      if (c.x > VIEW_W) c.x = -24;
    }
    this.weather.step(dt);
    this.townLife.step(dt, this.world, this.walkY, (VIEW_W / 6) * 2.4);
    // Trees and the washing line lean with the wind, in steps.
    const wind = this.world.weather === "台風" ? 0.16 : 0;
    this.windy.forEach((s, i) => (s.skew.x = wind ? -wind + Math.round(Math.sin(this.clock * 7 + i * 2)) * 0.07 : 0));
    for (const d of this.doors.values()) {
      d.openFor = Math.max(0, d.openFor - dt);
      d.sprite.texture = d.openFor > 0 ? d.open : d.closed;
    }
    const visit = this.stepVisit(dt);
    const catches = this.stepCatch();
    const bubbles: Rect[] = [];
    const names: Rect[] = [];
    for (const a of this.actors.values()) {
      a.clock += dt;
      let moving = false;
      const next = a.path[0];
      if (a.fadingOut) {
        // Into a room door they walk away from us; out of the front gate, toward the home below.
        a.y += (next?.door ? -1 : 1) * DOOR_SPEED * dt;
        a.heading = next?.door ? "walkUp" : "walkDown";
        moving = true;
        a.alpha -= dt * DOOR_FADE;
        if (a.alpha <= 0) {
          a.alpha = 0;
          a.fadingOut = false;
          a.path.shift();
        }
      } else if (next?.jump) {
        a.x = next.x;
        a.y = next.y;
        this.openDoor(next.door);
        if (next.place) a.here = next.place;
        a.path.shift();
        if (next.door) {
          // They come out of the doorway, not out of thin air.
          a.y -= DOOR_DEPTH;
          a.path.unshift({ x: next.x, y: next.y, out: true });
        }
      } else if (next) {
        const dx = next.x - a.x;
        const dy = next.y - a.y;
        const dist = Math.hypot(dx, dy);
        const stepLen = next.out ? DOOR_SPEED * dt : a.path.length === 1 && a.here === a.area && strolls(a.member.action, a.area) ? STROLL_SPEED * dt : WALK_SPEED * dt * (a.path.length > 1 ? 1.6 : 1);
        if (next.enter && dist < DOOR_NEAR) this.openDoor(next.door);
        if (dist <= stepLen) {
          a.x = next.x;
          a.y = next.y;
          if (next.enter) {
            this.openDoor(next.door);
            a.fadingOut = true;
          } else a.path.shift();
        } else {
          a.x += (dx / dist) * stepLen;
          a.y += (dy / dist) * stepLen;
          moving = true;
          if (Math.abs(dx) > 0.3) a.facing = dx < 0 ? -1 : 1;
          a.heading = Math.abs(dy) <= Math.abs(dx) * 1.2 ? "walk" : dy > 0 ? "walkDown" : "walkUp";
        }
      }
      if (a.path.length === 0) a.here = a.area;
      const m = a.member;
      const settled = !moving && a.path.length === 0;
      const pose: PoseKind = settled && a.seat ? a.seat.pose : "stand";
      const asleep = pose === "sleep";
      const pet = m.role === "犬" || m.role === "猫";
      // At noon those who came out of the office or the school eat what they brought along.
      const lunch = settled && !a.indoors && (a.area === "office" || a.area === "school") && m.role !== "ロボット";
      const pastime = settled ? a.pastime : "none";
      const watering = pastime === "plant";
      const held = pet ? null : heldFor(lunch ? "lunch" : watering ? "garden" : m.action, watering ? "" : seasonOf(this.world.minutes));
      // Things for work and school are carried on the way; tools appear once people get there.
      const mate = settled ? catches.get(a.id) : undefined;
      const shopping = settled && a.area === "shop" && m.action === "shop" && !pet && looksAtGoods(this.clock);
      const carrying = held && !mate && !shopping && (settled || isTown(a.area)) ? held : null;
      if (a.clock > a.blinkAt) a.blinkAt = a.clock + 2.5 + Math.random() * 3;
      const blink = a.blinkAt - a.clock < 0.12 ? 1 : 0;
      const partner = settled && m.action === "talk" && m.partnerId ? this.actors.get(m.partnerId) : undefined;
      const facing = partner?.area === a.area ? partner : undefined;
      const friend = settled && visit && visits(a) ? visit : undefined;
      const toward = facing ?? friend ?? mate;
      if (toward) a.facing = toward.x < a.x ? -1 : 1;
      let frame: HTMLCanvasElement;
      if (moving) frame = a.frames[a.heading][Math.floor(a.clock * 8) % a.frames[a.heading].length];
      else if (asleep) frame = a.frames.sleep[Math.floor(a.clock * 0.8) % 2];
      else if (pose === "sit") frame = a.frames.sit[blink];
      else if (facing) {
        // The mouth moves while the words last; the one listening nods now and then.
        const speaking = a.clock < a.speakUntil;
        const nodding = !speaking && !!facing.member.says && facing.clock < facing.speakUntil && a.clock % 1.7 < 0.25;
        frame = a.frames.talk[speaking ? Math.floor(a.clock * 6) % 2 : nodding ? 2 : 1];
      }
      else if (friend) frame = a.frames.talk[friend.speaking ? (a.clock % 1.7 < 0.25 ? 2 : 1) : Math.floor(a.clock * 6) % 2];
      else if (mate) frame = a.frames.talk[1];
      else if (shopping || pastime === "window" || pastime === "books" || (settled && m.action === "cook" && !pet)) frame = a.frames.back[0];
      else if (carrying && carrying.dx === 0) frame = a.frames.hold[blink];
      else frame = a.frames.front[blink];
      a.sprite.texture = tex(frame);
      // Pets keep facing the way they last walked; people turn back to the viewer.
      a.sprite.scale.x = moving || pet || toward ? a.facing : 1;
      a.sprite.tint = this.night && isTown(a.area) && a.y <= this.roadY ? 0x9aa2cc : 0xffffff;
      // People at home are closer to us than those in town.
      const size = isTown(a.here) ? 1 : AT_HOME;
      const tall = heightOf(frame) * size;
      // A slow breath while they are still keeps everyone alive.
      const breath = settled && !asleep ? 1 + Math.sin(a.clock * 2.4) * (pet ? 0.02 : 0.011) : 1;
      // Those at the television laugh at the same moment.
      const laugh = pose === "sit" && m.action === "tv" && a.area === "living" ? laughAt(this.clock) : 0;
      if (laugh && a.clock > a.nextParticle) {
        a.nextParticle = a.clock + 2;
        this.emit("laugh", a.x, a.y - tall - 1);
      }
      // Small children have a high chair, so that they can see over the table.
      const lift = pose === "sit" && m.action === "eat" && !a.seat?.stool && !pet ? Math.max(0, Math.min(9, 24 - tall)) : 0;
      a.body.position.set(a.x, a.y - laugh * 1.2 - lift);
      a.body.scale.set(size, size * breath);
      // The head lies with its middle on the pillow.
      a.sprite.y = asleep && a.seat?.bed ? heightOf(frame) / 2 : 0;
      for (const part of a.futon) part.visible = asleep && a.seat?.bed === "futon";
      if (asleep && a.seat?.bed) {
        const rise = 1 + (1 + Math.sin(a.clock * 1.6)) * 0.018;
        a.futon[1].scale.y = rise / AT_HOME;
        for (const q of this.quilts) if (Math.abs(q.zIndex - a.seat.z - 1) < 1 && Math.abs(q.x + PILLOW.bed.x - a.seat.x) < 5) q.scale.y = rise;
      }
      a.body.zIndex = settled && a.seat ? a.seat.z : a.y;
      a.stool.visible = pose === "sit" && !!a.seat?.stool && m.age >= 3; // babies sit on the floor
      a.shadow.visible = pose === "stand" || a.stool.visible;
      a.prop.visible = !!carrying && !asleep;
      // In the rain and snow people put up umbrellas in town; children at play do not care, and pets have none.
      a.umbrella.visible = ["雨", "雪"].includes(this.world.weather) && isTown(a.here) && a.member.action !== "play" && !pet;
      // Scarves outdoors in winter.
      const neck = seasonOf(this.world.minutes) === "冬" && (isTown(a.here) || a.here === "garden") && pose === "stand" ? neckOf(m) : null;
      a.scarf.visible = !!neck;
      if (neck) {
        wrap(a.scarf, neck, a.sprite);
        a.scarf.tint = a.sprite.tint;
      }
      const brow = hatsOut(this.world) && wearsHat(m.age) && (isTown(a.here) || a.here === "garden") && pose === "stand" ? browOf(m) : null;
      a.hat.visible = !!brow;
      if (brow) {
        putOn(a.hat, brow, a.sprite);
        a.hat.tint = a.sprite.tint;
      }
      if (a.umbrella.visible) {
        a.umbrella.scale.x = a.facing;
        a.umbrella.y = a.sprite.y - heightOf(a.frames.walk[0]) + 13;
      }
      if (carrying) {
        const wave = Math.sin(a.clock * 7);
        a.prop.texture = tex(carrying.img);
        // The plant is on their right, the can is drawn for the left.
        const side = moving ? -a.facing : watering ? -1 : 1;
        a.prop.scale.x = watering ? -1 : 1;
        // From the side the hand is in the middle of the body.
        const reach = moving && a.heading === "walk" && m.role !== "ロボット" ? 0.3 : 1;
        a.prop.x = Math.round(carrying.dx * reach) * side + (carrying.motion === "sweep" ? Math.round(wave * 2) : 0);
        // What is held in front of the chest would hide the face of a baby.
        const low = carrying.dx === 0 && m.age < 3 ? 4 : 0;
        a.prop.y = carrying.dy + low + (carrying.motion === "toss" ? -Math.round(Math.max(0, wave) * 4) : carrying.motion === "bounce" ? -Math.round(Math.max(0, wave) * 2) : 0);
        a.prop.rotation = carrying.motion === "sweep" ? wave * 0.22 : 0;
        if (settled && carrying.particle && a.clock > a.nextParticle) {
          a.nextParticle = a.clock + (carrying.every ?? 1);
          const [dx, dy] = [(carrying.aside ?? 0) + (carrying.particle === "water" ? -5 * side : 0), carrying.particle === "dust" || carrying.particle === "swept" ? 8 : -3];
          this.emit(carrying.particle, a.x + (a.prop.x + dx) * size, a.y + (a.prop.y + dy) * size, side);
        }
      }
      if (settled && m.action === "talk" && m.feelings.joy > 60 && a.clock > a.nextParticle) {
        a.nextParticle = a.clock + 2.4;
        this.emit("heart", a.x + 7, a.y - tall + 2);
      }
      const gone = settled ? a.indoors : null;
      if (gone) a.alpha = Math.max(0, a.alpha - dt * FADE_SPEED);
      else if (!a.fadingOut && a.alpha < 1) a.alpha = Math.min(1, a.alpha + dt * FADE_SPEED);
      a.body.alpha = a.alpha;
      const shown = a.alpha > 0.5;
      const top = a.y - tall;
      // Keep the name inside the canvas: near the bottom edge it goes above the head instead.
      const tag = gone && !shown ? gone : a;
      const below = (tag.y + 1) * S;
      const own = below + a.label.height + 2 > VIEW_H * S ? (top - 2) * S - a.label.height : below;
      a.label.scale.set(letters);
      a.label.visible = (shown || !!gone) && (!asleep || a.id === this.selectedId);
      const bg = (a.label as Text & { bg?: Graphics }).bg!;
      bg.visible = a.label.visible;
      if (bg.visible) {
        const w = a.label.width + 14 * letters;
        const h = a.label.height + 3;
        // Side by side at the table the names would cover each other, so every other one goes a line lower.
        // On a phone the names are large for the map: when no line is free, one goes half its width aside.
        const mid = tag.x * S;
        const clear = ({ x, y }: { x: number; y: number }) => x >= 0 && x + w <= VIEW_W * S && y + h < VIEW_H * S && !names.some((o) => x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y);
        const at = (aside: number, line: number) => ({ x: mid - w / 2 + aside * w, y: own + line * (h + 1) });
        // Upwards, over the faces, only as a last resort.
        const places = [...[0, -0.5, 0.5, -0.9, 0.9].flatMap((aside) => [0, 1, 2].map((line) => at(aside, line))), at(0, -1)];
        const place = places.find(clear) ?? places[0];
        names.push({ ...place, w, h });
        const row = place.y;
        a.nameAside += (place.x + w / 2 - mid - a.nameAside) * Math.min(1, dt * 10);
        a.nameShift += (row - own - a.nameShift) * Math.min(1, dt * 10);
        // Drawn only when it changes; every frame just moves it.
        const look = `${w}|${h}|${a.id === this.selectedId}`;
        if (bg.label !== look) {
          bg.label = look;
          bg.clear().roundRect(-w / 2, 1.5, w, h, h / 2).fill({ color: INK, alpha: 0.3 });
          bg.roundRect(-w / 2, 0, w, h, h / 2).fill({ color: a.id === this.selectedId ? 0xf5963a : 0xfffdf8, alpha: a.id === this.selectedId ? 1 : 0.94 });
        }
        a.label.position.set(tag.x * S + a.nameAside, own + a.nameShift);
        bg.position.set(tag.x * S + a.nameAside, own + a.nameShift - 1);
      }
      a.zz.visible = asleep && shown;
      a.bubble.alpha = a.alpha;
      if (asleep) a.zz.position.set((a.x + 4) * S, (top - 6 + Math.sin(a.clock * 2) * 2) * S);
      a.bubble.scale.set(letters);
      // Clamp the bubble horizontally so it never runs off the canvas.
      // At home it also keeps clear of the room's name in the corner, which lies over the canvas.
      const home = this.floors.get(a.area);
      const from = home ? (home.area.x - 10) * S + ROOM_NAME_W : 0;
      const wanted = a.x * S - a.bubble.width / 2;
      const bx = Math.min(Math.max(wanted < from && a.x * S > from - ROOM_NAME_W ? from : 0, wanted), VIEW_W * S - a.bubble.width);
      let by = (top - 4) * S - a.bubble.height;
      // Two talks at once: the later bubble goes above the earlier one. More would hide the rooms; the log has them all.
      a.bubble.renderable = bubbles.length < 2;
      if (a.bubble.visible && a.bubble.renderable) {
        for (const o of bubbles) if (bx < o.x + o.w && bx + a.bubble.width > o.x && by < o.y + o.h && by + a.bubble.height > o.y) by = o.y - a.bubble.height - 2;
        bubbles.push({ x: bx, y: by, w: a.bubble.width, h: a.bubble.height });
      }
      a.bubble.position.set(bx, by);
      const puff = a.mood && shown && !asleep && !a.bubble.visible && a.id !== this.selectedId ? moodSize(a.clock - a.moodFrom) : 0;
      a.cloud.visible = puff > 0;
      if (puff > 0) {
        const bob = Math.sin(a.clock * 3) * 0.5;
        // Under a low ceiling it sits beside the head, clear of the room's name.
        const ceiling = this.ceilings.get(a.here) ?? 0;
        const low = top - CLOUD_H < ceiling + 1;
        const beside = a.x + 16 > VIEW_W - 8 ? a.x - 16 : a.x + 16;
        const cx = low ? Math.max(beside, from / S + 8) : a.x;
        const cy = low ? Math.max(top + 5, ceiling + CLOUD_H + 2) : top;
        a.cloud.scale.set(puff * S);
        a.cloud.position.set(cx * S, (cy + bob) * S);
      }
      if (a.id === this.selectedId) {
        this.arrow.visible = true;
        this.arrow.position.set(a.x - 3.5, top - 5 + Math.sin(a.clock * 4));
      }
    }
    if (!this.selectedId || !this.actors.has(this.selectedId)) this.arrow.visible = false;
  }

  /** Things that move on their own: TV and stove, particles, falling petals and leaves, cars. */
  private stepScenery(dt: number): void {
    const world = this.world!;
    for (const f of this.animated) {
      if (f.use === "snowman") {
        // It grows while somebody is at it, and stands there for the rest of the day.
        const maker = [...this.actors.values()].find((a) => a.member.action === "snowman" && a.path.length === 0)?.member;
        const world = this.world;
        f.sprite.visible = !!maker || !!world?.members.some((m) => m.snowman === dayOf(world.minutes) && m.action !== "snowman");
        f.sprite.texture = maker ? f.frames.on[maker.remaining > 20 ? 0 : 1] : f.frames.off;
        continue;
      }
      const used = [...this.actors.values()].some((a) => (f.use === "fan" ? a.here === "living" : a.member.action === f.use && a.path.length === 0));
      f.sprite.texture = used ? f.frames.on[this.pictureOf(f.use)] : f.frames.off;
    }
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        p.s.destroy();
        return false;
      }
      p.x += p.vx * dt;
      p.s.x = p.x + Math.sin(p.life * 4) * p.sway * 0.4;
      p.s.y += p.vy * dt;
      p.s.alpha = Math.min(1, (p.life / p.max) * 1.6);
      return true;
    });
    const season = seasonOf(world.minutes);
    if ((season === "春" || season === "秋") && this.clock > this.nextLeaf) {
      this.nextLeaf = this.clock + 0.7;
      // They fall from the crowns of the trees: in the park, and in the garden.
      const { park, garden: yard } = areasFor(world);
      const crowns = [
        ...(park && world.home.area !== "海辺の町" ? [{ x: park.x + 4, y: park.y + 28, w: 50 }] : []),
        ...(yard ? [{ x: yard.x + garden.tree[0] - 22, y: floorOf("garden", yard) + garden.tree[1] - 42, w: 40 }] : []),
      ];
      const from = crowns[Math.floor(Math.random() * crowns.length)];
      if (from) this.emit(season === "春" ? "petal" : "leaf", from.x + Math.random() * from.w, from.y + Math.random() * 14);
    }
    this.cars = this.cars.filter((c) => {
      c.s.x += c.v * dt;
      if (c.s.x > -40 && c.s.x < VIEW_W + 40) return true;
      c.s.destroy();
      return false;
    });
    // One car a lane at most; they keep to the left, so the far lane runs to the right.
    if (this.clock > this.nextCar && this.cars.length < 2 && world.weather !== "台風") {
      this.nextCar = this.clock + (this.night ? 16 : 5) + Math.random() * 8;
      const right = this.cars.length ? this.cars[0].v < 0 : Math.random() < 0.5;
      const lane = this.roadY + (right ? 0.5 : 4);
      const s = new Sprite(tex(carImage(this.carCount++)));
      s.anchor.set(0.5, 1);
      s.scale.x = right ? 1 : -1;
      s.position.set(right ? -26 : VIEW_W + 26, lane);
      s.zIndex = lane;
      s.tint = this.night ? 0x8a92bc : 0xffffff;
      this.people.addChild(s);
      this.cars.push({ s, v: right ? 58 : -58 });
    }
  }

  /** Which of its pictures a thing in use shows now. */
  private pictureOf(use: "tv" | "cook" | "fan" | "eat"): number {
    const { minutes } = this.world!;
    if (use === "eat") return MEALS.indexOf(mealAt(Math.floor((minutes % 1440) / 60), seasonOf(minutes)));
    const n = Math.floor(this.clock * FRAME_RATE[use]);
    if (use === "tv") return (Math.floor(this.clock / PROGRAMME) * 2 + (n % 2)) % TV_PICTURES;
    return n % (use === "fan" ? 4 : 2);
  }

  private emit(kind: ParticleKind, x: number, y: number, side = 1): void {
    if (this.particles.length > 80) return;
    const p = PARTICLES[kind];
    const s = new Sprite(tex(p.img()));
    s.anchor.set(0.5);
    s.position.set(x, y);
    this.fx.addChild(s);
    this.particles.push({ s, x, vx: p.vx * side, vy: p.vy, life: p.life, max: p.life, sway: p.sway });
  }
}

/** Swaps a layer's painting and frees the old one. */
function replace(layer: Sprite, canvas: HTMLCanvasElement): void {
  const old = layer.texture;
  const next = sceneTexture(canvas);
  layer.texture = next;
  if (old && old !== Texture.EMPTY) old.destroy(true);
}
