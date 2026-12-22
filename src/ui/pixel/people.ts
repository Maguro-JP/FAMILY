/**
 * People, placed pixel by pixel: one head with five hair styles seen from the front, the side and behind,
 * on a small body that grows with age. The outline takes the colour of what it surrounds.
 */
import { tone, type Paint } from "./art";
import type { CharacterFrames, Person } from "./characters";

const W = 16;
/** Empty rows above the head, so buns, spikes and the walking bob are never cut off. */
const HEADROOM = 4;
const HEAD_H = 12;
const HEAD_X = 2;
/** Stride of the four walking frames: one leg ahead, together, the other ahead, together. */
const STEPS = [1, 0, -1, 0] as const;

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

/* ------------------------------ pixel maps ------------------------------ */

/** The head without hair, 12 wide. The last row is the neck. */
const HEAD = [
  "...######...",
  "..########..",
  ".##########.",
  "############",
  "############",
  "############",
  "############",
  "############",
  ".##########.",
  ".##########.",
  "..########..",
  "....####....",
];

/*
 * Hair, 14 wide: one column on each side of the head, starting three rows above it.
 * H hair, L its shine, h its shade, s skin in shade (an ear), . nothing.
 */
const NONE = ["..............", ".............."];
const CROWN = ["....HHHHHH....", "...HHLLHHHH...", "..HHLLHHHHHH.."];
const SPIKES = ["....H...H.....", "...HH.HHH.HH..", "..HHHHHHHHHH.."];
const KNOT = [".....HHHH.....", "....HHLLHH....", "....HHHHHH...."];
const TUFT = [...NONE, "......HH......", ".....HHHH.....", "....H.HH.H...."];

export const HAIR_FRONT: Record<Hair, string[]> = {
  short: [...NONE, "....HHHHHH....", "...HLLHHHHH...", "..HLLHHHHHHH..", ".HHLHHHHHHHHh.", ".HHHHHHHHHHHh.", ".HHHHHhHHHHHh.", ".HHh......hHh.", ".Hh........hh.", ".h..........h."],
  spiky: [...SPIKES, "..HHLHHLHHHHh.", ".HHLHHLHHHHHh.", ".HHHHHHHHHHHh.", ".HHHHHHHHHHHh.", ".HH.HHH.HHH.h.", ".Hh..H...H..h.", ".h..........h."],
  long: [
    ...NONE,
    "....HHHHHH....",
    "...HHHLLHHH...",
    "..HHHLLLHHHH..",
    ".HHHHHHHHHHHh.",
    "HHHHHHHHHHHHhh",
    "HHHHHh..hHHHhh",
    "HHHh......hHhh",
    "HHh........hhh",
    "HHh........hhh",
    "HH..........hh",
    "HH..........hh",
    "HH..........hh",
    "Hh..........hh",
    "Hh..........hh",
    "hh..........hh",
  ],
  bob: [
    ...NONE,
    "....HHHHHH....",
    "...HHLLLHHH...",
    "..HHLLHHHHHH..",
    ".HHHHHHHHHHHh.",
    "HHHHHHHHHHHHhh",
    "HHHHHHHHHHHHhh",
    "HHH........hhh",
    "HH..........hh",
    "HH..........hh",
    "HH..........hh",
    "HH..........hh",
    "Hh..........hh",
    ".h..........h.",
  ],
  bun: [...KNOT, "...HHHLLHHH...", "..HHHLHHHHHH..", ".HHHHHHHHHHHh.", ".HHHHHHHHHHHh.", ".HHHh....hHHh.", ".Hh........hh.", ".h..........h."],
  baby: TUFT,
};

