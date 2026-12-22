/**
 * Pixel-art family members, drawn from each member's Look.
 * Every character has standing, holding, sitting and talking poses, a
 * four-frame walk cycle, and a sleeping pose tucked into bedding. Size follows age; hair greys and glasses appear with age.
 */
import { moodValue } from "../../sim/mind";
import type { Member } from "../../sim/types";
import { INK, sprite, tone, type Paint } from "./art";

export interface CharacterFrames {
  front: HTMLCanvasElement[]; // idle: 0 normal, 1 blink
  talk: HTMLCanvasElement[]; // turned right to face someone: 0 speaking, 1 listening, 2 nodding
  walk: HTMLCanvasElement[]; // facing right; flip for left
  hold: HTMLCanvasElement[]; // hands together in front, for props: 0 normal, 1 blink
  back: HTMLCanvasElement[]; // seen from behind, busy at the wall
  sit: HTMLCanvasElement[];
  sleep: HTMLCanvasElement[]; // breathing: 0 out, 1 in
}

/** What it takes to draw someone; family members and passers-by alike. */
export type Person = Pick<Member, "age" | "sex" | "role" | "look" | "feelings" | "sickDays" | "action">;

type Body = { torso: number; legs: number; head: number };

function bodyFor(m: Person): Body {
  if (m.age < 3) return { head: 10, torso: 3, legs: 0 };
  if (m.age < 8) return { head: 12, torso: 4, legs: 2 };
  if (m.age < 14) return { head: 12, torso: 5, legs: 3 };
  if (m.age < 18) return { head: 12, torso: 6, legs: 3 };
  return { head: 12, torso: 7, legs: 3 };
}

function hairColor(m: Person): string {
  if (m.age >= 70) return "#d6d1c8";
  if (m.age >= 60) return tone(m.look.hair, -0.45);
  return m.look.hair;
}

function moodOf(m: Person): "smile" | "flat" | "sad" {
  const v = moodValue(m.feelings);
  return v > 0.25 ? "smile" : v < -0.25 ? "sad" : "flat";
}

const cache = new Map<string, CharacterFrames>();

export function framesFor(m: Person): CharacterFrames {
  const kind = m.role === "ロボット" ? "robot" : m.role === "犬" ? "dog" : m.role === "猫" ? "cat" : "human";
  const ageBand = m.age < 3 ? 0 : m.age < 8 ? 1 : m.age < 14 ? 2 : m.age < 18 ? 3 : m.age < 60 ? 4 : m.age < 70 ? 5 : 6;
  const key = [kind, m.look.skin, m.look.hair, m.look.hairStyle, m.look.outfit, m.look.accent, ageBand, moodOf(m), m.sickDays > 0, m.feelings.sorrow >= 60, m.sex].join("|");
  const hit = cache.get(key);
  if (hit) return hit;
  const frames = kind === "human" ? human(m) : kind === "robot" ? robot() : pet(m, kind === "cat");
  cache.set(key, frames);
  return frames;
}

/* ------------------------------ humans ------------------------------ */
/*
 * Chibi proportions in a three-quarter front view: a 12px head on a small body.
 * Walking keeps the front view (the sprite is flipped for left), with legs and
 * arms swinging and a one-pixel bob, as in many top-down life sims.
 */

const W = 16;
/** Empty rows above the head, so buns, spikes and the walking bob are never cut off. */
const HEADROOM = 4;

type Pose = { step: -1 | 0 | 1; bob: number; blink: boolean; mouth: "smile" | "flat" | "sad" | "open"; look: 0 | 1 | 2; hold?: boolean; back?: boolean };

