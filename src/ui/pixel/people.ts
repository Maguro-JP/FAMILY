/**
 * People, drawn as smooth shapes at several times the resolution of the rooms: a round head with
 * five hair styles seen from the front, the side and behind, on a small body that grows with age.
 * Arms and legs are separate limbs that swing from the shoulder and the hip.
 */
import { fineCanvas, sizedCanvas, tone } from "./art";
import castInfo from "./cast/cast.json";
import faceInfo from "./cast/faces.json";
import type { CharacterFrames, Person } from "./characters";

const W = 16;
/** Empty rows above the head, so buns, spikes and the walking bob are never cut off. */
const HEADROOM = 4;
const HEAD_H = 12;
/** Stride of the four walking frames: one leg ahead, together, the other ahead, together. */
const STEPS = [1, 0, -1, 0] as const;

type Ctx = CanvasRenderingContext2D;
type Mood = "smile" | "flat" | "sad";
type View = "front" | "side" | "back";
type Hair = Person["look"]["hairStyle"] | "baby";
interface Pose {
  step: -1 | 0 | 1;
  bob: number;
  blink?: boolean;
  mouth: Mood | "open";
  /** Eyes and mouth turned toward someone on the right. */
  turn?: boolean;
  /** Hands together in front. */
  hold?: boolean;
}
/** Rows of torso and legs, how wide the arms are, and how far an old back bends. */
interface Build {
  torso: number;
  legs: number;
  arm: 1 | 2;
  stoop: 0 | 1;
  baby: boolean;
}

function buildFor(m: Person): Build {
  const arm = m.sex === "female" ? 1 : 2;
  if (m.age < 3) return { torso: 3, legs: 0, arm: 1, stoop: 0, baby: true };
  if (m.age < 8) return { torso: 4, legs: 2, arm: 1, stoop: 0, baby: false };
  if (m.age < 14) return { torso: 5, legs: 4, arm: 1, stoop: 0, baby: false };
  if (m.age < 18) return { torso: 6, legs: 5, arm: 1, stoop: 0, baby: false };
  if (m.age < 70) return { torso: 7, legs: arm === 2 ? 6 : 5, arm, stoop: 0, baby: false };
  return { torso: 6, legs: 4, arm, stoop: 1, baby: false };
}

/* ------------------------------ shapes ------------------------------ */

const EYE = "#2b1d16";
const SHOE = "#4a372d";
const TROUSERS = ["#3b4a6b", "#5a4636", "#4a4a52", "#7a6a4a"];
const TAU = Math.PI * 2;

function hash(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** Fills a path and draws a thin edge in a darker shade of the same colour. */
function shape(g: Ctx, fill: string, path: () => void, edge = tone(fill, 0.48)): void {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = edge;
  g.lineWidth = 0.42;
  g.lineJoin = "round";
  g.stroke();
}
const box = (g: Ctx, fill: string, x: number, y: number, w: number, h: number, r: number) => shape(g, fill, () => g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)));
const oval = (g: Ctx, fill: string, x: number, y: number, rx: number, ry = rx) => shape(g, fill, () => g.ellipse(x, y, rx, ry, 0, 0, TAU));
function stroke(g: Ctx, color: string, width: number, path: () => void): void {
  g.beginPath();
  path();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.stroke();
}

/** An arm or a leg hanging from (x, y); a positive angle swings it toward the left. `end` paints the hand or the shoe. */
function limb(g: Ctx, fill: string, x: number, y: number, len: number, w: number, angle: number, end: (g: Ctx, len: number) => void): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  box(g, fill, -w / 2, 0, w, len, w / 2);
  end(g, len);
  g.restore();
}

interface Colors {
  skin: string;
  skinDark: string;
  hair: string;
  cloth: string;
  clothDark: string;
  clothLight: string;
  trim: string;
  legs: string;
  legsDark: string;
  /** 0 stripes, 1 cardigan, 2 a band across the chest, 3 a collar. */
  kind: number;
  skirt: number;
  shorts: boolean;
}

function colorsFor(m: Person, hair: string, b: Build): Colors {
  const { skin, outfit, accent, hairStyle } = m.look;
  const n = hash(`${outfit}${m.look.hair}${skin}`);
  const girl = m.sex === "female" && m.age >= 6 && hairStyle !== "short";
  const legs = TROUSERS[(n >>> 3) % TROUSERS.length];
  return {
    skin,
    skinDark: tone(skin, 0.14),
    hair,
    cloth: outfit,
    clothDark: tone(outfit, 0.24),
    clothLight: tone(outfit, -0.22),
    trim: accent === outfit ? tone(outfit, -0.5) : accent,
    legs,
    legsDark: tone(legs, 0.28),
    kind: n % 4,
    skirt: girl ? Math.min(b.legs, m.age >= 60 ? 4 : 3) : 0,
    shorts: !girl && m.age < 14,
  };
}

function person(m: Person, hair: string, view: View, pose: Pose, b: Build): HTMLCanvasElement {
  const h = HEADROOM + HEAD_H + b.torso + b.legs + 2;
  const c = colorsFor(m, hair, b);
  return fineCanvas(W + 2, h + 2, (g) => {
    g.translate(1, 1);
    const top = HEADROOM + pose.bob + b.stoop;
    const bodyTop = HEADROOM + pose.bob + HEAD_H - 1;
    const legTop = HEADROOM + HEAD_H - 1 + b.torso;
    const cx = 8 + (view === "side" ? b.stoop : 0);
    const style: Hair = b.baby ? "baby" : m.look.hairStyle;
    if (view === "side") sideBody(g, c, b, pose, bodyTop, legTop);
    else frontBody(g, c, b, pose, bodyTop, legTop, view === "back");
    if (view === "front") frontHead(g, m, c, pose, style, cx, top);
    else if (view === "side") sideHead(g, m, c, pose, style, cx, top);
    else backHead(g, c, style, cx, top);
  });
}

/* ------------------------------ heads ------------------------------ */

const SPIKES = [-3.6, -1.9, -0.4, -2.6, 2.6, -1.7];
function spikes(g: Ctx, c: Colors, cx: number, t: number): void {
  shape(g, c.hair, () => {
    g.moveTo(cx - 5.6, t + 3);
    for (let i = 0; i < SPIKES.length; i += 2) {
      g.lineTo(cx + SPIKES[i], t + SPIKES[i + 1]);
      g.lineTo(cx + SPIKES[i] + 1.5, t + 1.2);
    }
    g.lineTo(cx + 5.6, t + 3);
  });
}
function shine(g: Ctx, c: Colors, cx: number, t: number): void {
  stroke(g, tone(c.hair, -0.3), 0.6, () => g.arc(cx - 0.6, t + 4.6, 4.2, Math.PI * 1.2, Math.PI * 1.55));
}