const BACK_OF_HEAD = [
  "...HHHHHHHH...",
  "..HHLLHHHHHH..",
  ".HHLLHHHHHHHh.",
  ".HHLHHHHHHHHh.",
  ".HHHHHHHHHHHh.",
  ".HHHHHHHHHHHh.",
  ".HHHHHHHHHHHh.",
  ".HHHHHHHHHHhh.",
  "..hHHHHHHHhh..",
  "...hHHHHHhh...",
];
const BACK_OF_BOB = [
  "...HHHHHHHH...",
  "..HHLLHHHHHH..",
  ".HHLLHHHHHHHh.",
  "HHHLHHHHHHHHhh",
  "HHHHHHHHHHHHhh",
  "HHHHHHHHHHHHhh",
  "HHHHHHHHHHHHhh",
  "HHHHHHHHHHHHhh",
  "HHHHHHHHHHHHhh",
  "HHHHHHHHHHHHhh",
];
const FALL = "HHHHHHHHHHHHhh";
const ENDS = ["hHHHHHHHHHHhhh", ".hhhhhhhhhhhh."];

export const HAIR_BACK: Record<Hair, string[]> = {
  short: [...NONE, "....HHHHHH....", ...BACK_OF_HEAD],
  spiky: [...SPIKES, ...BACK_OF_HEAD],
  long: [...NONE, "....HHHHHH....", ...BACK_OF_BOB, FALL, FALL, FALL, FALL, ...ENDS],
  bob: [...NONE, "....HHHHHH....", ...BACK_OF_BOB, ...ENDS],
  bun: [...KNOT, ...BACK_OF_HEAD],
  baby: TUFT,
};

/** Facing right. */
export const HAIR_SIDE: Record<Hair, string[]> = {
  short: [...NONE, ...CROWN, ".hHHHHHHHHHHH.", ".hHHHHHHHHHHH.", ".hHHHHHHHHHH..", ".hHHHHHHH.H...", ".hHHHHH.......", ".hHHHHs.......", "..hHHH........", "...hH........."],
  spiky: [
    "...H...H.H....",
    "..HHH.HHHHH...",
    "..HHHHHHHHHH..",
    "..HHLHHLHHHHH.",
    ".hHLHHLHHHHHH.",
    ".hHHHHHHHHHHH.",
    ".hHHHHHHHHHHH.",
    ".hHHHHHHHH.HH.",
    ".hHHHHHH..H...",
    ".hHHHHH.......",
    ".hHHHHs.......",
    "..hHHH........",
    "...hH.........",
  ],
  long: [
    ...NONE,
    ...CROWN,
    ".hHHHHHHHHHHH.",
    "hhHHHHHHHHHHH.",
    "hhHHHHHHHHH...",
    "hhHHHHHHH.....",
    "hhHHHHHH......",
    "hhHHHHH.......",
    "hhHHHHH.......",
    "hhHHHH........",
    "hhHHHH........",
    "hhHHH.........",
    "hhHHH.........",
    "hhHHH.........",
    ".hHH..........",
  ],
  bob: [...NONE, ...CROWN, ".hHHHHHHHHHHH.", "hhHHHHHHHHHHH.", "hhHHHHHHHHHH..", "hhHHHHHHHH.H..", "hhHHHHHH......", "hhHHHHHH......", "hhHHHHH.......", "hhHHHHH.......", ".hHHHH........"],
  bun: [
    ".HHH..........",
    "HHLHH.........",
    "HHHHHHHHHH....",
    ".hHHHLLHHHH...",
    "..HHLLHHHHHH..",
    ".hHHHHHHHHHHH.",
    ".hHHHHHHHHHH..",
    ".hHHHHHHH.....",
    ".hHHHHHH......",
    ".hHHHH........",
    ".hHHHs........",
    "..hHH.........",
  ],
  baby: TUFT,
};

function stamp(px: Paint, rows: readonly string[], x0: number, y0: number, colors: Record<string, string>): void {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = colors[row[c]];
      if (color) px(x0 + c, y0 + r, 1, 1, color);
    }
  });
}

/* ------------------------------ painting ------------------------------ */

const EYE = "#2b1d16";
const RIM = "#8a8480";
const SHOE = "#4a372d";
const SOLE = "#2a1f1a";
const TROUSERS = ["#3b4a6b", "#5a4636", "#4a4a52", "#7a6a4a"];