function human(m: Person): CharacterFrames {
  const b = bodyFor(m);
  const h = HEADROOM + b.head + b.torso + b.legs + 2;
  const mood = moodOf(m);
  const draw = (pose: Pose) => sprite(W, h, (px) => drawPerson(px, m, b, pose));
  return {
    front: [draw({ step: 0, bob: 0, blink: false, mouth: mood, look: 0 }), draw({ step: 0, bob: 0, blink: true, mouth: mood, look: 0 })],
    talk: [
      draw({ step: 0, bob: 0, blink: false, mouth: "open", look: 2 }),
      draw({ step: 0, bob: 0, blink: false, mouth: mood, look: 2 }),
      draw({ step: 0, bob: 1, blink: true, mouth: mood, look: 2 }),
    ],
    walk: [
      draw({ step: 1, bob: 0, blink: false, mouth: mood, look: 1 }),
      draw({ step: 0, bob: -1, blink: false, mouth: mood, look: 1 }),
      draw({ step: -1, bob: 0, blink: false, mouth: mood, look: 1 }),
      draw({ step: 0, bob: -1, blink: false, mouth: mood, look: 1 }),
    ],
    hold: [false, true].map((blink) => draw({ step: 0, bob: 0, blink, mouth: mood, look: 0, hold: true })),
    back: [draw({ step: 0, bob: 0, blink: false, mouth: mood, look: 0, back: true })],
    sit: [false, true].map((blink) => {
      const low = { ...b, legs: Math.min(b.legs, 1) };
      return sprite(W, HEADROOM + low.head + low.torso + low.legs + 2, (px) => drawPerson(px, m, low, { step: 0, bob: 0, blink, mouth: mood, look: 0, hold: true }));
    }),
    sleep: [sleeping(m, 0), sleeping(m, 1)],
  };
}

