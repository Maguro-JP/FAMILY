/**
 * The house-and-town view drawn with PixiJS in pixel art.
 * The world (src/sim) stays the source of truth; this class only shows it:
 * people walk to where the rules put them (along the road when they go out),
 * light follows the time of day, and weather falls outside.
 */
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { seasonOf } from "../../sim/lifecycle";
import type { Member, World } from "../../sim/types";
import { placeOf } from "../../sim/world";
import { areasFor, dayPhase, layout, ROAD_BAND, TOWN_BAND } from "../House";
import { INK, sprite } from "./art";
import { framesFor, type CharacterFrames } from "./characters";
import { DOOR_AT, doorTextures, ENTRANCE_AT, ENTRANCE_ROOM, entranceTextures, HOME_ROOMS, type Door } from "./doors";
import { furnitureIn, seatFor, stoveFrame, tvFrame, type PoseKind, type Seat } from "./furniture";
import { paintLighting } from "./lighting";
import { carImage, heldFor, PARTICLES, type ParticleKind } from "./props";
import { GLASS, GLASS_SHINE, LAMP_XS, paintBackdrop, paintLamps, paintRoom, paintTown, toPx, VIEW_H, VIEW_W, wallHeight, type Rect } from "./scenery";
import { tex } from "./textures";

const FADE_SPEED = 5; // alpha per second
const OVERCAST = ["雨", "台風", "くもり", "雪"];
const NIGHT_TINT = 0x5f6aa0;
const WALK_SPEED = 46; // view pixels per second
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
  x: number;
  y: number;
  path: Waypoint[];
  /** 0..1; people fade out through a door and fade back in on the other side. */
  alpha: number;
  fadingOut: boolean;
  facing: 1 | -1;
  area: string;
  frames: CharacterFrames;
  member: Member;
  clock: number;
  blinkAt: number;
  prop: Sprite;
  /** Pose and depth once the walk is over; null means standing on the floor. */
  seat: Seat | null;
  nextParticle: number;
}

type Animated = { sprite: Sprite; frames: { off: Texture; on: Texture[] }; use: "tv" | "cook" };

/**
 * A point on a walk. `enter`: fade out here (through `door` if given).
 * `jump`: appear here at once (out of `door` if given) instead of walking.
 */