function hash(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** A canvas one pixel larger on every side than what is painted, for the outline. */
function canvasOf(h: number, draw: (px: Paint) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W + 2;
  canvas.height = h + 2;
  const ctx = canvas.getContext("2d")!;
  draw((x, y, w, hh, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, Math.round(w), Math.round(hh));
  });
  outline(ctx, canvas.width, canvas.height);
  return canvas;
}

/** A dark edge in the colour of whatever it borders: brown around hair, deep red around a red jumper. */
function outline(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const d = ctx.getImageData(0, 0, w, h).data;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4);
  const edge: [number, number, string][] = [];
  const dark = (v: number) => Math.round(v * 0.3 + 14);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (d[at(x, y) + 3]) continue;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const j = at(x + dx, y + dy);
        if (j < 0 || !d[j + 3]) continue;
        edge.push([x, y, `rgb(${dark(d[j])},${dark(d[j + 1])},${dark(d[j + 2])})`]);
        break;
      }
    }
  for (const [x, y, color] of edge) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }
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
  return canvasOf(h, (px) => {
    const top = HEADROOM + pose.bob + b.stoop;
    const bodyTop = HEADROOM + pose.bob + HEAD_H - 1;
    const legTop = HEADROOM + HEAD_H - 1 + b.torso;
    const x0 = HEAD_X + (view === "side" ? b.stoop : 0);
    if (view === "side") sideBody(px, c, b, pose, bodyTop, legTop);
    else frontBody(px, c, b, pose, bodyTop, legTop, view === "back");
    // The head: skin, then the face, then the hair over both.
    HEAD.forEach((row, r) => {
      const first = row.indexOf("#");
      const last = row.lastIndexOf("#");
      px(x0 + first, top + r, last - first + 1, 1, r === HEAD_H - 1 ? tone(c.skin, 0.22) : c.skin);
      if (view === "front" && r >= 3 && r < HEAD_H - 1) px(x0 + last, top + r, 1, 1, c.skinDark);
    });
    if (view === "front") face(px, m, pose, x0, top);
    if (view === "side") profile(px, m, pose, x0, top);
    const style: Hair = b.baby ? "baby" : m.look.hairStyle;
    const map = view === "front" ? HAIR_FRONT : view === "side" ? HAIR_SIDE : HAIR_BACK;
    stamp(px, map[style], x0 - 1, top - 3, { H: c.hair, L: tone(c.hair, -0.32), h: tone(c.hair, 0.3), s: c.skinDark });
  });
}

function face(px: Paint, m: Person, pose: Pose, x0: number, top: number): void {
  const dx = pose.turn ? 1 : 0;
  for (const col of [3, 8]) {
    if (pose.blink) px(x0 + col + dx, top + 7, 1, 1, EYE);
    else px(x0 + col + dx, top + 6, 1, 2, EYE);
  }
  if (m.age >= 65) {
    // glasses
    for (const col of [2, 4, 7, 9]) px(x0 + col + dx, top + 6, 1, 2, RIM);
    px(x0 + 5 + dx, top + 6, 2, 1, RIM);
  }
  if (pose.mouth === "smile" && (m.age < 14 || m.sex === "female")) {
    px(x0 + 2, top + 8, 1, 1, "#ee9d8e");
    px(x0 + 9, top + 8, 1, 1, "#ee9d8e");
  }
  const lip = tone(m.look.skin, 0.38);
  const mx = x0 + 5 + dx;
  if (pose.mouth === "open") px(mx, top + 9, 2, 2, "#7a2a22");
  else {
    px(mx, top + 9, 2, 1, lip);
    if (pose.mouth === "smile") {
      px(mx - 1, top + 8, 1, 1, lip);
      px(mx + 2, top + 8, 1, 1, lip);
    }
    if (pose.mouth === "sad") {
      px(mx - 1, top + 10, 1, 1, lip);
      px(mx + 2, top + 10, 1, 1, lip);
    }
  }
  if (m.feelings.sorrow >= 60) {
    px(x0 + 3 + dx, top + 8, 1, 2, "#7fb2f0");
    px(x0 + 8 + dx, top + 8, 1, 1, "#7fb2f0");
  }
  if (m.sickDays > 0) {
    px(x0 + 3, top + 8, 6, 3, "#f6f6f4");
    px(x0 + 3, top + 10, 6, 1, "#d9dcdf");
    px(x0 + 1, top + 8, 2, 1, "#d9dcdf");
    px(x0 + 9, top + 8, 2, 1, "#d9dcdf");
  }
}