function drawPerson(px: Paint, m: Person, b: Body, pose: Pose): void {
  const skin = m.look.skin;
  const skinShade = tone(skin, 0.13);
  const outfit = m.look.outfit;
  const outfitShade = tone(outfit, 0.22);
  const outfitLight = tone(outfit, -0.18);
  const pants = m.sex === "female" && m.age >= 6 ? tone(outfit, 0.1) : tone(outfit, 0.55);
  const hair = hairColor(m);
  const hairShade = tone(hair, 0.25);
  const hairLight = tone(hair, -0.25);
  const o = pose.bob; // vertical offset for the upper body
  const headTop = HEADROOM + o;
  const hx = (W - b.head) / 2; // head left
  const bodyTop = headTop + b.head - 1;
  const legTop = HEADROOM + b.head - 1 + b.torso;
  const baby = m.age < 3;

  // --- legs and shoes (not bobbing, so feet stay on the ground)
  if (b.legs > 0) {
    const skirt = m.sex === "female" && m.age >= 6 && m.look.hairStyle !== "short";
    const lUp = pose.step === 1 ? 1 : 0;
    const rUp = pose.step === -1 ? 1 : 0;
    px(5, legTop, 2, b.legs - lUp, skirt ? skin : pants);
    px(9, legTop, 2, b.legs - rUp, skirt ? skin : pants);
    px(4, legTop + b.legs - lUp, 3, 2, "#3a2f2a");
    px(9, legTop + b.legs - rUp, 3, 2, "#3a2f2a");
    px(4, legTop + b.legs - lUp, 1, 1, "#5a4a42");
    px(9, legTop + b.legs - rUp, 1, 1, "#5a4a42");
    if (skirt) {
      px(4, legTop - 1, 8, 2, outfitShade);
      px(4, legTop - 1, 8, 1, outfit);
    }
  }

  // --- back hair (behind body)
  if (!baby && (m.look.hairStyle === "long" || m.look.hairStyle === "bob")) {
    const len = m.look.hairStyle === "long" ? b.head + 2 : b.head - 3;
    px(hx - 1, headTop + 3, 2, len, hairShade);
    px(hx + b.head - 1, headTop + 3, 2, len, hairShade);
  }

  // --- torso
  const tw = baby ? 8 : 10;
  const tx = (W - tw) / 2;
  px(tx, bodyTop, tw, b.torso + (baby ? 2 : 0), outfit);
  px(tx, bodyTop, tw, 1, outfitLight);
  px(tx + tw - 2, bodyTop + 1, 2, b.torso - 1, outfitShade);
  if (!baby) {
    // collar
    px(7, bodyTop, 2, 1, skin);
    if (!pose.back) {
      px(6, bodyTop + 1, 1, 1, m.look.accent);
      px(9, bodyTop + 1, 1, 1, m.look.accent);
    }
    // arms swing opposite to legs
    const swing = pose.step;
    if (pose.hold) {
      px(tx - 2, bodyTop + 1, 2, 3, outfitShade);
      px(tx + tw, bodyTop + 1, 2, 3, outfitShade);
      px(tx - 1, bodyTop + 3, 4, 2, outfitShade);
      px(tx + tw - 3, bodyTop + 3, 4, 2, outfitShade);
      px(tx + 3, bodyTop + 3, 1, 2, skin);
      px(tx + tw - 4, bodyTop + 3, 1, 2, skin);
    } else {
      px(tx - 2, bodyTop + 1 + swing, 2, b.torso - 2, outfitShade);
      px(tx + tw, bodyTop + 1 - swing, 2, b.torso - 2, outfitShade);
      px(tx - 2, bodyTop + b.torso - 1 + swing, 2, 1, skin);
      px(tx + tw, bodyTop + b.torso - 1 - swing, 2, 1, skin);
    }
  }

  // --- head
  const H = b.head;
  px(hx + 1, headTop, H - 2, H, skin);
  px(hx, headTop + 1, H, H - 2, skin);
  px(hx + H - 2, headTop + 2, 1, H - 4, skinShade);
  px(hx + 2, headTop + H - 1, H - 4, 1, skinShade);

  // --- hair
  if (baby) {
    px(hx + 3, headTop - 1, 4, 2, hair);
    px(hx + 5, headTop - 2, 1, 1, hair);
  } else {
    px(hx, headTop, H, 3, hair);
    px(hx + 1, headTop - 1, H - 2, 1, hair);
    px(hx + 2, headTop, 4, 1, hairLight); // shine
    px(hx + H - 3, headTop, 3, 3, hairShade);
    switch (m.look.hairStyle) {
      case "spiky":
        for (let i = 0; i < 3; i++) {
          px(hx + 1 + i * 3, headTop - 2, 3, 1, hair);
          px(hx + 3 + i * 3, headTop - 3, 1, 1, hair);
        }
        px(hx, headTop + 3, 2, 2, hair);
        px(hx + 3, headTop + 3, 2, 1, hair);
        break;
      case "short":
        px(hx, headTop + 3, 1, 3, hair);
        px(hx + H - 1, headTop + 3, 1, 3, hairShade);
        px(hx + 1, headTop + 3, 4, 1, hair);
        break;
      case "bun":
        px(hx + H / 2 - 2, headTop - 4, 4, 3, hair);
        px(hx + H / 2 - 1, headTop - 4, 1, 1, hairLight);
        px(hx, headTop + 3, 2, 3, hair);
        px(hx + H - 2, headTop + 3, 2, 3, hairShade);
        break;
      case "bob":
        px(hx, headTop + 3, 2, H - 4, hair);
        px(hx + H - 2, headTop + 3, 2, H - 4, hairShade);
        px(hx + 2, headTop + 3, 3, 1, hair);
        px(hx + 7, headTop + 3, 2, 1, hair);
        break;
      default: // long
        px(hx, headTop + 3, 2, H - 2, hair);
        px(hx + H - 2, headTop + 3, 2, H - 2, hairShade);
        px(hx + 2, headTop + 3, 2, 1, hair);
    }
  }

  if (pose.back) {
    // The back of the head: hair down to the neck, longer for long hair.
    px(hx, headTop + 3, H, H - 5, hair);
    px(hx + 1, headTop + H - 2, H - 2, 1, hairShade);
    px(hx + H - 3, headTop + 3, 3, H - 5, hairShade);
    px(hx + 3, headTop + 3, 1, H - 6, hairLight);
    if (!baby && m.look.hairStyle === "long") px(hx + 1, headTop + H - 2, H - 2, 5, hairShade);
    return;
  }

  // --- face
  const ey = headTop + Math.floor(H / 2) + 1;
  const ex1 = hx + 3 + pose.look;
  const ex2 = hx + H - 5 + pose.look;
  if (pose.blink || m.action === "sleep") {
    px(ex1, ey + 1, 2, 1, "#1f1a17");
    px(ex2, ey + 1, 2, 1, "#1f1a17");
  } else {
    px(ex1, ey, 2, 2, "#1f1a17");
    px(ex2, ey, 2, 2, "#1f1a17");
    px(ex1, ey, 1, 1, "#ffffff");
    px(ex2, ey, 1, 1, "#ffffff");
  }
  px(ex1 - 1, ey + 2, 2, 1, "#f19a8c");
  px(ex2 + 1, ey + 2, pose.look === 2 ? 1 : 2, 1, "#f19a8c");
  const mx = hx + H / 2 - 1 + pose.look;
  const my = ey + 3;
  const lip = "#9a3a2c";
  if (pose.mouth === "open") {
    px(mx, my, 2, 2, lip);
  } else if (pose.mouth === "smile") {
    px(mx - 1, my, 1, 1, lip);
    px(mx, my + 1, 2, 1, lip);
    px(mx + 2, my, 1, 1, lip);
  } else if (pose.mouth === "sad") {
    px(mx - 1, my + 1, 1, 1, lip);
    px(mx, my, 2, 1, lip);
    px(mx + 2, my + 1, 1, 1, lip);
  } else {
    px(mx, my, 2, 1, lip);
  }
  if (m.feelings.sorrow >= 60) px(ex1, ey + 2, 1, 2, "#7fb2f0");
  if (m.sickDays > 0) px(mx - 2, my - 1, 6, 3, "#f4f4f4");
  if (m.age >= 65) {
    px(ex1 - 1, ey - 1, 4, 1, "#5b5b5b");
    px(ex2 - 1, ey - 1, 4, 1, "#5b5b5b");
  }
}

