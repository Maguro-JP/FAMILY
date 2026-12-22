/**
 * The house-and-town view drawn with PixiJS in pixel art.
 * The world (src/sim) stays the source of truth; this class only shows it:
 * people walk to where the rules put them (along the road when they go out),
 * light follows the time of day, and weather falls outside.
 */
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Member, World } from "../../sim/types";
import { placeOf } from "../../sim/world";
import { areasFor, dayPhase, layout, ROAD_BAND, TOWN_BAND } from "../House";
import { sprite, tone } from "./art";
import { framesFor, type CharacterFrames } from "./characters";
import { paintBackdrop, paintRoom, paintTown, SKY_H, toPx, VIEW_H, VIEW_W, wallHeight, type Rect } from "./scenery";


const WALK_SPEED = 46; // view pixels per second
const textures = new WeakMap<HTMLCanvasElement, Texture>();
function tex(canvas: HTMLCanvasElement): Texture {
  let t = textures.get(canvas);
  if (!t) {
    t = Texture.from(canvas);
    t.source.scaleMode = "nearest"; // crisp pixels; text keeps smooth scaling
    textures.set(canvas, t);
  }
  return t;
}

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
}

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

interface Door {
  sprite: Sprite;
  closed: Texture;
  open: Texture;
  /** Where people stand when they use it. */
  foot: { x: number; y: number };
  openFor: number;
}

const HOME_ROOMS = ["bedroom", "kids", "study", "living", "kitchen", "garden"];
/** Where the door sits along each room's back wall (fraction of the width), chosen to miss the furniture. */
const DOOR_AT: Record<string, number> = { bedroom: 0.69, kids: 0.68, study: 0.68, living: 0.86, kitchen: 0.25, garden: 0.05 };
const FADE_SPEED = 5; // alpha per second

/** The front door (玄関) is in the living room, which every home has. */
const ENTRANCE_ROOM = "living";
const ENTRANCE_AT = 0.43;

function entranceTextures(): { closed: Texture; open: Texture } {
  const draw = (open: boolean) => sprite(16, 22, (px) => {
    px(1, 0, 14, 2, "#5a3a26"); // little roof over the door
    px(2, 2, 12, 17, "#5a3a26"); // frame
    if (open) {
      px(3, 3, 10, 16, "#f6e7b8"); // daylight outside
      px(3, 13, 10, 6, "#9fc6e0");
      px(3, 3, 3, 16, "#c8412c"); // door swung open
      px(3, 3, 1, 16, "#e8604a");
    } else {
      px(3, 3, 10, 16, "#c8412c");
      px(5, 5, 6, 4, "#9fd0ee"); // small window
      px(5, 5, 6, 1, "#ffffff");
      px(4, 11, 8, 1, "#a8321f");
      px(11, 12, 1, 2, "#f2c14e"); // handle
    }
    px(0, 19, 16, 3, "#7d8f5a"); // door mat
    px(1, 20, 2, 1, "#2c2c2c"); // shoes on the mat
    px(4, 20, 2, 1, "#2c2c2c");
  });
  return { closed: tex(draw(false)), open: tex(draw(true)) };
}

