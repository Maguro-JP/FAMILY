/** Little thought clouds over people's heads, so a glance at the map tells how everyone feels. */
import type { Member } from "../../sim/types";
import { sprite, type Paint } from "./art";

export type Mood = "sick" | "sad" | "worried" | "hungry" | "sleepy" | "lonely" | "happy";

/** What is on their mind, the most pressing first; undefined when nothing stands out. Feelings follow the words of `moodLabel`. */
export function moodMark(m: Pick<Member, "feelings" | "needs" | "sickDays" | "action">): Mood | undefined {
  const { joy, sorrow, worry } = m.feelings;
  if (m.sickDays > 0) return "sick";
  if (sorrow >= 50 && sorrow >= worry) return "sad";
  if (worry >= 50) return "worried";
  if (m.needs.hunger < 40 && m.action !== "eat") return "hungry";
  if (m.needs.energy < 35 && m.action !== "rest") return "sleepy";
  if (m.needs.social < 40 && m.action !== "talk") return "lonely";
  if (joy >= 45) return "happy";
  if (sorrow >= 30) return "sad";
  if (worry >= 30) return "worried";
  return undefined;
}

const SHOWN = 3.2; // seconds a cloud stays up
export const MOOD_EVERY = 11; // seconds from one cloud to the next

/** 0 hidden .. 1 fully up, on a person's own clock: pops in, stays, and shrinks away. */
export function moodSize(clock: number): number {
  const t = clock % MOOD_EVERY;
  if (t > SHOWN) return 0;
  if (t < 0.12) return 0.5;
  if (t < 0.24) return 1.15;
  return t > SHOWN - 0.12 ? 0.6 : 1;
}

const PICTURES: Record<Mood, (px: Paint) => void> = {
  // a thermometer
  sick: (px) => {
    px(6, 1, 2, 5, "#d5dbe0");
    px(6, 3, 2, 3, "#e8452c");
    px(5, 6, 4, 2, "#e8452c");
    px(9, 2, 1, 1, "#1f1a17");
    px(9, 4, 1, 1, "#1f1a17");
  },
  // a falling tear
  sad: (px) => {
    px(6, 1, 2, 2, "#4a90c2");
    px(5, 3, 4, 4, "#4a90c2");
    px(6, 7, 2, 1, "#4a90c2");
    px(6, 4, 1, 2, "#c8ecf7");
  },
  // a tangle
  worried: (px) => {
    px(4, 1, 6, 1, "#4b3f5c");
    px(9, 2, 1, 5, "#4b3f5c");
    px(4, 7, 5, 1, "#4b3f5c");
    px(4, 3, 1, 4, "#4b3f5c");
    px(5, 3, 3, 1, "#4b3f5c");
    px(7, 4, 1, 2, "#4b3f5c");
    px(6, 5, 1, 1, "#4b3f5c");
  },
  // a rice ball
  hungry: (px) => {
    px(6, 1, 2, 1, "#8f9aa4");
    px(5, 2, 4, 2, "#c1cad1");
    px(4, 4, 6, 3, "#c1cad1");
    px(5, 3, 3, 1, "#eef1f3");
    px(6, 5, 2, 3, "#1f1a17");
    px(4, 7, 2, 1, "#8f9aa4");
    px(8, 7, 2, 1, "#8f9aa4");
  },
  // a pillow under the moon
  sleepy: (px) => {
    px(3, 5, 8, 3, "#7b93c4");
    px(4, 5, 6, 1, "#b9c8e6");
    px(8, 1, 2, 3, "#f2c14e");
    px(7, 3, 2, 1, "#f2c14e");
  },
  // two heads together
  lonely: (px) => {
    px(3, 2, 3, 3, "#f08a24");
    px(2, 6, 5, 2, "#f08a24");
    px(9, 2, 2, 3, "#c1cad1");
    px(8, 6, 4, 2, "#c1cad1");
  },
  // a flower in bloom
  happy: (px) => {
    px(6, 1, 2, 7, "#f08a24");
    px(3, 4, 8, 2, "#f08a24");
    px(4, 2, 2, 2, "#f2c14e");
    px(8, 2, 2, 2, "#f2c14e");
    px(4, 6, 2, 2, "#f2c14e");
    px(8, 6, 2, 2, "#f2c14e");
    px(6, 4, 2, 2, "#ffffff");
  },
};

const clouds = new Map<Mood, HTMLCanvasElement>();
/** The cloud with its picture; its tail points down at the head. */
export function moodCloud(mood: Mood): HTMLCanvasElement {
  let cloud = clouds.get(mood);
  if (!cloud) {
    cloud = sprite(14, 13, (px) => {
      px(1, 0, 12, 9, "#ffffff");
      px(0, 1, 14, 7, "#ffffff");
      px(6, 9, 3, 1, "#ffffff");
      px(6, 11, 2, 1, "#ffffff");
      PICTURES[mood](px);
    });
    clouds.set(mood, cloud);
  }
  return cloud;
}
