/**
 * Pixel-art family members, drawn from each member's Look.
 * People are drawn in people.ts; the robot, the pets and the sleeping pose are here.
 * Every character has standing, holding, sitting and talking poses, a
 * four-frame walk cycle seen from the side, the front and behind, and a sleeping pose tucked into bedding. Size follows age; hair greys and glasses appear with age.
 */
import { moodValue } from "../../sim/mind";
import type { Member } from "../../sim/types";
import { INK, sprite, tone } from "./art";
import { castLoaded, companionFrames, humanFrames, lazily, sleepingPicture } from "./people";

export interface CharacterFrames {
  front: HTMLCanvasElement[]; // idle: 0 normal, 1 blink
  talk: HTMLCanvasElement[]; // turned right to face someone: 0 speaking, 1 listening, 2 nodding
  walk: HTMLCanvasElement[]; // side view, facing right; flip for left
  walkDown: HTMLCanvasElement[]; // coming toward the viewer
  walkUp: HTMLCanvasElement[]; // going away, seen from behind
  hold: HTMLCanvasElement[]; // hands together in front, for props: 0 normal, 1 blink
  back: HTMLCanvasElement[]; // seen from behind, busy at the wall
  sit: HTMLCanvasElement[];
  sleep: HTMLCanvasElement[]; // breathing: 0 out, 1 in
}

/** What it takes to draw someone; family members and passers-by alike. */
export type Person = Pick<Member, "age" | "sex" | "role" | "look" | "feelings" | "sickDays" | "action">;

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
  const key = [castLoaded(), kind, m.look.skin, m.look.hair, m.look.hairStyle, m.look.outfit, m.look.accent, ageBand, moodOf(m), m.sickDays > 0, m.feelings.sorrow >= 60, m.sex].join("|");
  const hit = cache.get(key);
  if (hit) return hit;
  const frames = kind === "human" ? human(m) : companionFrames(kind, m.look.hair, m.look.accent) ?? (kind === "robot" ? robot() : pet(m, kind === "cat"));
  cache.set(key, frames);
  return frames;
}

/* ------------------------------ humans ------------------------------ */

function human(m: Person): CharacterFrames {
  const now: Person = { ...m, look: { ...m.look } }; // the sleeping pose is drawn later, but as the person is now
  const poses = humanFrames(now, moodOf(now), hairColor(now));
  return lazily<CharacterFrames>({
    front: () => poses.front,
    talk: () => poses.talk,
    walk: () => poses.walk,
    walkDown: () => poses.walkDown,
    walkUp: () => poses.walkUp,
    hold: () => poses.hold,
    back: () => poses.back,
    sit: () => poses.sit,
    sleep: () => [sleeping(now, 0), sleeping(now, 1)],
  });
}

function sleeping(m: Person, breath: 0 | 1): HTMLCanvasElement {
  const small = m.age < 8;
  const len = small ? 20 : 25;
  const quilt = m.look.outfit;
  const hair = hairColor(m);
  const picture = sleepingPicture(m, hair, len, breath);
  if (picture) return picture;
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
    walkDown: [draw("on", 0, false), draw("on", 1, false)],
    walkUp: [draw("back", 0, false), draw("back", 1, false)],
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
  const walk = [draw(1, false), draw(0, false, 1), draw(-1, false), draw(0, false, 1)];
  return {
    front: idle,
    talk: [draw(0, false, 1), draw(0, false), draw(0, true)],
    walk,
    walkDown: walk,
    walkUp: walk,
    hold: idle,
    back: idle,
    sit: idle,
    sleep: [curled(0), curled(1)],
  };
}