/** Lying on a pillow under a quilt in the person's own colour. */
function sleeping(m: Person, breath: 0 | 1): HTMLCanvasElement {
  const small = m.age < 8;
  const len = small ? 20 : 25;
  const quilt = m.look.outfit;
  const hair = hairColor(m);
  return sprite(len, 11, (px) => {
    px(0, 4, 11, 6, "#ffffff"); // pillow
    px(0, 9, 11, 1, "#d6d0e0");
    px(2, 1, 9, 8, m.look.skin);
    px(2, 0, 8, 3, hair);
    px(1, 1, 2, 7, hair);
    px(3, 0, 3, 1, tone(hair, -0.25));
    px(5, 5, 2, 1, INK);
    px(9, 5, 1, 1, INK);
    px(6, 6, 2, 1, "#f19a8c");
    px(10, 3 - breath, len - 10, 8 + breath, quilt);
    px(10, 3 - breath, 2, 8 + breath, "#ffffff"); // folded sheet
    px(12, 3 - breath, len - 12, 1, tone(quilt, -0.3));
    for (let x = 15; x < len - 1; x += 5) px(x, 6, 2, 2, tone(quilt, -0.35));
    px(12, 10, len - 12, 1, tone(quilt, 0.25));
  });
}

/* ------------------------------ robot & pets ------------------------------ */