function frontHead(g: Ctx, m: Person, c: Colors, pose: Pose, style: Hair, cx: number, t: number): void {
  const [L, R] = [cx - 6.05, cx + 6.05];
  if (style === "long") box(g, tone(c.hair, 0.16), cx - 6.8, t + 1.5, 13.6, 15, 3.2);
  if (style === "bob") box(g, tone(c.hair, 0.16), cx - 6.9, t + 1.5, 13.8, 10.8, 3.6);
  if (style === "bun") oval(g, c.hair, cx, t - 1.1, 2.4, 2.2);
  if (style === "spiky") spikes(g, c, cx, t);
  box(g, tone(c.skin, 0.16), cx - 1.4, t + 10.2, 2.8, 2, 0.6); // neck
  for (const s of [-1, 1]) oval(g, c.skin, cx + s * 5.7, t + 6.9, 0.95, 1.2);
  oval(g, c.skin, cx, t + 5.9, 5.7, 5.65);
  face(g, m, pose, cx, t);
  if (style === "baby") {
    stroke(g, c.hair, 0.7, () => {
      g.moveTo(cx - 1.2, t + 0.6);
      g.quadraticCurveTo(cx - 0.4, t - 1.8, cx + 1.2, t - 0.6);
    });
    return;
  }
  shape(g, c.hair, () => {
    g.moveTo(L, t + 6.4);
    g.bezierCurveTo(L - 0.4, t - 2.9, R + 0.4, t - 2.9, R, t + 6.4);
    if (style === "bob") {
      g.quadraticCurveTo(R - 0.9, t + 4.4, R - 1.4, t + 4.5);
      g.quadraticCurveTo(cx, t + 4.9, L + 1.4, t + 4.5);
    } else if (style === "long") {
      g.quadraticCurveTo(cx + 4.4, t + 5.2, cx + 0.4, t + 2.2);
      g.quadraticCurveTo(cx - 3.6, t + 5.4, L, t + 6.4);
    } else if (style === "spiky") {
      for (const [x, y] of [[4.4, 3.3], [3, 5.1], [1.6, 3.3], [0, 5.3], [-1.6, 3.3], [-3.2, 5.1], [-4.6, 3.4]]) g.lineTo(cx + x, t + y);
    } else {
      g.quadraticCurveTo(R - 0.5, t + 3.8, R - 2, t + 3.5);
      g.quadraticCurveTo(cx + 1.4, t + 4.9, cx - 1.6, t + 3.1);
      g.quadraticCurveTo(cx - 3.6, t + 4.6, L + 1.2, t + 3.8);
    }
    g.quadraticCurveTo(L + 0.3, t + 4.6, L, t + 6.4);
  });
  shine(g, c, cx, t);
}

function face(g: Ctx, m: Person, pose: Pose, cx: number, t: number): void {
  const x = cx + (pose.turn ? 0.7 : 0);
  const skin = m.look.skin;
  const lip = tone(skin, 0.45);
  if (pose.mouth === "smile" || m.age < 14) {
    g.fillStyle = "rgba(238, 120, 110, 0.34)";
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + s * 3.7, t + 8.6, 1.15, 0.75, 0, 0, TAU);
      g.fill();
    }
  }
  for (const s of [-1, 1]) {
    const ex = x + s * 2.5;
    if (pose.blink) stroke(g, EYE, 0.45, () => g.arc(ex, t + 6.7, 0.85, 0.15 * Math.PI, 0.85 * Math.PI));
    else {
      g.fillStyle = EYE;
      g.beginPath();
      g.ellipse(ex, t + 7, 0.82, 1.2, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(ex - 0.26, t + 6.5, 0.32, 0, TAU);
      g.fill();
    }
    if (m.age >= 65) stroke(g, "#6f6863", 0.32, () => g.arc(ex, t + 7, 1.75, 0, TAU));
  }
  if (m.age >= 65) stroke(g, "#6f6863", 0.32, () => (g.moveTo(x - 0.75, t + 6.8), g.lineTo(x + 0.75, t + 6.8)));
  if (m.sickDays > 0) {
    stroke(g, "#d9dcdf", 0.35, () => (g.moveTo(x - 5.4, t + 7.6), g.lineTo(x + 5.4, t + 7.6)));
    box(g, "#f6f6f4", x - 2.9, t + 7.9, 5.8, 3.1, 1);
  } else if (pose.mouth === "open") oval(g, "#8a3229", x, t + 9.6, 0.95, 1.05);
  else if (pose.mouth === "smile") stroke(g, lip, 0.45, () => g.arc(x, t + 8.7, 1.25, 0.18 * Math.PI, 0.82 * Math.PI));
  else if (pose.mouth === "sad") stroke(g, lip, 0.45, () => g.arc(x, t + 10.5, 1.1, 1.2 * Math.PI, 1.8 * Math.PI));
  else stroke(g, lip, 0.45, () => (g.moveTo(x - 0.9, t + 9.5), g.lineTo(x + 0.9, t + 9.5)));
  if (m.feelings.sorrow >= 60) for (const s of [-1, 1]) oval(g, "#8fc0f5", x + s * 2.9, t + 8.9, 0.42, 0.7);
}

function backHead(g: Ctx, c: Colors, style: Hair, cx: number, t: number): void {
  box(g, tone(c.skin, 0.16), cx - 1.4, t + 10.2, 2.8, 2, 0.6);
  for (const s of [-1, 1]) oval(g, c.skin, cx + s * 5.7, t + 6.9, 0.95, 1.2);
  if (style === "baby") {
    oval(g, c.skin, cx, t + 5.9, 5.7, 5.65);
    stroke(g, c.hair, 0.7, () => (g.moveTo(cx - 1.2, t + 0.6), g.quadraticCurveTo(cx + 0.4, t - 1.8, cx + 1.2, t - 0.6)));
    return;
  }
  if (style === "bun") oval(g, c.hair, cx, t - 1.1, 2.4, 2.2);
  if (style === "spiky") spikes(g, c, cx, t);
  if (style === "long") box(g, c.hair, cx - 6.8, t + 1.5, 13.6, 15, 3.2);
  else if (style === "bob") box(g, c.hair, cx - 6.9, t + 0.4, 13.8, 11.9, 4.6);
  shape(g, c.hair, () => g.ellipse(cx, t + 5.5, 6.1, 5.9, 0, 0, TAU), style === "long" || style === "bob" ? c.hair : undefined);
  shine(g, c, cx, t);
}