interface Waypoint {
  x: number;
  y: number;
  enter?: boolean;
  jump?: boolean;
  door?: string;
}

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
  private light = new Sprite();
  private town = new Sprite();
  private townGlow = new Sprite();
  private furniture: Sprite[] = [];
  private animated: Animated[] = [];
  private particles: { s: Sprite; vx: number; vy: number; life: number; max: number; sway: number; x: number }[] = [];
  private car: { s: Sprite; v: number } | null = null;
  private nextCar = 4;
  private carCount = Math.floor(Math.random() * 5);
  private nextLeaf = 1;
  private clock = 0;
  private skyBottom = 0;
  private night = false;
  /** Where people walk along the street, on the pavement clear of the cars. */
  private walkY = 0;
  private ui = new Container();
  private actors = new Map<string, Actor>();
  private bgKey = "";
  private skyKey = "";
  private lightKey = "";
  private drops: { s: Sprite; vx: number; vy: number; region: Rect }[] = [];
  private dropKey = "";
  private clouds: Sprite[] = [];
  private sun = new Sprite();
  private moon = new Sprite();
  private stars: Sprite[] = [];
  private arrow = new Sprite();
  private roadY = 0;
  private doorLayer = new Container();
  private doors = new Map<string, Door>();

  constructor(private host: HTMLElement, private onSelect: (id: string) => void) {}

  async start(): Promise<void> {
    await this.app.init({ resizeTo: this.host, antialias: false, background: "#1f1a17", autoDensity: true, resolution: window.devicePixelRatio || 1 });
    this.host.appendChild(this.app.canvas);
    this.root.addChild(this.skyLayer, this.town, this.townGlow, this.background, this.doorLayer, this.people, this.fx, this.light);
    this.app.stage.addChild(this.root, this.ui);
    this.people.sortableChildren = true;
    this.buildSky();
    this.arrow.texture = tex(sprite(5, 4, (px) => {
      px(0, 0, 5, 1, "#e8452c");
      px(1, 1, 3, 1, "#e8452c");
      px(2, 2, 1, 1, "#e8452c");
    }, false));
    this.arrow.visible = false;
    this.people.addChild(this.arrow);
    this.arrow.zIndex = 10000;
    this.app.ticker.add((t) => this.step(t.deltaMS / 1000));
    this.ready = true;
    if (this.world) this.update(this.world, this.selectedId);
  }

  destroy(): void {
    if (this.ready) this.app.destroy({ removeView: true }, { children: true });
  }

  update(world: World, selectedId: string | null): void {
    this.world = world;
    this.selectedId = selectedId;
    if (!this.ready) return;
    this.fit();
    this.paintBackground(world);
    this.night = dayPhase(world.minutes) === "night";
    this.town.tint = this.night ? NIGHT_TINT : 0xffffff;
    this.townGlow.visible = this.night;
    this.paintSky(world);
    this.paintLight(world);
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
    const key = `${world.home.kind}|${world.home.area}|${world.home.rooms.join(",")}|${season}|${snow}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    const areas = areasFor(world);
    const road = toPx({ x: 0, ...ROAD_BAND, w: 100 });
    this.roadY = road.y + road.h / 2;
    this.walkY = road.y - 1;
    this.skyBottom = road.y - 10;

    // The town: its sky stays transparent so the real sky shows through.
    const town = blank();
    const tctx = town.getContext("2d", { willReadFrequently: true })!;
    paintBackdrop(tctx, this.skyBottom, world.home.area, season, snow);
    const rooms = blank();
    const ctx = rooms.getContext("2d")!;
    for (const f of this.furniture) f.destroy();
    this.furniture = [];
    this.animated = [];
    for (const [id, a] of Object.entries(areas)) {
      const r = toPx(a!);
      if (isTown(id)) {
        paintTown(tctx, id as never, r, world.home.area, season, snow);
        continue;
      }
      paintRoom(ctx, id as never, r, season, snow, world.home.area);
      for (const f of furnitureIn(id as never, r, season, snow)) {
        const s = new Sprite(tex(f.img));
        s.anchor.set(0.5, 1);
        s.position.set(f.x, f.base + 1);
        s.zIndex = f.flat ? 0 : f.base;
        this.people.addChild(s);
        this.furniture.push(s);
        if (f.id === "tv") this.animated.push({ sprite: s, use: "tv", frames: { off: tex(f.img), on: [tex(tvFrame(0)), tex(tvFrame(1))] } });
        if (f.id === "stove") this.animated.push({ sprite: s, use: "cook", frames: { off: tex(f.img), on: [tex(stoveFrame(0)), tex(stoveFrame(1))] } });
      }
    }
    paintLamps(tctx, road.y);

    ctx.fillStyle = "#45464b";
    ctx.fillRect(0, road.y, VIEW_W, road.h);
    ctx.fillStyle = "#38393e";
    for (let i = 0; i < 60; i++) ctx.fillRect((i * 71) % VIEW_W, road.y + 1 + ((i * 3) % (road.h - 2)), 2, 1);
    ctx.fillStyle = snow ? "#e9eef2" : "#f4efe4";
    for (let x = 4; x < VIEW_W; x += 16) ctx.fillRect(x, Math.round(this.roadY), 8, 1);
    ctx.fillStyle = INK;
    ctx.fillRect(0, road.y + road.h - 1, VIEW_W, 1);
    this.placeDoors(areas);

    replace(this.town, town);
    replace(this.townGlow, litWindows(tctx));
    replace(this.background, rooms);
  }

  private buildSky(): void {
    this.sun.texture = tex(sprite(10, 10, (px) => {
      px(2, 0, 6, 10, "#ffb03a");
      px(0, 2, 10, 6, "#ffb03a");
      px(1, 1, 8, 8, "#ffb03a");
      px(2, 2, 3, 3, "#ffe08a");
    }, false));
    this.moon.texture = tex(sprite(9, 9, (px) => {
      px(2, 0, 5, 9, "#f4efd2");
      px(0, 2, 9, 5, "#f4efd2");
      px(1, 1, 7, 7, "#f4efd2");
      px(5, 1, 3, 7, "#cfc8a6");
    }, false));
    const cloud = tex(sprite(22, 8, (px) => {
      px(4, 2, 16, 6, "#ffffff");
      px(8, 0, 8, 3, "#ffffff");
      px(0, 4, 22, 4, "#ffffff");
      px(0, 7, 22, 1, "#dfe7ee");
    }, false));
    const star = tex(sprite(1, 1, (px) => px(0, 0, 1, 1, "#ffffff"), false));
    for (let i = 0; i < 34; i++) {
      const s = new Sprite(star);
      s.position.set((i * 97) % VIEW_W, 2 + ((i * 23) % 56));
      this.stars.push(s);
    }
    for (let i = 0; i < 5; i++) {
      const c = new Sprite(cloud);
      c.position.set(i * 83 + 20, 6 + ((i * 17) % 34));
      this.clouds.push(c);
    }
    this.skyLayer.addChild(new Graphics(), ...this.stars, this.sun, this.moon, ...this.clouds);
  }

  private paintSky(world: World): void {
    const phase = dayPhase(world.minutes);
    const hour = Math.floor((world.minutes % 1440) / 60);
    const sunX = Math.min(VIEW_W - 12, Math.max(2, (((world.minutes % 1440) / 60 - 5) / 14) * (VIEW_W - 14)));
    this.sun.visible = phase !== "night" && !OVERCAST.includes(world.weather);
    // A low arc: near the horizon in the morning and evening, high at noon.
    this.sun.position.set(sunX, Math.round(44 - Math.sin((sunX / VIEW_W) * Math.PI) * 38));
    this.moon.visible = phase === "night";
    this.moon.position.set(VIEW_W * 0.7, 9);
    for (const s of this.stars) s.visible = phase === "night";
    const key = `${phase}|${world.weather}|${hour}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const g = this.skyLayer.children[0] as Graphics;
    const bands: Record<string, string[]> = {
      dawn: ["#8fb4dc", "#d9b9c4", "#f9c9a0", "#fde6cc"],
      day: ["#5fb0e2", "#86c6ec", "#aedcf4", "#dcf0fa"],
      dusk: ["#6a4a80", "#c9553f", "#ef8a4e", "#fbc878"],
      night: ["#0f1430", "#141a3a", "#1a2146", "#202852"],
    };
    g.clear();
    const colors = bands[phase].map((c) => (OVERCAST.includes(world.weather) ? mix(c, phase === "night" ? "#2a2f45" : "#9fabb6", 0.65) : c));
    // Twelve bands blended between the four colours.
    const steps = 12;
    const band = this.skyBottom / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i / (steps - 1)) * (colors.length - 1);
      const k = Math.min(colors.length - 2, Math.floor(t));
      g.rect(0, Math.round(band * i), VIEW_W, Math.ceil(band) + 1).fill(mix(colors[k], colors[k + 1], t - k));
    }
    for (const c of this.clouds) c.tint = ["雨", "台風"].includes(world.weather) ? 0x9aa3ad : phase === "night" ? 0x50587a : 0xffffff;
  }

  private paintLight(world: World): void {
    const phase = dayPhase(world.minutes);
    const areas = areasFor(world);
    const litRooms = world.home.rooms.filter((r) => world.members.some((m) => m.room === r && m.action !== "sleep"));
    const key = `${phase}|${litRooms.join(",")}|${this.bgKey}|${world.weather}`;
    if (key === this.lightKey) return;
    this.lightKey = key;
    const rooms = Object.entries(areas)
      .filter(([id]) => !isTown(id))
      .map(([id, a]) => ({ id, rect: toPx(a!), lit: litRooms.includes(id as never) }));
    replace(
      this.light,
      paintLighting({ phase, overcast: OVERCAST.includes(world.weather), rooms, road: toPx({ x: 0, ...ROAD_BAND, w: 100 }), lampXs: LAMP_XS }),
    );
  }

  private syncWeather(world: World): void {
    const kind = world.weather === "雪" ? "snow" : ["雨", "台風"].includes(world.weather) ? "rain" : "none";
    const key = `${kind}|${world.weather}|${this.bgKey}`;
    if (key === this.dropKey) return;
    this.dropKey = key;
    for (const d of this.drops) d.s.destroy();
    this.drops = [];
    if (kind === "none") return;
    const areas = areasFor(world);
    const street = toPx({ x: 0, y: TOWN_BAND.y, w: 100, h: TOWN_BAND.h + ROAD_BAND.h });
    const regions: Rect[] = [{ x: 0, y: 0, w: VIEW_W, h: street.y + street.h }];
    if (areas.garden) regions.push(toPx(areas.garden));
    const t = tex(
      kind === "snow"
        ? sprite(2, 2, (px) => px(0, 0, 2, 2, "#ffffff"), false)
        : sprite(1, 4, (px) => px(0, 0, 1, 4, "#a9c8e6"), false),
    );
    const storm = world.weather === "台風";
    for (let i = 0; i < (storm ? 160 : 110); i++) {
      const region = regions[i % 5 === 4 ? regions.length - 1 : 0];
      const s = new Sprite(t);
      s.position.set(region.x + Math.random() * region.w, region.y + Math.random() * region.h);
      s.alpha = kind === "snow" ? 0.95 : 0.7;
      this.fx.addChild(s);
      this.drops.push({ s, region, vx: kind === "snow" ? 4 : storm ? 40 : 8, vy: kind === "snow" ? 14 : 150 });
    }
  }

  /** One door per home room, on its back wall (a gate for the garden). */
  private placeDoors(areas: ReturnType<typeof areasFor>): void {
    for (const d of this.doors.values()) d.sprite.destroy();
    this.doors.clear();
    for (const id of HOME_ROOMS) {
      const a = areas[id as keyof typeof areas];
      if (!a) continue;
      const r = toPx(a);
      const wh = wallHeight(r);
      const gate = id === "garden";
      const { closed, open } = doorTextures(gate);
      const x = Math.round(r.x + Math.max(3, r.w * DOOR_AT[id]));
      const s = new Sprite(closed);
      s.anchor.set(0.5, 1);
      s.position.set(x, r.y + wh - (gate ? 2 : 1));
      this.doorLayer.addChild(s);
      this.doors.set(id, { sprite: s, closed, open, foot: { x, y: r.y + wh + 3 }, openFor: 0 });
      if (id === ENTRANCE_ROOM) {
        const e = entranceTextures();
        const ex = Math.round(r.x + r.w * ENTRANCE_AT);
        const es = new Sprite(e.closed);
        es.anchor.set(0.5, 1);
        es.position.set(ex, r.y + wh + 2); // the mat lies on the floor
        this.doorLayer.addChild(es);
        this.doors.set("entrance", { sprite: es, closed: e.closed, open: e.open, foot: { x: ex, y: r.y + wh + 5 }, openFor: 0 });
      }
    }
  }

  private openDoor(id: string | undefined): void {
    const d = id ? this.doors.get(id) : undefined;
    if (d) d.openFor = 0.7;
  }

  /**
   * The walk from one place to another. Inside the home people go out through their room's
   * door and come in through the other room's door; going out they leave by the door and
   * walk along the road.
   */
  private routeTo(actor: Actor, from: string, to: string, target: { x: number; y: number }): Waypoint[] {
    const fromDoor = this.doors.get(from);
    const toDoor = this.doors.get(to);
    const fromTown = from.length > 0 && isTown(from);
    const toTown = isTown(to);
    if (!from || from === to) return [target];
    if (fromTown && toTown) return [{ x: actor.x, y: this.walkY }, { x: target.x, y: this.walkY }, target];
    if (fromDoor && toDoor) {
      return [{ ...fromDoor.foot, enter: true, door: from }, { ...toDoor.foot, jump: true, door: to }, target];
    }
    const entrance = this.doors.get("entrance");
    const living = this.doors.get(ENTRANCE_ROOM);
    if (fromDoor && toTown && entrance && living) {
      // Leave the room, cross the living room, and go out through the front door.
      const toLiving: Waypoint[] = from === ENTRANCE_ROOM ? [] : [{ ...fromDoor.foot, enter: true, door: from }, { ...living.foot, jump: true, door: ENTRANCE_ROOM }];
      return [
        ...toLiving,
        { ...entrance.foot, enter: true, door: "entrance" },
        { x: entrance.foot.x, y: this.roadY + 3, jump: true },
        { x: entrance.foot.x, y: this.walkY },
        { x: target.x, y: this.walkY },
        target,
      ];
    }
    if (fromTown && toDoor && entrance && living) {
      // Come home along the road, in at the front door, then on to the room.
      const toRoom: Waypoint[] = to === ENTRANCE_ROOM ? [] : [{ ...living.foot, enter: true, door: ENTRANCE_ROOM }, { ...toDoor.foot, jump: true, door: to }];
      return [
        { x: actor.x, y: this.walkY },
        { x: entrance.foot.x, y: this.walkY },
        { x: entrance.foot.x, y: this.roadY + 3, enter: true },
        { ...entrance.foot, jump: true, door: "entrance" },
        ...toRoom,
        target,
      ];
    }
    if (fromTown !== toTown) return [{ x: actor.x, y: this.walkY }, { x: target.x, y: this.walkY }, target];
    return [target];
  }

  /* -------------------------- characters -------------------------- */

  private targetOf(m: Member, spot: { x: number; area: string }, areas: ReturnType<typeof areasFor>): { x: number; y: number } {
    const a = areas[spot.area as keyof typeof areas];
    if (!a) return { x: VIEW_W / 2, y: this.roadY };
    const r = toPx(a);
    const x = (spot.x / 100) * VIEW_W;
    if (placeOf(m)) return { x, y: r.y + r.h - 5 };
    const wh = wallHeight(r);
    const depth = hash(`${m.id}:${m.action}`) * Math.max(0, r.h - wh - 14);
    return { x, y: r.y + wh + 10 + depth };
  }

  private syncActors(world: World): void {
    const spots = layout(world);
    const areas = areasFor(world);
    const seated = new Map<string, number>();
    const alive = new Set(world.members.map((m) => m.id));
    for (const [id, actor] of this.actors) {
      if (!alive.has(id)) {
        actor.body.destroy({ children: true });
        (actor.label as Text & { bg?: Graphics }).bg?.destroy();
        actor.label.destroy();
        actor.bubble.destroy({ children: true });
        actor.zz.destroy();
        this.actors.delete(id);
      }
    }
    for (const m of world.members) {
      const spot = spots.get(m.id);
      if (!spot) continue;
      // Furniture comes first: sofa, bed, table. Everyone else stands where the layout says.
      const kind = m.role === "ロボット" ? "robot" : m.role === "犬" || m.role === "猫" ? "pet" : "human";
      let seat: Seat | null = null;
      const box = areas[spot.area as keyof typeof areas];
      if (box && !isTown(spot.area)) {
        const group = `${spot.area}|${m.action === "rest" ? "sleep" : m.action}|${kind}`;
        const n = seated.get(group) ?? 0;
        seated.set(group, n + 1);
        seat = seatFor(spot.area, m.action, n, kind, toPx(box));
      }
      const target = seat ? { x: seat.x, y: seat.y } : this.targetOf(m, { x: spot.x, area: spot.area }, areas);
      let actor = this.actors.get(m.id);
      if (!actor) {
        actor = this.createActor(m, target);
        this.actors.set(m.id, actor);
      }
      actor.member = m;
      actor.seat = seat;
      actor.frames = framesFor(m);
      const last = actor.path.length ? actor.path[actor.path.length - 1] : { x: actor.x, y: actor.y };
      if (Math.abs(last.x - target.x) > 0.5 || Math.abs(last.y - target.y) > 0.5) {
        // Already fading through a door: finish that, then go straight to the new spot.
        actor.path = actor.fadingOut ? [{ ...actor.path[0], jump: true }, target] : this.routeTo(actor, actor.area, spot.area, target);
        actor.fadingOut = false;
      }
      actor.area = spot.area;
      actor.label.text = m.name;
      const says = m.says && m.action === "talk" ? m.says : "";
      actor.bubbleText.text = says;
      actor.bubble.visible = !!says;
      if (says) {
        const w = actor.bubbleText.width + 12;
        const h = actor.bubbleText.height + 8;
        actor.bubbleBg.clear().roundRect(0, 0, w, h, 6).fill(0xffffff).stroke({ color: 0x1f1a17, width: 2 });
        actor.bubbleBg.moveTo(w / 2 - 4, h).lineTo(w / 2, h + 6).lineTo(w / 2 + 4, h).fill(0xffffff);
        actor.bubbleText.position.set(6, 4);
      }
    }
  }

  private createActor(m: Member, at: { x: number; y: number }): Actor {
    const frames = framesFor(m);
    const body = new Container();
    const shadow = new Sprite(tex(sprite(12, 3, (px) => {
      px(2, 0, 8, 3, "rgba(0,0,0,0.25)");
      px(0, 1, 12, 1, "rgba(0,0,0,0.25)");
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
    body.addChild(shadow, s, prop);
    this.people.addChild(body);
    const label = new Text({ text: m.name, style: { fontFamily: "BIZ UDGothic, Hiragino Sans, Noto Sans JP, sans-serif", fontSize: 11, fill: 0x1f1a17, fontWeight: "bold", padding: 2 } });
    label.anchor.set(0.5, 0);
    const labelBg = new Graphics();
    this.ui.addChild(labelBg);
    (label as Text & { bg?: Graphics }).bg = labelBg;
    const bubbleBg = new Graphics();
    const bubbleText = new Text({ text: "", style: { fontFamily: "BIZ UDGothic, Hiragino Sans, Noto Sans JP, sans-serif", fontSize: 12, fill: 0x1f1a17, wordWrap: true, wordWrapWidth: 170, breakWords: true } });
    const bubble = new Container();
    bubble.addChild(bubbleBg, bubbleText);
    bubble.visible = false;
    const zz = new Text({ text: "Zz", style: { fontFamily: "monospace", fontSize: 13, fill: 0xdfe4ff, stroke: { color: 0x1f1a17, width: 2 }, fontWeight: "bold" } });
    zz.visible = false;
    this.ui.addChild(label, zz, bubble);
    return { id: m.id, body, prop, seat: null, nextParticle: 0, sprite: s, shadow, label, bubble, bubbleText, bubbleBg, zz, x: at.x, y: at.y, path: [], alpha: 1, fadingOut: false, facing: 1, area: "", frames, member: m, clock: Math.random() * 3, blinkAt: 2 + Math.random() * 3 };
  }

  /* -------------------------- per-frame -------------------------- */

  private step(dt: number): void {
    if (!this.world) return;
    const S = this.scale;
    this.clock += dt;
    this.stepScenery(dt);
    for (const c of this.clouds) {
      c.x += dt * (["台風"].includes(this.world.weather) ? 30 : 3);
      if (c.x > VIEW_W) c.x = -24;
    }
    for (const d of this.drops) {
      d.s.x += d.vx * dt;
      d.s.y += d.vy * dt;
      if (d.s.y > d.region.y + d.region.h) {
        d.s.y = d.region.y;
        d.s.x = d.region.x + Math.random() * d.region.w;
      }
      if (d.s.x > d.region.x + d.region.w) d.s.x = d.region.x;
    }
    for (const d of this.doors.values()) {
      d.openFor = Math.max(0, d.openFor - dt);
      d.sprite.texture = d.openFor > 0 ? d.open : d.closed;
    }
    for (const a of this.actors.values()) {
      a.clock += dt;
      let moving = false;
      const next = a.path[0];
      if (a.fadingOut) {
        a.alpha -= dt * FADE_SPEED;
        if (a.alpha <= 0) {
          a.alpha = 0;
          a.fadingOut = false;
          a.path.shift();
        }
      } else if (next?.jump) {
        a.x = next.x;
        a.y = next.y;
        this.openDoor(next.door);
        a.path.shift();
      } else if (next) {
        const dx = next.x - a.x;
        const dy = next.y - a.y;
        const dist = Math.hypot(dx, dy);
        const stepLen = WALK_SPEED * dt * (a.path.length > 1 ? 1.6 : 1);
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
        }
      }
      const m = a.member;
      const settled = !moving && a.path.length === 0;
      const pose: PoseKind = settled && a.seat ? a.seat.pose : "stand";
      const asleep = pose === "sleep";
      const held = m.role === "犬" || m.role === "猫" ? null : heldFor(m.action);
      // Things for work and school are carried on the way; tools appear once people get there.
      const carrying = held && (settled || isTown(a.area)) ? held : null;
      const pet = m.role === "犬" || m.role === "猫";
      if (a.clock > a.blinkAt) a.blinkAt = a.clock + 2.5 + Math.random() * 3;
      const blink = a.blinkAt - a.clock < 0.12 ? 1 : 0;
      let frame: HTMLCanvasElement;
      if (moving) frame = a.frames.walk[Math.floor(a.clock * 8) % 4];
      else if (asleep) frame = a.frames.sleep[Math.floor(a.clock * 0.8) % 2];
      else if (pose === "sit") frame = a.frames.sit[blink];
      else if (m.action === "talk" && m.says) frame = a.frames.talk[Math.floor(a.clock * 6) % 2];
      else if (carrying && carrying.dx === 0) frame = a.frames.hold[blink];
      else frame = a.frames.front[blink];
      a.sprite.texture = tex(frame);
      // Pets keep facing the way they last walked; people turn back to the viewer.
      a.sprite.scale.x = moving || pet ? a.facing : 1;
      a.sprite.tint = this.night && isTown(a.area) && a.y <= this.roadY ? 0x9aa2cc : 0xffffff;
      // A slow breath while standing still keeps everyone alive.
      const breathe = settled && pose === "stand" && !pet && Math.sin(a.clock * 2.2) > 0.75 ? 1 : 0;
      a.body.position.set(Math.round(a.x), Math.round(a.y) + breathe);
      a.body.zIndex = settled && a.seat ? a.seat.z : a.y;
      a.shadow.visible = pose === "stand";
      a.shadow.y = -breathe;
      a.prop.visible = !!carrying && !asleep;
      if (carrying) {
        const wave = Math.sin(a.clock * 7);
        a.prop.texture = tex(carrying.img);
        const side = moving ? -a.facing : 1;
        a.prop.x = carrying.dx * side + (carrying.motion === "sweep" ? Math.round(wave * 2) : 0);
        a.prop.y = carrying.dy + (carrying.motion === "toss" ? -Math.round(Math.max(0, wave) * 4) : carrying.motion === "bounce" ? -Math.round(Math.max(0, wave) * 2) : 0);
        a.prop.rotation = carrying.motion === "sweep" ? wave * 0.22 : 0;
        if (settled && carrying.particle && a.clock > a.nextParticle) {
          a.nextParticle = a.clock + (carrying.every ?? 1);
          this.emit(carrying.particle, a.x + a.prop.x + (carrying.particle === "water" ? -5 : 0), a.y + a.prop.y + (carrying.particle === "dust" ? 8 : -3));
        }
      }
      if (settled && m.action === "talk" && m.feelings.joy > 60 && a.clock > a.nextParticle) {
        a.nextParticle = a.clock + 2.4;
        this.emit("heart", a.x + 7, a.y - a.sprite.height + 2);
      }
      if (!a.fadingOut && a.alpha < 1) a.alpha = Math.min(1, a.alpha + dt * FADE_SPEED);
      a.body.alpha = a.alpha;
      const shown = a.alpha > 0.5;
      const top = a.y - a.sprite.height;
      // Keep the name inside the canvas: near the bottom edge it goes above the head instead.
      const below = (a.y + 1) * S;
      const ly = below + a.label.height + 2 > VIEW_H * S ? (a.y - a.sprite.height - 2) * S - a.label.height : below;
      a.label.position.set(a.x * S, ly);
      a.label.scale.set(Math.min(1, Math.max(0.6, S / 4)));
      a.label.visible = shown && (!asleep || a.id === this.selectedId);
      const bg = (a.label as Text & { bg?: Graphics }).bg!;
      bg.visible = a.label.visible;
      if (bg.visible) {
        const w = a.label.width + 8;
        bg.clear().roundRect(a.x * S - w / 2, ly - 1, w, a.label.height + 2, 4).fill({ color: a.id === this.selectedId ? 0xf08a24 : 0xffffff, alpha: 0.9 });
      }
      a.zz.visible = asleep && shown;
      a.bubble.alpha = a.alpha;
      if (asleep) a.zz.position.set((a.x + 4) * S, (top - 6 + Math.sin(a.clock * 2) * 2) * S);
      a.bubble.scale.set(Math.min(1, Math.max(0.6, S / 4)));
      // Clamp the bubble horizontally so it never runs off the canvas.
      const bx = Math.min(Math.max(0, a.x * S - a.bubble.width / 2), VIEW_W * S - a.bubble.width);
      a.bubble.position.set(bx, (top - 4) * S - a.bubble.height);
      if (a.id === this.selectedId) {
        this.arrow.visible = true;
        this.arrow.position.set(Math.round(a.x - 2), Math.round(top - 6 + Math.sin(a.clock * 5)));
      }
    }
    if (!this.selectedId || !this.actors.has(this.selectedId)) this.arrow.visible = false;
  }

  /** Things that move on their own: TV and stove, particles, falling petals and leaves, cars. */
  private stepScenery(dt: number): void {
    const world = this.world!;
    for (const f of this.animated) {
      const used = [...this.actors.values()].some((a) => a.member.action === f.use && a.path.length === 0);
      f.sprite.texture = used ? f.frames.on[Math.floor(this.clock * (f.use === "tv" ? 0.9 : 6)) % 2] : f.frames.off;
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
      const areas = areasFor(world);
      const homes = [areas.park && world.home.area !== "海辺の町" ? toPx(areas.park) : null, areas.garden ? toPx(areas.garden) : null].filter((r) => r !== null);
      const r = homes[Math.floor(Math.random() * homes.length)];
      if (r) this.emit(season === "春" ? "petal" : "leaf", r.x + Math.random() * (r.w - 30), r.y + r.h - 46 + Math.random() * 10);
    }
    if (this.car) {
      this.car.s.x += this.car.v * dt;
      if (this.car.s.x < -30 || this.car.s.x > VIEW_W + 30) {
        this.car.s.destroy();
        this.car = null;
        this.nextCar = this.clock + (this.night ? 14 : 5) + Math.random() * 9;
      }
    } else if (this.clock > this.nextCar && world.weather !== "台風") {
      const right = Math.random() < 0.5;
      const s = new Sprite(tex(carImage(this.carCount++)));
      s.anchor.set(0.5, 1);
      s.scale.x = right ? 1 : -1;
      s.position.set(right ? -26 : VIEW_W + 26, Math.round(this.roadY + 4));
      s.zIndex = this.roadY + 4;
      s.tint = this.night ? 0x8a92bc : 0xffffff;
      this.people.addChild(s);
      this.car = { s, v: right ? 58 : -58 };
    }
  }

  private emit(kind: ParticleKind, x: number, y: number): void {
    if (this.particles.length > 80) return;
    const p = PARTICLES[kind];
    const s = new Sprite(tex(p.img()));
    s.anchor.set(0.5);
    s.position.set(x, y);
    this.fx.addChild(s);
    this.particles.push({ s, x, vx: p.vx, vy: p.vy, life: p.life, max: p.life, sway: p.sway });
  }
}

function blank(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = VIEW_W;
  c.height = VIEW_H;
  return c;
}

/** Swaps a layer's painting and frees the old one. */
function replace(layer: Sprite, canvas: HTMLCanvasElement): void {
  const old = layer.texture;
  const next = Texture.from(canvas);
  next.source.scaleMode = "nearest";
  layer.texture = next;
  if (old && old !== Texture.EMPTY) old.destroy(true);
}

/** A canvas holding only the town's windows, lit for the night (about two in three). */
function litWindows(ctx: CanvasRenderingContext2D): HTMLCanvasElement {
  const src = ctx.getImageData(0, 0, VIEW_W, VIEW_H);
  const out = blank();
  const octx = out.getContext("2d")!;
  const rgb = [GLASS, GLASS_SHINE].map((c) => parseInt(c.slice(1), 16));
  for (let y = 0; y < VIEW_H; y++)
    for (let x = 0; x < VIEW_W; x++) {
      const i = (y * VIEW_W + x) * 4;
      if (!src.data[i + 3]) continue;
      const c = (src.data[i] << 16) | (src.data[i + 1] << 8) | src.data[i + 2];
      if (!rgb.includes(c) || (Math.floor(x / 6) * 7 + Math.floor(y / 7) * 5) % 3 === 0) continue;
      octx.fillStyle = c === rgb[1] ? "#fff0b8" : "#ffd274";
      octx.fillRect(x, y, 1, 1);
    }
  return out;
}

function mix(a: string, b: string, t: number): string {
  const p = (c: string, s: number) => (parseInt(c.slice(1), 16) >> s) & 255;
  const ch = (s: number) => Math.round(p(a, s) + (p(b, s) - p(a, s)) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}

function isTown(area: string): boolean {
  return ["school", "office", "shop", "park", "cafe", "away"].includes(area);
}