function robot(): CharacterFrames {
  const draw = (eyes: "on" | "off" | "back", wheel: number, mouthOpen: boolean) =>
    sprite(14, 22, (px) => {
      px(6, 0, 2, 3, "#6f7780");
      px(5, -1, 4, 2, "#e8452c");
      px(2, 3, 10, 8, "#c7ced6");
      px(10, 3, 2, 8, "#a3acb6");
      px(3, 4, 4, 1, "#f2f5f7");
      if (eyes === "on") {
        px(4, 6, 2, 2, "#1f1a17");
        px(8, 6, 2, 2, "#1f1a17");
      } else if (eyes === "off") {
        px(4, 7, 2, 1, "#1f1a17");
        px(8, 7, 2, 1, "#1f1a17");
      } else px(4, 6, 5, 3, "#a3acb6"); // a panel on the back of the head
      if (eyes !== "back") px(5, 9, 4, mouthOpen ? 2 : 1, "#1f1a17");
      px(3, 12, 8, 7, "#9aa3ad");
      px(9, 12, 2, 7, "#7f8892");
      px(6, 14, 2, 2, "#f08a24");
      px(3 + wheel, 19, 3, 3, "#4b5058");
      px(8 - wheel, 19, 3, 3, "#4b5058");
    });
  return {
    front: [draw("on", 0, false), draw("off", 0, false)],
    talk: [draw("on", 0, true), draw("on", 0, false), draw("off", 0, false)],
    walk: [draw("on", 0, false), draw("on", 1, false), draw("on", 0, false), draw("on", 1, false)],
    hold: [draw("on", 0, false), draw("off", 0, false)],
    back: [draw("back", 0, false)],
    sit: [draw("on", 0, false), draw("off", 0, false)],
    sleep: [draw("off", 0, false), draw("off", 0, false)],
  };
}

function pet(m: Person, cat: boolean): CharacterFrames {
  const fur = m.look.hair;
  const dark = tone(fur, 0.3);
  const light = tone(fur, -0.3);
  const collar = m.look.accent;
  // Drawn facing right, like the walk frames of people.
  const draw = (step: number, blink: boolean, wag = 0) =>
    sprite(19, 14, (px) => {
      if (cat) {
        px(0, 2 + wag, 1, 5, fur);
        px(1, 6, 2, 2, fur);
      } else {
        px(0, 3 + wag, 2, 3, fur);
        px(1, 5, 2, 2, fur);
      }
      px(2, 6, 11, 5, fur);
      px(3, 6, 8, 1, light);
      px(2, 10, 11, 1, dark);
      px(3 + step, 11, 2, 3, dark);
      px(6 - step, 11, 2, 3, fur);
      px(9 + step, 11, 2, 3, dark);
      px(11 - step, 11, 2, 3, fur);
      px(11, 2, 7, 7, fur);
      px(12, 2, 4, 1, light);
      if (cat) {
        px(11, 0, 2, 2, fur);
        px(16, 0, 2, 2, fur);
        px(12, 1, 1, 1, "#f19a8c");
        px(17, 6, 1, 1, "#f19a8c");
      } else {
        px(10, 3, 2, 5, dark);
        px(17, 5, 2, 3, light);
        px(18, 5, 1, 1, INK);
      }
      px(11, 9, 5, 1, collar);
      if (blink) {
        px(13, 5, 1, 1, INK);
        px(16, 5, 1, 1, INK);
      } else {
        px(13, 4, 1, 2, INK);
        px(16, 4, 1, 2, INK);
      }
    });
  const curled = (breath: 0 | 1) =>
    sprite(18, 9, (px) => {
      px(3, 1 - breath, 11, 8 + breath, fur);
      px(1, 3, 15, 6, fur);
      px(5, 1 - breath, 6, 1, light);
      px(10, 3, 7, 5, light);
      px(12, 6, 1, 1, INK);
      px(15, 6, 1, 1, INK);
      px(cat ? 10 : 9, 2, 2, cat ? 2 : 4, dark);
      if (cat) px(15, 2, 2, 2, dark);
      px(1, 8, 9, 1, dark);
    });
  const idle = [draw(0, false), draw(0, true)];
  return {
    front: idle,
    talk: [draw(0, false, 1), draw(0, false), draw(0, true)],
    walk: [draw(1, false), draw(0, false, 1), draw(-1, false), draw(0, false, 1)],
    hold: idle,
    back: idle,
    sit: idle,
    sleep: [curled(0), curled(1)],
  };
}