/** In profile, facing right. */
function sideHead(g: Ctx, m: Person, c: Colors, pose: Pose, style: Hair, cx: number, t: number): void {
  if (style === "long") box(g, tone(c.hair, 0.1), cx - 7, t + 2, 6.4, 14.5, 2.6);
  if (style === "bob") box(g, tone(c.hair, 0.1), cx - 7.1, t + 2, 7, 10.2, 3);
  if (style === "bun") oval(g, c.hair, cx - 5, t + 0.4, 2.3, 2.1);
  if (style === "spiky") spikes(g, c, cx - 0.6, t);
  box(g, tone(c.skin, 0.16), cx - 1.6, t + 10.2, 2.8, 2, 0.6);
  oval(g, c.skin, cx + 5.5, t + 7.5, 0.85, 0.75); // nose
  oval(g, c.skin, cx, t + 5.9, 5.65, 5.65);
  g.fillStyle = c.skin;
  g.fillRect(cx + 4.4, t + 6.9, 1.1, 1.2); // joins the nose to the face
  const lip = tone(c.skin, 0.45);
  if (pose.blink) stroke(g, EYE, 0.45, () => g.arc(cx + 3.2, t + 6.7, 0.8, 0.15 * Math.PI, 0.85 * Math.PI));
  else {
    g.fillStyle = EYE;
    g.beginPath();
    g.ellipse(cx + 3.3, t + 7, 0.7, 1.2, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(cx + 3.15, t + 6.5, 0.3, 0, TAU);
    g.fill();
  }
  if (m.age >= 65) {
    stroke(g, "#6f6863", 0.32, () => g.arc(cx + 3.3, t + 7, 1.7, 0, TAU));
    stroke(g, "#6f6863", 0.32, () => (g.moveTo(cx + 1.6, t + 6.8), g.lineTo(cx - 1.4, t + 6.6)));
  }
  if (m.sickDays > 0) {
    stroke(g, "#d9dcdf", 0.35, () => (g.moveTo(cx - 1, t + 7.4), g.lineTo(cx + 2, t + 8.4)));
    box(g, "#f6f6f4", cx + 1.8, t + 7.9, 4, 3, 1);
  } else if (pose.mouth === "smile") stroke(g, lip, 0.45, () => g.arc(cx + 3.9, t + 8.9, 1, 0.2 * Math.PI, 0.75 * Math.PI));
  else stroke(g, lip, 0.45, () => (g.moveTo(cx + 3.3, t + 9.7), g.lineTo(cx + 4.6, t + 9.7)));
  if (m.feelings.sorrow >= 60) oval(g, "#8fc0f5", cx + 3.4, t + 8.9, 0.42, 0.7);
  if (style === "baby") {
    stroke(g, c.hair, 0.7, () => (g.moveTo(cx - 1.2, t + 0.6), g.quadraticCurveTo(cx - 0.4, t - 1.8, cx + 1.2, t - 0.6)));
    oval(g, c.skin, cx - 1.2, t + 7.2, 0.9, 1.15);
    return;
  }
  shape(g, c.hair, () => {
    g.moveTo(cx + 4.7, t + 4);
    g.quadraticCurveTo(cx + 5.4, t - 0.2, cx, t - 0.55);
    g.bezierCurveTo(cx - 5.2, t - 0.9, cx - 7, t + 3, cx - 6.2, t + 7.6);
    g.quadraticCurveTo(cx - 5.8, t + 10.2, cx - 4.1, t + 10.9);
    g.quadraticCurveTo(cx - 2.6, t + 8.8, cx - 2.3, t + 6.8);
    g.quadraticCurveTo(cx - 0.4, t + 6.9, cx + 0.4, t + 4.3);
    g.quadraticCurveTo(cx + 2.6, t + 4.9, cx + 4.7, t + 4);
  });
  shine(g, c, cx - 1, t);
  oval(g, c.skin, cx - 1.2, t + 7.3, 0.9, 1.15); // ear
}

/* ------------------------------ bodies ------------------------------ */

const hand = (skin: string) => (g: Ctx, len: number) => oval(g, skin, 0, len - 0.2, 0.95);

/** What is worn over the plain colour, kept inside the torso. The same person always dresses the same way. */
function clothes(g: Ctx, c: Colors, x: number, top: number, w: number, h: number, from: View): void {
  g.save();
  g.beginPath();
  g.roundRect(x, top, w, h, 1.7);
  g.clip();
  g.fillStyle = "rgba(0, 0, 0, 0.13)";
  g.fillRect(from === "side" ? x : x + w - 1.3, top, 1.3, h);
  if (c.kind === 0) {
    g.fillStyle = c.clothLight;
    for (let y = 1.8; y < h - 0.8; y += 1.7) g.fillRect(x, top + y, w, 0.7);
  } else if (c.kind === 1 && from !== "back") {
    g.fillStyle = "#f4efe4";
    if (from === "front") g.fillRect(x + w / 2 - 1, top, 2, h);
    else g.fillRect(x + w - 1.2, top, 1.2, h);
  } else if (c.kind === 2) {
    g.fillStyle = c.trim;
    g.fillRect(x, top + h * 0.42, w, 1.1);
  } else if (c.kind === 3 && from === "front") {
    g.fillStyle = c.trim;
    for (let y = 2.2; y < h - 0.6; y += 1.6) g.fillRect(x + w / 2 - 0.3, top + y, 0.6, 0.6);
  }
  if (from === "front") {
    // the neckline, with a collar on shirts
    g.fillStyle = c.skin;
    g.beginPath();
    g.moveTo(x + w / 2 - 1.5, top);
    g.lineTo(x + w / 2, top + 1.7);
    g.lineTo(x + w / 2 + 1.5, top);
    g.fill();
    if (c.kind === 3) stroke(g, "#f4efe4", 0.6, () => (g.moveTo(x + w / 2 - 1.9, top + 0.2), g.lineTo(x + w / 2, top + 2), g.lineTo(x + w / 2 + 1.9, top + 0.2)));
  }
  g.restore();
}

function skirt(g: Ctx, c: Colors, cx: number, half: number, legTop: number): void {
  if (!c.skirt) return;
  shape(g, c.cloth, () => {
    g.moveTo(cx - half, legTop - 1.2);
    g.lineTo(cx + half, legTop - 1.2);
    g.lineTo(cx + half + 1.1, legTop + c.skirt - 0.4);
    g.quadraticCurveTo(cx, legTop + c.skirt + 0.5, cx - half - 1.1, legTop + c.skirt - 0.4);
    g.closePath();
  });
}

/** Seen from the front or from behind: the body is the same, only the hands in front differ. */
function frontBody(g: Ctx, c: Colors, b: Build, pose: Pose, bodyTop: number, legTop: number, back: boolean): void {
  const th = legTop - bodyTop;
  if (b.baby) {
    for (const s of [-1, 1]) {
      oval(g, c.skin, 8 + s * 4.2, bodyTop + 2, 0.95);
      oval(g, c.skin, 8 + s * 1.8, bodyTop + th + 1.4, 1.1, 0.8);
    }
    box(g, c.cloth, 4.2, bodyTop, 7.6, th + 1.2, 2.6);
    return;
  }
  const half = b.arm === 2 ? 3.7 : b.legs >= 5 ? 3.2 : 3;
  // the left leg is lifted on step 1, the right one on step -1
  for (const s of [-1, 1] as const) {
    const len = b.legs + 1 - (pose.step === -s ? 1 : 0);
    const bare = c.skirt > 0 || c.shorts;
    limb(g, bare ? c.skin : c.legs, 8 + s * 1.55, legTop - 0.6, len, c.skirt ? 2 : 2.6, 0, (gg, l) => {
      if (c.shorts) box(gg, c.legs, -1.4, 0, 2.8, Math.min(2.6, l - 1.4), 0.8);
      box(gg, SHOE, -1.55, l - 0.9, 3.1, 1.75, 0.85);
    });
  }
  const arm = (s: -1 | 1) => {
    const hold = pose.hold && !back;
    const angle = hold ? s * 0.8 : -s * 0.1 + s * pose.step * 0.16;
    limb(g, c.clothDark, 8 + s * (half + 0.35), bodyTop + 0.7, hold ? th * 0.62 : th - 0.4, 1.9, angle, hand(c.skin));
  };
  if (!pose.hold || back) for (const s of [-1, 1] as const) arm(s);
  box(g, c.cloth, 8 - half, bodyTop, half * 2, th + 0.5, 1.7);
  clothes(g, c, 8 - half, bodyTop, half * 2, th + 0.5, back ? "back" : "front");
  skirt(g, c, 8, half, legTop);
  if (pose.hold && !back) for (const s of [-1, 1] as const) arm(s);
}

/** In profile, facing right: the far arm and leg first and darker, then the body, then the near ones. */
function sideBody(g: Ctx, c: Colors, b: Build, pose: Pose, bodyTop: number, legTop: number): void {
  const th = legTop - bodyTop;
  if (b.baby) {
    oval(g, c.skin, 9.4, bodyTop + th + 1.4, 1.3, 0.8);
    box(g, c.cloth, 4.6, bodyTop, 6.8, th + 1.2, 2.6);
    oval(g, c.skin, 10.6, bodyTop + 2.2, 0.95);
    return;
  }
  const swing = pose.step * 0.5;
  const leg = (angle: number, near: boolean) => {
    const bare = c.skirt > 0 || c.shorts;
    const fill = bare ? (near ? c.skin : c.skinDark) : near ? c.legs : c.legsDark;
    limb(g, fill, 7.8, legTop - 0.8, b.legs + 1.2, c.skirt ? 2 : 2.6, angle, (gg, l) => {
      if (c.shorts) box(gg, near ? c.legs : c.legsDark, -1.4, 0, 2.8, Math.min(2.6, l - 1.4), 0.8);
      box(gg, near ? SHOE : tone(SHOE, 0.25), -1.4, l - 0.9, 3.7, 1.75, 0.85);
    });
  };
  leg(swing, false);
  limb(g, tone(c.cloth, 0.38), 8, bodyTop + 0.9, th - 0.5, 1.8, -swing * 0.9, hand(c.skinDark));
  leg(-swing, true);
  box(g, c.cloth, 5.3, bodyTop, 5.4, th + 0.5, 2);
  clothes(g, c, 5.3, bodyTop, 5.4, th + 0.5, "side");
  skirt(g, c, 8, 2.7, legTop);
  limb(g, c.clothDark, 7.8, bodyTop + 0.9, th - 0.5, 1.9, swing * 0.9, hand(c.skin));
  if (b.stoop) {
    // a walking stick, set down with each step
    const x = pose.step === 0 ? 12.4 : 13.2;
    stroke(g, "#7a4d24", 0.75, () => {
      g.moveTo(x - 1.2, bodyTop + 3.6);
      g.lineTo(x, bodyTop + 3.6);
      g.lineTo(x, legTop + b.legs + 1.7);
    });
  }
}

/* ------------------------------ illustrated cast ------------------------------ */

/*
 * Full-body illustrations in src/ui/pixel/cast, a few for each stage of life. Nobody gets a picture of their own:
 * each person takes the one that suits their age, sex and hair style, and its hair and main clothes are
 * repainted in that person's colours, so the pictures multiply into as many people as the world needs.
 * `name.mask.png` marks the hair in red and the clothes in green; cast.json holds their colours as drawn.
 */
type Stage = "baby" | "child" | "teen" | "adult" | "senior" | Companion;
type Companion = "dog" | "cat" | "dog-asleep" | "cat-asleep" | "robot";
interface CastInfo {
  stage: Stage;
  sex: "male" | "female";
  style: string;
  hair: number[] | null;
  cloth: number[] | null;
}
const INFO = castInfo as Record<string, CastInfo>;
/** Where the face is in each illustration, in its own pixels, and the height (0 to 1) below which only legs are seen. */
interface FaceInfo {
  eyes?: number[][]; // centre of each eye
  eye?: number[]; // half width and half height of an eye
  mouth?: number[]; // centre and width
  open?: boolean; // the mouth is drawn open
  bald?: boolean;
  behind?: number[]; // how much wider and taller than usual the hair must reach from behind to cover the forehead
  front?: number[]; // clothes open at the front: half width, top and bottom of the gap, closed in the view from behind
  hem: number | null;
  hand?: number; // the height (0 to 1) where the hanging hands end
  skirt?: boolean; // the legs go on behind the clothes above that height
}
const FACES = faceInfo as Record<string, FaceInfo>;
const FILES = import.meta.glob("./cast/*.png", { eager: true, import: "default" }) as Record<string, string>;
interface Base {
  name: string;
  info: CastInfo;
  art: ImageData;
  mask: ImageData;
}
const bases: Base[] = [];
const painted = new Map<string, HTMLCanvasElement>();

function pixels(url: string): Promise<ImageData | null> {
  return new Promise((done) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const g = canvas.getContext("2d", { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      done(g.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = () => done(null);
    img.src = url;
  });
}

/** Loads the illustrations. Frames made before this resolves use the drawn shapes; `castLoaded` tells caches to start over. */
export async function loadCast(): Promise<void> {
  if (bases.length) return;
  const loaded = await Promise.all(
    Object.keys(INFO).map(async (name) => {
      const [art, mask] = await Promise.all([pixels(FILES[`./cast/${name}.png`]), pixels(FILES[`./cast/${name}.mask.png`])]);
      return art && mask && art.width === mask.width ? { name, info: INFO[name], art, mask } : null;
    }),
  );
  if (!bases.length) for (const base of loaded) if (base) bases.push(base);
}
export const castLoaded = (): number => bases.length;

function stageOf(age: number): Stage {
  return age < 3 ? "baby" : age < 13 ? "child" : age < 20 ? "teen" : age < 65 ? "adult" : "senior";
}

/** The illustration for this person: the right stage of life and sex, their hair style if one has it, else any of them. */
function baseFor(m: Person): Base | null {
  const stage = stageOf(m.age);
  const fits = bases.filter((b) => b.info.stage === stage && (stage === "baby" || b.info.sex === m.sex));
  if (!fits.length) return null;
  const styled = fits.filter((b) => b.info.style === m.look.hairStyle);
  const from = styled.length ? styled : fits;
  return from[hash(`${m.look.hair}${m.look.outfit}${m.look.skin}${m.look.accent}`) % from.length];
}

const rgbOf = (color: string): number[] => {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** The illustration with its hair and main clothes repainted, keeping the drawn light and shade. */
function repainted(base: Base, hair: string, outfit: string): HTMLCanvasElement {
  const key = `${base.name}|${hair}|${outfit}`;
  const hit = painted.get(key);
  if (hit) return hit;
  const out = new ImageData(new Uint8ClampedArray(base.art.data), base.art.width, base.art.height);
  const [d, mask] = [out.data, base.mask.data];
  const layers: [number, number[] | null, number[]][] = [
    [0, base.info.hair, rgbOf(hair)],
    [1, base.info.cloth, rgbOf(outfit)],
  ];
  for (const [channel, drawn, to] of layers) {
    if (!drawn) continue;
    const ref = (drawn[0] + drawn[1] + drawn[2]) / 3 + 40;
    for (let i = 0; i < d.length; i += 4) {
      const part = mask[i + channel] / 255;
      if (!part) continue;
      const light = ((d[i] + d[i + 1] + d[i + 2]) / 3 + 40) / ref;
      for (let c = 0; c < 3; c++) {
        const tinted = light <= 1 ? to[c] * light : to[c] + (255 - to[c]) * Math.min(1, (light - 1) * 0.55);
        d[i + c] = d[i + c] * (1 - part) + tinted * part;
      }
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = out.width;
  canvas.height = out.height;
  canvas.getContext("2d")!.putImageData(out, 0, 0);
  painted.set(key, canvas);
  return canvas;
}

/** The colour of the skin between the eyes: brighter than most of what is there, so neither glasses nor the nose count. */
function skinBetween(img: HTMLCanvasElement, x: number, y: number, half: number, high: number): string {
  const { data } = img.getContext("2d")!.getImageData(Math.round(x - half), Math.round(y - high), Math.ceil(half * 2), Math.ceil(high * 2));
  const dots: number[][] = [];
  for (let i = 0; i < data.length; i += 4) dots.push([data[i], data[i + 1], data[i + 2]]);
  dots.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  return hex(dots[Math.floor(dots.length * 0.6)]);
}

/** The usual colour in a part of the picture, `half` to either side of `x`. */
function usual(img: HTMLCanvasElement, x: number, half: number, from: number, to: number): string {
  const { data } = img.getContext("2d")!.getImageData(Math.round(x - half), Math.round(from), Math.ceil(half * 2), Math.max(1, Math.ceil(to - from)));
  const dots: number[][] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250) dots.push([data[i], data[i + 1], data[i + 2]]);
  dots.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  return hex(dots[Math.floor(dots.length / 2)] ?? [60, 50, 45]);
}
const hex = (rgb: number[]) => `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;

type Mouth = "drawn" | "smile" | "open" | "sad";
interface Look {
  closed?: boolean; // eyes shut
  mouth?: Mouth;
  tears?: boolean;
  mask?: boolean; // the white mask people wear when ill
}

/** The illustration with another look on its face: the drawn eyes and mouth are covered with skin and drawn anew. */
function faced(img: HTMLCanvasElement, name: string, look: Look): HTMLCanvasElement {
  const { eyes, eye, mouth } = FACES[name] ?? {};
  if (!eyes || !eye || !mouth) return img;
  const key = JSON.stringify(look);
  const known = looks.get(img) ?? new Map<string, HTMLCanvasElement>();
  looks.set(img, known);
  const hit = known.get(key);
  if (hit) return hit;
  const out = document.createElement("canvas");
  [out.width, out.height] = [img.width, img.height];
  const g = out.getContext("2d")!;
  g.drawImage(img, 0, 0);
  const [rx, ry] = eye;
  const [mx, my, wide] = mouth;
  const middle = (eyes[0][0] + eyes[1][0]) / 2;
  const skin = skinBetween(img, middle, eyes[0][1], rx * 0.6, ry);
  const cover = (x: number, y: number, w: number, h: number) => {
    g.save();
    g.filter = "blur(0.8px)";
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  const curve = (x: number, y: number, half: number, dip: number, thick: number) => {
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(x - half, y);
    g.quadraticCurveTo(x, y + dip * 2, x + half, y);
    g.stroke();
  };
  g.lineCap = "round";
  g.strokeStyle = "#3a2622";
  if (look.closed)
    for (const [x, y] of eyes) {
      cover(x, y, rx, ry);
      curve(x, y + ry * 0.25, rx * 0.85, ry * 0.3, 2.2);
    }
  if (look.mask) {
    const [top, bottom, half] = [eyes[0][1] + ry * 1.15, my + wide * 0.18 + 7, rx * 2.1];
    g.strokeStyle = "#c3ccd6";
    curve(middle, top + 2, half * 1.5, 1, 1.2);
    g.fillStyle = "#f7fafc";
    g.beginPath();
    g.roundRect(middle - half, top, half * 2, bottom - top, [4, 4, 9, 9]);
    g.fill();
    g.lineWidth = 1.2;
    g.stroke();
    for (const t of [0.4, 0.65]) curve(middle, top + (bottom - top) * t, half * 0.75, 0.8, 1);
  } else if (look.mouth && look.mouth !== "drawn") {
    const size = Math.min(wide, 20);
    cover(mx, my, wide / 2 + 2, FACES[name].open ? wide * 0.3 + 3 : 4);
    if (look.mouth === "open") {
      g.fillStyle = "#8c3a35";
      g.beginPath();
      g.ellipse(mx, my, size * 0.3, size * 0.32, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ef8b80";
      g.beginPath();
      g.ellipse(mx, my + size * 0.12, size * 0.2, size * 0.16, 0, 0, Math.PI * 2);
      g.fill();
    } else curve(mx, look.mouth === "sad" ? my + 2 : my - 1, size * 0.4, look.mouth === "sad" ? -2 : 2, 1.6);
  }
  if (look.tears)
    for (const [x, y] of eyes) {
      g.fillStyle = "#8fd0f5";
      g.beginPath();
      g.moveTo(x, y + ry * 0.85);
      g.quadraticCurveTo(x + 5, y + ry + 7, x, y + ry + 9);
      g.quadraticCurveTo(x - 5, y + ry + 7, x, y + ry * 0.85);
      g.fill();
    }
  known.set(key, out);
  return out;
}
const looks = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

/** Strands on the back of a head: how far from the middle, whether a shadow or a shine, and how far down they reach. */
const STRANDS: [number, boolean, number][] = [[-0.85, true, 0.5], [-0.6, false, -0.1], [-0.42, true, 0.85], [-0.12, true, 0.6], [0.14, false, -0.2], [0.3, true, 0.8], [0.62, true, 0.4], [0.88, true, 0.6]];

/**
 * The same person seen from behind: hair over the whole face, in strands that fall from the crown.
 * The bald keep a bare crown, with the hair of the sides going round below it.
 */
function fromBehind(img: HTMLCanvasElement, name: string): HTMLCanvasElement {
  const { eyes, eye, mouth, bald, front, behind = [1, 0] } = FACES[name] ?? {};
  if (!eyes || !eye || !mouth) return img;
  const [rx, ry] = eye;
  const middle = (eyes[0][0] + eyes[1][0]) / 2;
  const level = (eyes[0][1] + eyes[1][1]) / 2;
  const half = ((eyes[1][0] - eyes[0][0]) / 2 + rx * 1.55) * behind[0];
  const crown = level - ry * ((bald ? 4.4 : 4.8) + behind[1]);
  const nape = mouth[1] + ry * (bald ? 0.95 : 0.55);
  const color = bald ? skinBetween(img, middle, level, rx * 0.6, ry) : usual(img, middle, half * 0.4, img.height * 0.035, img.height * 0.1);
  const out = document.createElement("canvas");
  [out.width, out.height] = [img.width, img.height];
  const g = out.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-atop";
  if (front) {
    const [wide, top, bottom] = [front[0], front[1] * img.height, front[2] * img.height];
    const cloth = usual(img, middle + wide + 5, 4, top + (bottom - top) * 0.3, bottom - 4);
    g.save();
    g.filter = "blur(1px)";
    g.fillStyle = cloth;
    g.beginPath();
    g.roundRect(middle - wide, top, wide * 2, bottom - top, 5);
    g.fill();
    g.restore();
    g.strokeStyle = tone(cloth, 0.2);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(middle, top + 10);
    g.lineTo(middle + 1, bottom - 6);
    g.stroke();
  }
  const shape = () => {
    g.beginPath();
    g.moveTo(middle, crown);
    g.bezierCurveTo(middle - half * 0.9, crown, middle - half * 1.15, level - ry * 1.4, middle - half * 1.08, level);
    g.bezierCurveTo(middle - half * 1.05, level + ry, middle - half * 0.95, nape - ry * 0.6, middle - half * 0.66, nape - 3);
    // The ends of the hair at the neck, in soft points.
    const tips = 5;
    for (let i = 1; i <= tips; i++) {
      const x = middle - half * 0.66 + (half * 1.32 * i) / tips;
      g.quadraticCurveTo(x - (half * 0.66) / tips, nape + (bald ? 0 : 7), x, nape - 3);
    }
    g.bezierCurveTo(middle + half * 0.95, nape - ry * 0.6, middle + half * 1.05, level + ry, middle + half * 1.08, level);
    g.bezierCurveTo(middle + half * 1.15, level - ry * 1.4, middle + half * 0.9, crown, middle, crown);
    g.closePath();
  };
  shape();
  const shade = g.createLinearGradient(0, crown, 0, nape);
  shade.addColorStop(0, color);
  shade.addColorStop(0.6, color);
  shade.addColorStop(1, tone(color, bald ? 0.05 : 0.2));
  g.fillStyle = shade;
  g.fill();
  if (bald) {
    const side = usual(img, middle - half * 1.24, half * 0.06, level - ry * 1.4, level - ry * 0.4);
    const top = (x: number) => level - ry * (0.2 + 1.5 * Math.abs(x) ** 2); // higher at the sides, from -1 to 1
    const wide = half * 1.17;
    g.beginPath();
    g.moveTo(middle - wide, top(1));
    for (let i = -8; i <= 8; i++) {
      g.lineTo(middle + ((i - 0.4) / 8) * wide, top(i / 8) - ry * 0.12);
      g.lineTo(middle + (i / 8) * wide, top(i / 8) + ry * 0.06);
    }
    g.bezierCurveTo(middle + wide, level + ry, middle + half * 1.02, nape - ry * 0.7, middle + half * 0.72, nape - ry * 0.3);
    for (let i = 3; i >= -3; i--) g.quadraticCurveTo(middle + ((i + 0.5) / 4) * half * 0.72, nape + ry * 0.2, middle + (i / 4) * half * 0.72, nape - ry * 0.2);
    g.bezierCurveTo(middle - half * 1.02, nape - ry * 0.7, middle - wide, level + ry, middle - wide, top(1));
    g.closePath();
    g.fillStyle = side;
    g.fill();
    g.lineCap = "round";
    for (let i = -7; i <= 7; i++) {
      const x = i / 7.6;
      g.strokeStyle = tone(side, i % 2 ? 0.1 : 0.2);
      g.lineWidth = i % 2 ? 2.2 : 1.1;
      g.beginPath();
      g.moveTo(middle + x * wide, top(x) + ry * (i % 2 ? 0.5 : 0.25));
      g.quadraticCurveTo(middle + x * wide, level + ry * 0.8, middle + x * half * 0.76, nape - ry * (i % 3 ? 0.9 : 0.5));
      g.stroke();
    }
  } else {
    g.save();
    shape();
    g.clip();
    g.lineCap = "round";
    g.globalAlpha = 0.55;
    for (const [at, dark, low] of STRANDS) {
      g.strokeStyle = tone(color, dark ? 0.24 : -0.16);
      g.lineWidth = dark ? 1.2 : 2.4;
      const out = middle + at * half;
      g.beginPath();
      g.moveTo(middle + at * half * 0.45, crown + ry * (1.1 + Math.abs(at)));
      g.quadraticCurveTo(out, level - ry, middle + at * half * 0.9, level + (nape - level) * low);
      g.stroke();
    }
    g.restore();
  }
  return out;
}

/**
 * One step: the feet swing apart by `swing` or one leg lifts by `lift` (shares of the height, a minus swaps the sides).
 * Rows of the legs slide more the lower they are, so trousers stay in one piece; under a skirt they move behind it.
 */
function stepping(img: HTMLCanvasElement, name: string, swing: number, lift: number): HTMLCanvasElement {
  const { hem, skirt } = FACES[name] ?? {};
  if (!hem) return img;
  const [w, h] = [img.width, img.height];
  const cut = Math.round(h * hem);
  const hip = skirt ? Math.min(cut, h * 0.66) : cut;
  const top = skirt ? cut - Math.round(h * 0.04) : cut;
  const feet = img.getContext("2d")!.getImageData(0, cut, w, h - cut).data;
  let [from, to] = [w, 0];
  // Only the lower half counts, so the hem of a skirt is not taken for a leg.
  for (let i = 3 + w * 4 * Math.round((h - cut) / 2); i < feet.length; i += 4)
    if (feet[i] > 128) {
      const x = ((i - 3) / 4) % w;
      from = Math.min(from, x);
      to = Math.max(to, x);
    }
  const middle = Math.round((from + to) / 2);
  const out = document.createElement("canvas");
  [out.width, out.height] = [w, h];
  const g = out.getContext("2d")!;
  const [first, last] = skirt ? [Math.max(0, from - 3), Math.min(w, to + 4)] : [0, w];
  if (skirt) g.drawImage(img, 0, 0);
  g.clearRect(first, 0, last - first, h);
  for (const side of [-1, 1]) {
    const [x, wide] = side < 0 ? [first, middle - first] : [middle, last - middle];
    const up = Math.sign(lift) === side ? Math.abs(lift) * h : 0;
    if (up) {
      // A lifted leg looks shorter; behind a skirt it slides up instead.
      if (skirt) g.drawImage(img, x, top, wide, h - top, x, top - up, wide, h - top);
      else g.drawImage(img, x, top, wide, h - top, x, top, wide, h - top - up);
    } else for (let y = top; y < h; y++) g.drawImage(img, x, y, wide, 1, x + (side * swing * h * (y - hip)) / (h - hip), y, wide, 1);
  }
  g.clearRect(0, 0, w, cut);
  g.drawImage(img, 0, 0, w, cut, 0, 0, w, cut);
  return out;
}

/** Sitting in a skirt: it drapes over the lap, wider towards the knees, and hangs down from them over the shins. */
function seatedInSkirt(img: HTMLCanvasElement, hem: number): HTMLCanvasElement {
  const [w, h] = [img.width, img.height];
  const hip = Math.round(h * 0.62);
  const edge = Math.round(h * hem);
  const [skirt, legs] = [edge - hip, h - edge];
  const knee = hip + h * 0.07;
  const lower = Math.round(knee + Math.max(0, skirt - h * 0.12) * 0.5); // a long skirt falls further
  const out = document.createElement("canvas");
  [out.width, out.height] = [w, Math.round(lower + legs * 0.5)];
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  // the shins and the shoes, a little apart
  const from = edge + legs * 0.42;
  for (const side of [-1, 1]) g.drawImage(img, side < 0 ? 0 : w / 2, from, w / 2, h - from, (side < 0 ? 0 : w / 2) + side * w * 0.025, lower - 2, w / 2, out.height - lower + 2);
  const over = (y: number, long: number, stops: [number, string][]) => {
    g.globalCompositeOperation = "source-atop";
    const run = g.createLinearGradient(0, y, 0, y + long);
    for (const [at, color] of stops) run.addColorStop(at, color);
    g.fillStyle = run;
    g.fillRect(0, y, w, long);
    g.globalCompositeOperation = "source-over";
  };
  over(lower, out.height - lower, [[0, "rgba(20,12,30,0.5)"], [0.7, "rgba(20,12,30,0)"]]);
  // As wide at the knees as the picture allows.
  const row = img.getContext("2d")!.getImageData(0, edge - 4, w, 1).data;
  const reach = Math.max(1, ...Array.from({ length: w }, (_, x) => (row[x * 4 + 3] > 128 ? Math.abs(x - w / 2) : 0)));
  const widest = Math.min(1.3, (w / 2 - 1) / reach);
  for (let y = 0; y < lower - hip; y++) {
    const t = y / (lower - hip);
    const wide = w * (1 + (widest - 1) * Math.sin((Math.min(1, t * 1.5) * Math.PI) / 2));
    g.drawImage(img, 0, hip + t * skirt, w, 1, (w - wide) / 2, hip + y, wide, 1);
  }
  const bend = Math.min(0.9, (knee - hip) / (lower - hip));
  over(hip, lower - hip, [[0, "rgba(255,255,255,0)"], [bend * 0.85, "rgba(255,255,255,0.17)"], [bend, "rgba(20,12,30,0.2)"], [1, "rgba(20,12,30,0.08)"]]);
  g.drawImage(img, 0, 0, w, hip, 0, 0, w, hip);
  return out;
}

/** Of the length of the legs: where the shin begins, and how far down the lap and the feet are on someone sitting. */
const [KNEE, LAP, FLOOR] = [0.5, 0.3, 0.66];
/**
 * The same person sitting, seen from the front. The thighs point at the viewer, so all that is seen of them is a pair
 * of knees side by side, with the shins hanging in their shade. The picture is lower by what the thighs lose.
 */
function seated(img: HTMLCanvasElement, name: string): HTMLCanvasElement {
  const { hem, skirt } = FACES[name] ?? {};
  if (!hem) return img;
  if (skirt) return seatedInSkirt(img, hem);
  const [w, h] = [img.width, img.height];
  const hip = Math.round(h * hem);
  const long = h - hip;
  const [lap, floor] = [hip + long * LAP, Math.round(hip + long * FLOOR)];
  const out = document.createElement("canvas");
  [out.width, out.height] = [w, floor];
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const shadeBelow = (y: number, dark: number) => {
    g.globalCompositeOperation = "source-atop";
    const shade = g.createLinearGradient(0, y, 0, y + (floor - y) * 0.7);
    shade.addColorStop(0, "rgba(20,12,30,0)");
    shade.addColorStop(0.3, `rgba(20,12,30,${dark})`);
    shade.addColorStop(1, "rgba(20,12,30,0)");
    g.fillStyle = shade;
    g.fillRect(0, y, w, floor - y);
    g.globalCompositeOperation = "source-over";
  };
  // How wide the legs are drawn, and what they wear right below the clothes: with shorts the knees stay covered.
  const y = Math.round(hip + long * 0.2);
  const row = img.getContext("2d")!.getImageData(0, y, w, 1).data;
  const inside = Array.from({ length: w }, (_, x) => x).filter((x) => row[x * 4 + 3] > 128 && Math.abs(x - w / 2) < w * 0.3);
  if (!inside.length) return img;
  const [middle, half] = [(inside[0] + inside[inside.length - 1]) / 2, (inside[inside.length - 1] - inside[0]) / 2];
  const cloth = usual(img, middle + half * 0.5, half * 0.25, hip + 1, hip + 6);
  const apart = half * 0.16;
  for (const side of [-1, 1]) {
    const [x, wide] = side < 0 ? [0, middle] : [middle, w - middle];
    g.drawImage(img, x, hip + long * KNEE, wide, long * (1 - KNEE), x + side * apart, lap - long * 0.06, wide, floor - lap + long * 0.06);
  }
  shadeBelow(lap, 0.45);
  for (const side of [-1, 1]) {
    const light = g.createLinearGradient(0, hip, 0, lap);
    light.addColorStop(0, tone(cloth, 0.12));
    light.addColorStop(0.55, tone(cloth, -0.12));
    light.addColorStop(1, tone(cloth, 0.08));
    g.fillStyle = light;
    g.strokeStyle = tone(cloth, 0.5);
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(middle + side * (half * 0.56 + apart * 0.5) - half * 0.58, hip - long * 0.1, half * 1.16, lap - hip + long * 0.13, [half * 0.2, half * 0.2, half * 0.5, half * 0.5]);
    g.fill();
    g.stroke();
  }
  g.drawImage(img, 0, 0, w, hip, 0, 0, w, hip);
  return out;
}

/** How far the middle of the face moves when someone turns to the side, as a share of half the head. */
const TURN = 0.34;
/**
 * The same person turned to the right: the face slides round the head as on a ball, so the far cheek narrows and more
 * of the hair behind the near ear is seen, while the outline stays. The body follows by less, and the feet stay.
 */
function turned(img: HTMLCanvasElement, name: string): HTMLCanvasElement {
  const { eyes, eye, mouth } = FACES[name] ?? {};
  if (!eyes || !eye || !mouth) return img;
  const [w, h] = [img.width, img.height];
  const middle = (eyes[0][0] + eyes[1][0]) / 2;
  const level = (eyes[0][1] + eyes[1][1]) / 2;
  const wide = (eyes[1][0] - eyes[0][0]) / 2 + eye[0] * 2.1;
  const chin = mouth[1] + eye[1] * 1.6;
  const from = img.getContext("2d")!.getImageData(0, 0, w, h);
  const out = document.createElement("canvas");
  [out.width, out.height] = [w, h];
  const g = out.getContext("2d")!;
  const to = g.createImageData(w, h);
  to.data.set(from.data);
  for (let y = 0; y < h; y++) {
    const below = Math.max(0, y - chin);
    const turn = TURN * (below ? Math.max(0.3, 1 - below / (eye[1] * 3)) * Math.max(0, 1 - below / ((h - chin) * 0.6)) : 1);
    // The head narrows towards the crown, and with it how far anything there can move.
    const half = wide * Math.sqrt(1 - Math.max(0, (level - y) / level) ** 2);
    for (let x = Math.max(0, Math.ceil(middle - half)); x < Math.min(w, middle + half); x++) {
      const u = (x + 0.5 - middle) / half;
      const at = Math.min(w - 1, Math.max(0, x - turn * half * (1 - u * u)));
      const [left, part] = [Math.floor(at), at % 1];
      const [a, b] = [(y * w + left) * 4, (y * w + Math.min(w - 1, left + 1)) * 4];
      const [wa, wb] = [from.data[a + 3] * (1 - part), from.data[b + 3] * part];
      const alpha = wa + wb;
      const i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) to.data[i + k] = alpha ? (from.data[a + k] * wa + from.data[b + k] * wb) / alpha : 0;
      to.data[i + 3] = alpha;
    }
  }
  g.putImageData(to, 0, 0);
  return out;
}

/**
 * The arms swung away from the body, by `left` and `right` as shares of the height. They hang at the sides of every
 * illustration, so each row between the shoulder and the hand slides outwards, more the lower it is. Where air is seen
 * between the arm and the body only the arm moves; where they touch, the cloth in between stretches to follow.
 */
function swinging(img: HTMLCanvasElement, name: string, left: number, right: number): HTMLCanvasElement {
  const { eyes, eye, mouth, skirt, hand: low } = FACES[name] ?? {};
  if (!eyes || !eye || !mouth || !low || (!left && !right)) return img;
  const [w, h] = [img.width, img.height];
  const middle = Math.round((eyes[0][0] + eyes[1][0]) / 2);
  const shoulder = Math.round(mouth[1] + eye[1] * 3);
  const hand = Math.round((low + 0.005) * h);
  const alpha = img.getContext("2d")!.getImageData(0, 0, w, h).data;
  const solid = (x: number, y: number) => alpha[(y * w + x) * 4 + 3] > 100;
  const pad = Math.ceil(Math.max(left, right) * h);
  const out = document.createElement("canvas");
  [out.width, out.height] = [w + pad * 2, h];
  const g = out.getContext("2d")!;
  g.drawImage(img, pad, 0);
  for (const side of [-1, 1]) {
    // A skirt reaches the hands, so they cannot go as far without pulling at it.
    const swing = (side < 0 ? left : right) * h * (skirt ? 0.6 : 1);
    /** How far the picture reaches from the middle on this side. */
    const reach = (y: number) => {
      let x = side < 0 ? 0 : w - 1;
      while (x !== middle && !solid(x, y)) x -= side;
      return Math.abs(x - middle);
    };
    const half = reach(Math.round(h * 0.6));
    g.clearRect(side < 0 ? 0 : pad + middle, shoulder, pad + (side < 0 ? middle : w - middle), hand - shoulder);
    for (let y = shoulder; y < hand; y++) {
      const move = (swing * (y - shoulder)) / (hand - shoulder);
      /** Copies what lies between `a` and `b` from the middle to `to`, `wide` across. */
      const strip = (a: number, b: number, to: number, wide: number) => g.drawImage(img, side < 0 ? middle - b : middle + a, y, b - a, 1, pad + (side < 0 ? middle - to - wide : middle + to), y, wide, 1);
      const edge = reach(y);
      let gap = edge;
      while (gap > half * 0.35 && solid(middle + side * gap, y)) gap--;
      // Cut in the middle of the air, so the soft edges stay with what they belong to.
      let body = gap;
      while (body > 0 && !solid(middle + side * body, y)) body--;
      const cut = Math.round((gap + body) / 2);
      const all = side < 0 ? middle : w - middle;
      if (gap > half * 0.35) {
        strip(0, cut, 0, cut);
        strip(cut, all, cut + move, all - cut);
      } else {
        const [inner, outer] = [half * 0.5, half * 0.7];
        strip(0, inner, 0, inner);
        strip(inner, outer, inner, outer - inner + move);
        strip(outer, all, outer + move, all - outer);
      }
    }
  }
  return out;
}

/** Canvas pixels per scene pixel for the illustrations. */
const SHARP = 8;
/** The illustration standing on the bottom edge, leaning `tilt` radians around the feet and lifted by `bob` scene pixels. */
function pictured(img: HTMLCanvasElement, tall: number, bob: number, tilt: number): HTMLCanvasElement {
  const wide = (tall * img.width) / img.height;
  const [w, h] = [Math.ceil(wide) + 4, tall + HEADROOM];
  return sizedCanvas(w, h, SHARP, (g) => {
    g.imageSmoothingQuality = "high";
    g.translate(w / 2, h + bob);
    g.rotate(tilt);
    g.drawImage(img, -wide / 2, -tall, wide, tall);
  });
}

/** An object whose parts are made when they are first asked for, and kept: most people are only ever seen in a few poses. */
export function lazily<T extends object>(makers: { [K in keyof T]: () => T[K] }): T {
  const made = {} as T;
  for (const key of Object.keys(makers) as (keyof T)[])
    Object.defineProperty(made, key, {
      configurable: true,
      enumerable: true,
      get() {
        const value = makers[key]();
        Object.defineProperty(made, key, { value, enumerable: true });
        return value;
      },
    });
  return made;
}

function picturedFrames(m: Person, mood: Mood, img: HTMLCanvasElement, name: string): Omit<CharacterFrames, "sleep"> {
  const b = buildFor(m);
  const tall = heightFor(b);
  const [mask, tears] = [m.sickDays > 0, m.feelings.sorrow >= 60];
  const mouth: Mouth = tears || mood === "sad" ? "sad" : mood === "flat" ? "smile" : "drawn";
  const look = (more: Look = {}) => faced(img, name, { mouth, mask, tears, ...more });
  const [plain, blink] = [look(), look({ closed: true })];
  const aside = (more: Look) => turned(look(more), name);
  const walking = (bob: number, tilt: number, swing: number, lift: number, from = plain) => pictured(swinging(stepping(from, name, swing, lift), name, Math.abs(swing) * 0.9 + Math.max(0, lift) * 0.5, Math.abs(swing) * 0.9 + Math.max(0, -lift) * 0.5), tall, bob, tilt);
  const straight = (from: HTMLCanvasElement) => [walking(0, 0, 0, 0.035, from), walking(-0.6, 0, 0, 0, from), walking(0, 0, 0, -0.035, from), walking(-0.6, 0, 0, 0, from)];
  const still = () => [pictured(plain, tall, 0, 0), pictured(blink, tall, 0, 0)];
  return lazily<Omit<CharacterFrames, "sleep">>({
    front: still,
    talk: () => [pictured(aside({ mouth: "open" }), tall, 0, 0), pictured(aside({ mouth: mouth === "sad" ? "sad" : "smile" }), tall, 0, 0), pictured(aside({ closed: true }), tall, 0.6, 0)],
    walk: () => {
      const side = aside({});
      return [walking(0, 0.03, 0.04, 0, side), walking(-0.8, 0, 0, 0, side), walking(0, 0.03, -0.025, 0, side), walking(-0.8, 0, 0, 0, side)];
    },
    walkDown: () => straight(plain),
    walkUp: () => straight(fromBehind(img, name)),
    hold: still,
    back: () => [pictured(fromBehind(img, name), tall, 0, 0)],
    sit: () =>
      [plain, blink].map((from) => {
        const low = b.baby ? from : seated(from, name);
        return pictured(low, Math.round((tall * low.height) / from.height), 0, 0);
      }),
  });
}

/** Length of a sleeper's head, from crown to chin, in scene pixels. */
const HEAD_LONG = 9.6;
/**
 * The head of someone asleep on their side, the crown to the left; the bed brings the pillow and the quilt.
 * Null until the illustrations are loaded.
 */
export function sleepingHead(m: Person, hair: string, breath: 0 | 1): HTMLCanvasElement | null {
  const base = baseFor(m);
  if (!base) return null;
  const img = faced(repainted(base, hair, m.look.outfit), base.name, { closed: true, mouth: "smile", mask: m.sickDays > 0 });
  const headPart = base.info.stage === "baby" ? 0.6 : 0.43; // how much of the picture, from the top, is head and shoulders
  const crop = img.height * headPart;
  const long = base.info.stage === "baby" ? HEAD_LONG * 0.95 : HEAD_LONG * 1.12;
  const across = (long * img.width) / crop;
  return sizedCanvas(long + 1, across, SHARP, (g) => {
    g.imageSmoothingQuality = "high";
    g.translate(0.5 - breath * 0.15, across / 2);
    g.rotate(-Math.PI / 2);
    g.drawImage(img, 0, 0, img.width, crop, -across / 2, 0, across, long);
  });
}

/** Hair dyes that no animal grows, and the coat to use instead. */
const COATS: Record<string, string> = { "#8e3b46": "#b06a3c", "#2f4858": "#7b828a" };

/** The robot, a dog or a cat from the illustrations, facing right; fur and collar in this one's colours. Null until they are loaded. */
export function companionFrames(kind: "robot" | "dog" | "cat", fur: string, collar: string): CharacterFrames | null {
  const find = (stage: Companion) => bases.find((b) => b.info.stage === stage);
  const [base, curled] = [find(kind), kind === "robot" ? undefined : find(`${kind}-asleep`)];
  if (!base || (kind !== "robot" && !curled)) return null;
  const coat = COATS[fur] ?? fur;
  const img = repainted(base, coat, collar);
  const tall = kind === "robot" ? 25 : 16;
  const at = (bob: number, tilt: number) => pictured(img, tall, bob, tilt);
  const still = at(0, 0);
  const step = (bob: number, swing: number) => pictured(stepping(img, base.name, swing, 0), tall, bob, 0);
  const stride = kind === "robot" ? 0.03 : 0.07;
  const walk = [step(0, stride), step(-0.6, 0), step(0, -stride * 0.8), step(-0.6, 0)];
  const asleep = curled ? repainted(curled, coat, collar) : img;
  return {
    front: [still, still],
    talk: [at(-0.6, 0), still, at(0.6, 0)],
    walk,
    walkDown: walk,
    walkUp: walk,
    hold: [still, still],
    back: [still],
    sit: [still, still],
    sleep: curled ? [pictured(asleep, 10, 0, 0), pictured(asleep, 10.4, 0, 0)] : [still, still],
  };
}

const heightFor = (b: Build): number => (b.baby ? 15 : HEAD_H + b.torso + b.legs + 6);

/** Where the brim of a hat goes on a person who stands, in scene pixels from the middle of the feet, how high the hair is above it, and how wide the face is. */
export function browOf(m: Person): { x: number; up: number; crown: number; wide: number } | null {
  const base = m.role === "ロボット" || m.role === "犬" || m.role === "猫" ? null : baseFor(m);
  const { eyes, eye } = (base && FACES[base.name]) ?? {};
  if (!base || !eyes || !eye) return null;
  const scale = heightFor(buildFor(m)) / base.art.height;
  const brim = Math.min(eyes[0][1], eyes[1][1]) - eye[1] * 2.5;
  return {
    x: ((eyes[0][0] + eyes[1][0]) / 2 - base.art.width / 2) * scale,
    up: (base.art.height - brim) * scale,
    crown: brim * scale,
    wide: (eyes[1][0] - eyes[0][0] + eye[0] * 2.4) * scale,
  };
}

/** Just under the chin of a person who stands, in scene pixels from the middle of the feet, and how wide a scarf must be there. */
export function neckOf(m: Person): { x: number; up: number; wide: number } | null {
  const base = m.role === "ロボット" || m.role === "犬" || m.role === "猫" ? null : baseFor(m);
  const { eyes, eye, mouth } = (base && FACES[base.name]) ?? {};
  if (!base || !eyes || !eye || !mouth) return null;
  const scale = heightFor(buildFor(m)) / base.art.height;
  const middle = (eyes[0][0] + eyes[1][0]) / 2;
  return {
    x: (middle - base.art.width / 2) * scale,
    up: (base.art.height - mouth[1] - eye[1] * 0.75) * scale,
    wide: (eyes[1][0] - eyes[0][0] + eye[0] * 2.4) * scale,
  };
}

/** Every pose of one person except sleeping. `hair` is the colour after greying. */
export function humanFrames(m: Person, mood: Mood, hair: string): Omit<CharacterFrames, "sleep"> {
  const base = baseFor(m);
  if (base) return picturedFrames(m, mood, repainted(base, hair, m.look.outfit), base.name);
  const b = buildFor(m);
  const draw = (view: View, pose: Pose, build = b) => person(m, hair, view, pose, build);
  const still = { step: 0, bob: 0, mouth: mood } as const;
  const walking = (view: View) => STEPS.map((step, i) => draw(view, { step, bob: i % 2 ? -1 : 0, mouth: mood }));
  const low = { ...b, legs: Math.min(b.legs, 1) };
  return {
    front: [draw("front", still), draw("front", { ...still, blink: true })],
    talk: [draw("front", { ...still, mouth: "open", turn: true }), draw("front", { ...still, turn: true }), draw("front", { ...still, bob: 1, blink: true, turn: true })],
    walk: walking("side"),
    walkDown: walking("front"),
    walkUp: walking("back"),
    hold: [false, true].map((blink) => draw("front", { ...still, blink, hold: true })),
    back: [draw("back", still)],
    sit: [false, true].map((blink) => draw("front", { ...still, blink, hold: true }, low)),
  };
}