function doorTextures(gate: boolean): { closed: Texture; open: Texture } {
  if (gate) {
    const draw = (open: boolean) => sprite(10, 12, (px) => {
      px(0, 0, 1, 12, "#e0d8c6");
      px(9, 0, 1, 12, "#e0d8c6");
      if (open) {
        px(1, 2, 2, 9, "#f4efe4");
      } else {
        for (let x = 1; x < 9; x += 2) px(x, 2, 1, 10, "#f4efe4");
        px(1, 4, 8, 1, "#f4efe4");
        px(1, 9, 8, 1, "#f4efe4");
      }
    }, false);
    return { closed: tex(draw(false)), open: tex(draw(true)) };
  }
  const draw = (open: boolean) => sprite(10, 17, (px) => {
    px(0, 0, 10, 17, "#7a5236"); // frame
    if (open) {
      px(1, 1, 8, 16, "#2a2230"); // dark hallway behind
      px(1, 12, 8, 5, "#3a3040");
      px(1, 1, 2, 16, "#b9875a"); // door swung inward
      px(1, 1, 1, 16, "#d4a372");
    } else {
      px(1, 1, 8, 16, "#b9875a");
      px(2, 2, 6, 6, "#c99566");
      px(2, 10, 6, 6, "#c99566");
      px(2, 2, 6, 1, "#d4a372");
      px(2, 10, 6, 1, "#d4a372");
      px(7, 9, 1, 1, "#f2c14e"); // knob
    }
  });
  return { closed: tex(draw(false)), open: tex(draw(true)) };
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
  private light = new Graphics();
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
    this.root.addChild(this.skyLayer, this.background, this.doorLayer, this.people, this.fx, this.light);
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
    const key = `${world.home.kind}|${world.home.area}|${world.home.rooms.join(",")}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    const canvas = document.createElement("canvas");
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ctx = canvas.getContext("2d")!;
    const areas = areasFor(world);
    // road between house and town
    const road = toPx({ x: 0, ...ROAD_BAND, w: 100 });
    this.roadY = road.y + road.h / 2;
    const townTop = toPx({ x: 0, ...TOWN_BAND, w: 100 });
    ctx.fillStyle = "#dbe9f3";
    ctx.fillRect(0, townTop.y, VIEW_W, townTop.h);
    paintBackdrop(ctx, townTop.y + 2, townTop.h - 12, world.home.area);
    for (const [id, a] of Object.entries(areas)) {
      const r = toPx(a!);
      if (["school", "office", "shop", "park", "cafe", "away"].includes(id)) paintTown(ctx, id as never, r, world.home.area);
      else paintRoom(ctx, id as never, r);
    }
    ctx.fillStyle = "#3b3b3e";
    ctx.fillRect(0, road.y, VIEW_W, road.h);
    ctx.fillStyle = "#f4efe4";
    for (let x = 4; x < VIEW_W; x += 16) ctx.fillRect(x, Math.round(this.roadY), 8, 1);
    ctx.fillStyle = "#1f1a17";
    ctx.fillRect(0, road.y, VIEW_W, 1);
    ctx.fillRect(0, road.y + road.h - 1, VIEW_W, 1);
    this.placeDoors(areas);
    const old = this.background.texture;
    this.background.texture = Texture.from(canvas);
    this.background.texture.source.scaleMode = "nearest";
    if (old && old !== Texture.EMPTY) old.destroy(true);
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
    for (let i = 0; i < 18; i++) {
      const s = new Sprite(star);
      s.position.set((i * 97) % VIEW_W, 2 + ((i * 7) % (SKY_H - 4)));
      this.stars.push(s);
    }
    for (let i = 0; i < 3; i++) {
      const c = new Sprite(cloud);
      c.position.set(i * 140 + 30, 3 + i * 3);
      this.clouds.push(c);
    }
    this.skyLayer.addChild(new Graphics(), ...this.stars, this.sun, this.moon, ...this.clouds);
  }

  private paintSky(world: World): void {
    const phase = dayPhase(world.minutes);
    const hour = Math.floor((world.minutes % 1440) / 60);
    const sunX = Math.min(VIEW_W - 12, Math.max(2, (((world.minutes % 1440) / 60 - 5) / 14) * (VIEW_W - 14)));
    this.sun.visible = phase !== "night";
    this.sun.position.set(sunX, phase === "day" ? 4 : 8);
    this.moon.visible = phase === "night";
    this.moon.position.set(VIEW_W * 0.75, 5);
    for (const s of this.stars) s.visible = phase === "night";
    const key = `${phase}|${world.weather}|${hour}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const g = this.skyLayer.children[0] as Graphics;
    const bands: Record<string, string[]> = {
      dawn: ["#f7b98a", "#f9c9a0", "#fbd9b8", "#fde6cc"],
      day: ["#79bde6", "#8cc8ec", "#a0d2f0", "#b6dcf3"],
      dusk: ["#d9543a", "#e66d42", "#ef8a4e", "#f5a45b"],
      night: ["#0f1430", "#141a3a", "#1a2146", "#202852"],
    };
    g.clear();
    const colors = bands[phase].map((c) => (["雨", "台風", "くもり"].includes(world.weather) ? tone(c, 0.25) : c));
    colors.forEach((c, i) => g.rect(0, (SKY_H / 4) * i, VIEW_W, SKY_H / 4 + 1).fill(c));
    for (const c of this.clouds) c.tint = ["雨", "台風"].includes(world.weather) ? 0x9aa3ad : phase === "night" ? 0x50587a : 0xffffff;
  }

  private paintLight(world: World): void {
    const phase = dayPhase(world.minutes);
    const areas = areasFor(world);
    const litRooms = world.home.rooms.filter((r) => world.members.some((m) => m.room === r && m.action !== "sleep"));
    const key = `${phase}|${litRooms.join(",")}|${this.bgKey}|${world.weather}`;
    if (key === this.lightKey) return;
    this.lightKey = key;
    const g = this.light;
    g.clear();
    if (phase === "day") {
      if (["雨", "台風", "くもり"].includes(world.weather)) g.rect(0, SKY_H, VIEW_W, VIEW_H).fill({ color: 0x2a3340, alpha: 0.18 });
      return;
    }
    if (phase === "dawn" || phase === "dusk") {
      g.rect(0, SKY_H, VIEW_W, VIEW_H).fill({ color: phase === "dusk" ? 0xe8602c : 0xf4a070, alpha: 0.14 });
      return;
    }
    for (const [id, a] of Object.entries(areas)) {
      const r = toPx(a!);
      const lit = litRooms.includes(id as never);
      if (lit) {
        g.rect(r.x, r.y, r.w, r.h).fill({ color: 0x1a1430, alpha: 0.18 });
        g.circle(r.x + r.w / 2, r.y + 8, r.w * 0.45).fill({ color: 0xffd48a, alpha: 0.16 });
      } else {
        g.rect(r.x, r.y, r.w, r.h).fill({ color: 0x0b1030, alpha: id === "garden" ? 0.5 : 0.6 });
      }
    }
    const town = toPx({ x: 0, y: TOWN_BAND.y, w: 100, h: TOWN_BAND.h + ROAD_BAND.h });
    g.rect(0, town.y, VIEW_W, town.h).fill({ color: 0x0b1030, alpha: 0.5 });
    // street lamps
    for (let x = 30; x < VIEW_W; x += 64) g.circle(x, this.roadY, 10).fill({ color: 0xffd48a, alpha: 0.22 });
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
    const regions: Rect[] = [toPx({ x: 0, y: TOWN_BAND.y, w: 100, h: TOWN_BAND.h + ROAD_BAND.h })];
    if (areas.garden) regions.push(toPx(areas.garden));
    regions.push({ x: 0, y: 0, w: VIEW_W, h: SKY_H });
    const t = tex(
      kind === "snow"
        ? sprite(2, 2, (px) => px(0, 0, 2, 2, "#ffffff"), false)
        : sprite(1, 4, (px) => px(0, 0, 1, 4, "#a9c8e6"), false),
    );
    const storm = world.weather === "台風";
    for (let i = 0; i < (storm ? 160 : 110); i++) {
      const region = regions[i % regions.length];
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
        { x: entrance.foot.x, y: this.roadY, jump: true },
        { x: target.x, y: this.roadY },
        target,
      ];
    }
    if (fromTown && toDoor && entrance && living) {
      // Come home along the road, in at the front door, then on to the room.
      const toRoom: Waypoint[] = to === ENTRANCE_ROOM ? [] : [{ ...living.foot, enter: true, door: ENTRANCE_ROOM }, { ...toDoor.foot, jump: true, door: to }];
      return [
        { x: actor.x, y: this.roadY },
        { x: entrance.foot.x, y: this.roadY, enter: true },
        { ...entrance.foot, jump: true, door: "entrance" },
        ...toRoom,
        target,
      ];
    }
    if (fromTown !== toTown) return [{ x: actor.x, y: this.roadY }, { x: target.x, y: this.roadY }, target];
    return [target];
  }

  /* -------------------------- characters -------------------------- */

  private targetOf(m: Member, spot: { x: number; area: string }, areas: ReturnType<typeof areasFor>): { x: number; y: number } {
    const a = areas[spot.area as keyof typeof areas];
    if (!a) return { x: VIEW_W / 2, y: this.roadY };
    const r = toPx(a);
    const x = (spot.x / 100) * VIEW_W;
    if (placeOf(m)) return { x, y: r.y + r.h - 7 };
    const wh = wallHeight(r);
    const depth = hash(`${m.id}:${m.action}`) * Math.max(0, r.h - wh - 14);
    return { x, y: r.y + wh + 10 + depth };
  }

  private syncActors(world: World): void {
    const spots = layout(world);
    const areas = areasFor(world);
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
      const target = this.targetOf(m, { x: spot.x, area: spot.area }, areas);
      let actor = this.actors.get(m.id);
      if (!actor) {
        actor = this.createActor(m, target);
        this.actors.set(m.id, actor);
      }
      actor.member = m;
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
    body.addChild(shadow, s);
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
    return { id: m.id, body, sprite: s, shadow, label, bubble, bubbleText, bubbleBg, zz, x: at.x, y: at.y, path: [], alpha: 1, fadingOut: false, facing: 1, area: "", frames, member: m, clock: Math.random() * 3, blinkAt: 2 + Math.random() * 3 };
  }

  /* -------------------------- per-frame -------------------------- */

  private step(dt: number): void {
    if (!this.world) return;
    const S = this.scale;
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
      const asleep = m.action === "sleep" && !moving;
      let frame: HTMLCanvasElement;
      if (moving) frame = a.frames.walk[Math.floor(a.clock * 8) % 4];
      else if (asleep) frame = a.frames.sleep;
      else if (m.action === "talk" && m.says) frame = a.frames.talk[Math.floor(a.clock * 6) % 2];
      else {
        if (a.clock > a.blinkAt) a.blinkAt = a.clock + 2.5 + Math.random() * 3;
        frame = a.frames.front[a.blinkAt - a.clock < 0.12 ? 1 : 0];
      }
      a.sprite.texture = tex(frame);
      a.sprite.scale.x = moving ? a.facing : 1;
      // Busy hands: small bob while cooking, cleaning or playing.
      const busy = !moving && ["cook", "clean", "play", "garden"].includes(m.action) ? Math.round(Math.sin(a.clock * 10)) : 0;
      a.body.position.set(Math.round(a.x), Math.round(a.y) + busy);
      a.body.zIndex = a.y;
      a.shadow.visible = !asleep;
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
}

function isTown(area: string): boolean {
  return ["school", "office", "shop", "park", "cafe", "away"].includes(area);
}