function profile(px: Paint, m: Person, pose: Pose, x0: number, top: number): void {
  px(x0 + 12, top + 7, 1, 1, m.look.skin); // nose
  px(x0 + 9, top + 6, 1, 2, EYE);
  if (m.age >= 65) for (const col of [6, 7, 8, 10]) px(x0 + col, top + 6, 1, 1, RIM);
  px(x0 + 9, top + 9, pose.mouth === "smile" ? 2 : 1, 1, tone(m.look.skin, 0.38));
  if (m.feelings.sorrow >= 60) px(x0 + 9, top + 8, 1, 2, "#7fb2f0");
  if (m.sickDays > 0) {
    px(x0 + 7, top + 8, 5, 3, "#f6f6f4");
    px(x0 + 4, top + 8, 3, 1, "#d9dcdf");
  }
}

/** What is worn over the plain colour. The same person always dresses the same way. */
function clothes(px: Paint, c: Colors, x: number, top: number, w: number, h: number, from: View): void {
  if (c.kind === 0) for (let y = 2; y < h - 1; y += 2) px(x, top + y, w, 1, c.clothLight);
  else if (c.kind === 1) {
    if (from === "front") px(x + w / 2 - 1, top + 1, 2, h - 1, "#f4efe4");
    if (from === "side") px(x + w - 1, top + 1, 1, h - 1, "#f4efe4");
  } else if (c.kind === 2) px(x, top + Math.floor(h / 2), w, 1, c.trim);
  else if (from === "front") px(x + w / 2 - 1, top + 1, 2, 1, c.trim);
  if (h >= 6 && !c.skirt) px(x, top + h - 1, w, 1, tone(c.cloth, 0.4)); // belt
}

/** Seen from the front or from behind: the body is the same, only the hands in front differ. */
function frontBody(px: Paint, c: Colors, b: Build, pose: Pose, bodyTop: number, legTop: number, back: boolean): void {
  const th = legTop - bodyTop;
  if (b.baby) {
    px(4, bodyTop, 8, th + 1, c.cloth);
    px(11, bodyTop, 1, th + 1, c.clothDark);
    px(3, bodyTop + 1, 1, 2, c.skin);
    px(12, bodyTop + 1, 1, 2, c.skin);
    px(5, bodyTop + th + 1, 2, 1, c.skin);
    px(9, bodyTop + th + 1, 2, 1, c.skin);
    return;
  }
  // legs: the left one is lifted on step 1, the right one on step -1
  for (const side of [1, -1] as const) {
    const x = side === 1 ? 5 : 8;
    const len = b.legs - (pose.step === side ? 1 : 0);
    if (c.skirt) px(side === 1 ? 5 : 9, legTop, 2, len, side === 1 ? c.skin : c.skinDark);
    else {
      px(x, legTop, 3, len, c.legs);
      px(x + 2, legTop, 1, len, c.legsDark);
      const cut = Math.min(2, len - 1);
      if (c.shorts && len > cut) {
        px(x, legTop + cut, 3, len - cut, c.skin);
        px(x + 2, legTop + cut, 1, len - cut, c.skinDark);
      }
    }
    px(x, legTop + len, 3, 1, SHOE);
    px(side === 1 ? x - 1 : x, legTop + len + 1, 4, 1, SOLE);
  }
  // arms hang at the sides and swing against the legs; holding, the hands meet in front
  const hold = pose.hold && !back;
  for (const side of [1, -1] as const) {
    const x = side === 1 ? 5 - b.arm : 11;
    const len = hold ? Math.max(2, th - 3) : th - 1 - (pose.step === -side ? 1 : 0);
    px(x, bodyTop, b.arm, len, c.clothDark);
    if (!hold) px(x, bodyTop + len, b.arm, 1, c.skin);
  }
  px(5, bodyTop, 6, th, c.cloth);
  px(10, bodyTop, 1, th, c.clothDark);
  px(5 - b.arm, bodyTop, 6 + b.arm * 2, 1, c.clothLight);
  clothes(px, c, 5, bodyTop, 6, th, back ? "back" : "front");
  if (hold) {
    const y = bodyTop + Math.max(2, th - 3);
    px(5 - b.arm, y, 2 + b.arm, 1, c.clothDark);
    px(9, y, 2 + b.arm, 1, c.clothDark);
    px(7, y, 2, 1, c.skin);
  }
  for (let i = 0; i < c.skirt; i++) {
    const hem = i === c.skirt - 1;
    px(hem ? 3 : 4, legTop - 1 + i, hem ? 10 : 8, 1, hem ? c.clothDark : c.cloth);
  }
}

