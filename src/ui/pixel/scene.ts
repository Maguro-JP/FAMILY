/**
 * The house-and-town view drawn with PixiJS in pixel art.
 * The world (src/sim) stays the source of truth; this class only shows it:
 * people walk to where the rules put them (along the road when they go out),
 * light follows the time of day, and weather falls outside.
 */
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Member, World } from "../../sim/types";
import { placeOf } from "../../sim/world";
import { areasFor, dayPhase, layout } from "../House";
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
  path: { x: number; y: number }[];
  facing: 1 | -1;
  area: string;
  frames: CharacterFrames;
  member: Member;
  clock: number;
  blinkAt: number;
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

  constructor(private host: HTMLElement, private onSelect: (id: string) => void) {}

  async start(): Promise<void> {
    await this.app.init({ resizeTo: this.host, antialias: false, background: "#1f1a17", autoDensity: true, resolution: window.devicePixelRatio || 1 });
    this.host.appendChild(this.app.canvas);
    this.root.addChild(this.skyLayer, this.background, this.people, this.fx, this.light);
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
    const road = toPx({ x: 0, y: 62, w: 100, h: 4 });
    this.roadY = road.y + road.h / 2;
    const townTop = toPx({ x: 0, y: 66, w: 100, h: 34 });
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
    const town = toPx({ x: 0, y: 62, w: 100, h: 38 });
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
    const regions: Rect[] = [toPx({ x: 0, y: 62, w: 100, h: 38 })];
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
        const leavesHome = (actor.area.length > 0 && isTown(actor.area)) !== isTown(spot.area);
        // Going out or coming home: walk down to the road, along it, then up to the destination.
        actor.path = leavesHome ? [{ x: actor.x, y: this.roadY }, { x: target.x, y: this.roadY }, target] : [target];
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
    return { id: m.id, body, sprite: s, shadow, label, bubble, bubbleText, bubbleBg, zz, x: at.x, y: at.y, path: [], facing: 1, area: "", frames, member: m, clock: Math.random() * 3, blinkAt: 2 + Math.random() * 3 };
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
    for (const a of this.actors.values()) {
      a.clock += dt;
      let moving = false;
      const next = a.path[0];
      if (next) {
        const dx = next.x - a.x;
        const dy = next.y - a.y;
        const dist = Math.hypot(dx, dy);
        const stepLen = WALK_SPEED * dt * (a.path.length > 1 ? 1.6 : 1);
        if (dist <= stepLen) {
          a.x = next.x;
          a.y = next.y;
          a.path.shift();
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
      a.sprite.alpha = 1;
      const top = a.y - a.sprite.height;
      // Keep the name inside the canvas: near the bottom edge it goes above the head instead.
      const below = (a.y + 1) * S;
      const ly = below + a.label.height + 2 > VIEW_H * S ? (a.y - a.sprite.height - 2) * S - a.label.height : below;
      a.label.position.set(a.x * S, ly);
      a.label.scale.set(Math.min(1, Math.max(0.6, S / 4)));
      a.label.visible = !asleep || a.id === this.selectedId;
      const bg = (a.label as Text & { bg?: Graphics }).bg!;
      bg.visible = a.label.visible;
      if (bg.visible) {
        const w = a.label.width + 8;
        bg.clear().roundRect(a.x * S - w / 2, ly - 1, w, a.label.height + 2, 4).fill({ color: a.id === this.selectedId ? 0xf08a24 : 0xffffff, alpha: 0.9 });
      }
      a.zz.visible = asleep;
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

