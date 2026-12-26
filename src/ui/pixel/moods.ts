/** Little thought clouds over people's heads, so a glance at the map tells how everyone feels. */
import type { Member } from "../../sim/types";
import { built, type Pen } from "./builder";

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

const PICTURES: Record<Mood, (px: Pen) => void> = {
  // a thermometer
  sick: (px) => {
    px.round(6, 0.9, 2, 6, 1, "#d5dbe0");
    px.disc(7, 6.6, 1.6, "#e8452c");
    px.round(6.5, 3, 1, 4, 0.5, "#e8452c");
    for (const y of [2, 3.4, 4.8]) px.round(8.6, y, 1.3, 0.4, 0.2, "#1f1a17");
  },
  // a falling tear
  sad: (px) => {
    px.shape([[7, 0.8], [8.9, 4.6], [7, 6], [5.1, 4.6]], "#4a90c2");
    px.disc(7, 5.4, 2.1, "#4a90c2");
    px.oval(6.2, 5.4, 0.5, 0.9, "#c8ecf7");
  },
  // a tangle
  worried: (px) => {
    const turns: [number, number][] = [];
    for (let i = 0; i <= 40; i++) turns.push([7 + Math.cos(i * 0.37) * (0.4 + i * 0.075), 4.5 + Math.sin(i * 0.37) * (0.4 + i * 0.075)]);
    px.line(turns, 0.6, "#4b3f5c");
  },
  // a rice ball
  hungry: (px) => {
    px.shape([[7, 1], [10, 6.4], [9.4, 7.4], [4.6, 7.4], [4, 6.4]], "#eef1f3");
    px.line([[7, 1.6], [9.6, 6.7], [4.4, 6.7], [7, 1.6]], 1, "#c1cad1");
    px.shape([[7, 2], [9.2, 6.4], [4.8, 6.4]], "#ffffff");
    px.round(5.9, 4.9, 2.2, 2.9, 0.2, "#1f1a17");
  },
  // a pillow under the moon
  sleepy: (px) => {
    px.disc(9.4, 2.6, 1.8, "#f2c14e");
    px.disc(8.5, 2.1, 1.6, "#ffffff");
    px.round(2.8, 4.8, 8.4, 3.2, 1.5, "#7b93c4");
    px.round(3.8, 5.2, 6, 0.8, 0.4, "#b9c8e6");
  },
  // two heads together
  lonely: (px) => {
    for (const [x, size, c] of [[9.8, 0.85, "#c1cad1"], [4.6, 1, "#f08a24"]] as const) {
      px.round(x - 2.3 * size, 8.1 - 2.8 * size, 4.6 * size, 2.8 * size, 1.2, c);
      px.disc(x, 3.4 + (1 - size) * 5, 1.7 * size, c);
    }
  },
  // a flower in bloom
  happy: (px) => {
    for (let i = 0; i < 6; i++) px.disc(7 + Math.cos(i * 1.047) * 2.3, 4.5 + Math.sin(i * 1.047) * 2.3, 1.45, i % 2 ? "#f2a53c" : "#f08a24");
    px.disc(7, 4.5, 1.4, "#fff3c4");
  },
};

const clouds = new Map<Mood, HTMLCanvasElement>();
/** The cloud with its picture; its tail points down at the head. */
export function moodCloud(mood: Mood): HTMLCanvasElement {
  let cloud = clouds.get(mood);
  if (!cloud) {
    cloud = built(14, 13, (px) => {
      px.round(0, 0, 14, 9, 3.4, "#ffffff");
      px.oval(7.2, 9.7, 1.6, 0.9, "#ffffff");
      px.oval(6.8, 11.9, 0.9, 0.6, "#ffffff");
      PICTURES[mood](px);
    });
    clouds.set(mood, cloud);
  }
  return cloud;
}