/** In profile, facing right. */
function sideBody(px: Paint, c: Colors, b: Build, pose: Pose, bodyTop: number, legTop: number): void {
  const th = legTop - bodyTop;
  const step = pose.step;
  if (b.baby) {
    px(5, bodyTop, 7, th + 1, c.cloth);
    px(5, bodyTop, 1, th + 1, c.clothDark);
    px(11, bodyTop + 1, 1, 2, c.skin);
    px(8, bodyTop + th + 1, 3, 1, c.skin);
    return;
  }
  // legs a stride apart, the far one first and darker
  const leg = (x: number, near: boolean, lift: number) => {
    const len = b.legs - lift;
    const cut = Math.min(2, len - 1);
    const bare = c.skirt > 0 || (c.shorts && len > cut);
    px(x, legTop, 3, len, near ? c.legs : c.legsDark);
    if (c.skirt) px(x, legTop, 3, len, near ? c.skin : c.skinDark);
    else if (bare) px(x, legTop + cut, 3, len - cut, near ? c.skin : c.skinDark);
    px(x, legTop + len, 4, 2, near ? SHOE : SOLE);
    if (near) px(x, legTop + len + 1, 4, 1, SOLE);
  };
  leg(7 - step * 2, false, step === 1 ? 1 : 0);
  leg(7 + step * 2, true, step === -1 ? 1 : 0);
  // the far arm swings behind the body
  px(8 + step * 2, bodyTop + 1, 2, th - 2, tone(c.cloth, 0.38));
  px(8 + step * 2, bodyTop + th - 1, 2, 1, tone(c.skin, 0.2));
  px(6, bodyTop, 5, th, c.cloth);
  px(6, bodyTop, 1, th, c.clothDark);
  px(6, bodyTop, 5, 1, c.clothLight);
  clothes(px, c, 6, bodyTop, 5, th, "side");
  for (let i = 0; i < c.skirt; i++) {
    const hem = i === c.skirt - 1;
    px(hem ? 4 : 5, legTop - 1 + i, hem ? 9 : 7, 1, hem ? c.clothDark : c.cloth);
  }
  const ax = 7 - step * 2;
  px(ax, bodyTop + 1, 2, th - 2, c.clothDark);
  px(ax, bodyTop + th - 1, 2, 1, c.skin);
  if (b.stoop) {
    // a walking stick, set down with each step
    const cane = step === 0 ? 12 : 13;
    px(cane, bodyTop + 4, 1, legTop + b.legs + 2 - (bodyTop + 4), "#8a5a2c");
    px(cane - 1, bodyTop + 4, 2, 1, "#8a5a2c");
  }
}

/** Every pose of one person except sleeping. `hair` is the colour after greying. */
export function humanFrames(m: Person, mood: Mood, hair: string): Omit<CharacterFrames, "sleep"> {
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
