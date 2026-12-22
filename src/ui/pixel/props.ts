/** Small things people hold while busy, and the little particles their work gives off. */
import type { ActionId } from "../../sim/types";
import { sprite } from "./art";

export type ParticleKind = "steam" | "dust" | "water" | "note" | "heart" | "petal" | "leaf";

const once = <T,>(make: () => T) => {
  let value: T | undefined;
  return () => (value ??= make());
};

const pan = once(() => sprite(11, 4, (px) => { px(0, 1, 7, 3, "#3b4048"); px(1, 0, 5, 1, "#f2c14e"); px(7, 1, 4, 1, "#7a5230"); }));
const broom = once(() => sprite(5, 18, (px) => { px(2, 0, 1, 12, "#b07a45"); px(0, 12, 5, 2, "#e8452c"); px(0, 14, 5, 4, "#f2d27a"); px(1, 15, 1, 3, "#d0a848"); px(3, 15, 1, 3, "#d0a848"); }));
const book = once(() => sprite(9, 6, (px) => { px(0, 0, 9, 6, "#3d6fa8"); px(1, 0, 3, 5, "#ffffff"); px(5, 0, 3, 5, "#ffffff"); px(1, 2, 2, 1, "#9aa3ad"); px(5, 2, 2, 1, "#9aa3ad"); }));
const bowl = once(() => sprite(6, 4, (px) => { px(0, 1, 6, 2, "#e8452c"); px(1, 3, 4, 1, "#c43a24"); px(1, 0, 4, 1, "#ffffff"); }));
const can = once(() => sprite(10, 6, (px) => { px(3, 1, 6, 5, "#4a90c2"); px(4, 0, 4, 1, "#357099"); px(1, 2, 2, 1, "#4a90c2"); px(0, 1, 1, 2, "#357099"); }));
const briefcase = once(() => sprite(7, 6, (px) => { px(2, 0, 3, 1, "#3b2a1c"); px(0, 1, 7, 5, "#6b4526"); px(3, 2, 1, 2, "#f2c14e"); }));
const bag = once(() => sprite(7, 8, (px) => { px(0, 2, 7, 6, "#f4f0ea"); px(1, 0, 5, 2, "#cfc6b8"); px(2, 4, 3, 2, "#e8452c"); px(1, 1, 2, 1, "#4c9a2a"); }));
const satchel = once(() => sprite(7, 7, (px) => { px(0, 0, 7, 7, "#c43a24"); px(0, 3, 7, 1, "#8f2616"); px(3, 3, 1, 2, "#f2c14e"); }));
const ball = once(() => sprite(5, 5, (px) => { px(1, 0, 3, 5, "#f08a24"); px(0, 1, 5, 3, "#f08a24"); px(1, 1, 1, 1, "#ffd9a8"); }));

export interface Held {
  img: HTMLCanvasElement;
  /** Offset from the feet, in pixels, to the middle of the prop. */
  dx: number;
  dy: number;
  motion: "still" | "sweep" | "toss" | "bounce";
  particle?: ParticleKind;
  every?: number; // seconds between particles
  /** How far beside the prop its particles start, so they rise past the face and not over it. */
  aside?: number;
}

/** What a person has in hand for an action, if anything. */
export function heldFor(action: ActionId): Held | null {
  switch (action) {
    case "cook":
      return { img: pan(), dx: 9, dy: -11, motion: "toss", particle: "steam", every: 0.35, aside: 1 };
    case "clean":
      return { img: broom(), dx: 8, dy: -8, motion: "sweep", particle: "dust", every: 0.4 };
    case "hobby":
      return { img: book(), dx: 0, dy: -6, motion: "still", particle: "note", every: 1.6 };
    case "eat":
      return { img: bowl(), dx: 0, dy: -7, motion: "bounce", particle: "steam", every: 0.9, aside: 9 };
    case "garden":
      return { img: can(), dx: -9, dy: -6, motion: "still", particle: "water", every: 0.12 };
    case "work":
      return { img: briefcase(), dx: 8, dy: -4, motion: "still" };
    case "school":
      return { img: satchel(), dx: 8, dy: -5, motion: "still" };
    case "shop":
      return { img: bag(), dx: 8, dy: -4, motion: "still" };
    case "play":
      return { img: ball(), dx: 9, dy: -8, motion: "toss" };
    default:
      return null;
  }
}

export const PARTICLES: Record<ParticleKind, { img: () => HTMLCanvasElement; vx: number; vy: number; life: number; sway: number }> = {
  steam: { img: once(() => sprite(2, 2, (px) => px(0, 0, 2, 2, "rgba(255,255,255,0.7)"), false)), vx: 1.5, vy: -9, life: 1.3, sway: 2 },
  dust: { img: once(() => sprite(2, 2, (px) => px(0, 0, 2, 2, "#e6d8bd"), false)), vx: 8, vy: -5, life: 0.7, sway: 0 },
  water: { img: once(() => sprite(1, 2, (px) => px(0, 0, 1, 2, "#6fb8e8"), false)), vx: -8, vy: 22, life: 0.4, sway: 0 },
  note: { img: once(() => sprite(4, 5, (px) => { px(2, 0, 1, 4, "#1f1a17"); px(3, 0, 1, 2, "#1f1a17"); px(0, 3, 3, 2, "#1f1a17"); }, false)), vx: 2, vy: -9, life: 1.8, sway: 5 },
  heart: { img: once(() => sprite(5, 4, (px) => { px(0, 0, 2, 2, "#e8452c"); px(3, 0, 2, 2, "#e8452c"); px(0, 1, 5, 1, "#e8452c"); px(1, 2, 3, 1, "#e8452c"); px(2, 3, 1, 1, "#e8452c"); }, false)), vx: 0, vy: -10, life: 1.5, sway: 4 },
  petal: { img: once(() => sprite(2, 1, (px) => px(0, 0, 2, 1, "#ffc4d2"), false)), vx: 5, vy: 7, life: 5, sway: 6 },
  leaf: { img: once(() => sprite(2, 2, (px) => { px(0, 0, 2, 1, "#e88a34"); px(0, 1, 1, 1, "#b4541f"); }, false)), vx: 6, vy: 9, life: 4, sway: 8 },
};

const CAR_COLORS = ["#e8452c", "#f08a24", "#f4f0ea", "#4a90c2", "#3b4048"];
const cars = new Map<number, HTMLCanvasElement>();
/** The n-th car. There are only a few kinds, so each is drawn once. */
export function carImage(n: number): HTMLCanvasElement {
  const kind = n % (CAR_COLORS.length + 1);
  const image = cars.get(kind) ?? drawCar(kind);
  cars.set(kind, image);
  return image;
}

function drawCar(n: number): HTMLCanvasElement {
  // One in six is the town bus.
  if (n === CAR_COLORS.length) {
    return sprite(38, 15, (px) => {
      px(0, 0, 38, 13, "#f4f0ea");
      px(0, 8, 38, 3, "#3f8a6a");
      px(0, 0, 38, 1, "#ffffff");
      for (let x = 2; x < 28; x += 6) px(x, 2, 5, 5, "#9fd0ee");
      px(29, 2, 4, 10, "#6fa3c0");
      px(34, 2, 4, 6, "#9fd0ee");
      px(6, 12, 5, 3, "#24262a");
      px(27, 12, 5, 3, "#24262a");
      px(37, 9, 1, 2, "#ffe08a");
      px(0, 9, 1, 2, "#c43a24");
    });
  }
  const color = CAR_COLORS[n % CAR_COLORS.length];
  // Every fifth car is a small van.
  if (n % 5 === 4) {
    return sprite(24, 11, (px) => { px(0, 0, 22, 9, "#f4f0ea"); px(0, 5, 24, 4, "#e8452c"); px(17, 1, 5, 4, "#9fd0ee"); px(3, 2, 5, 3, "#9fd0ee"); px(10, 2, 5, 3, "#9fd0ee"); px(4, 8, 4, 3, "#24262a"); px(16, 8, 4, 3, "#24262a"); px(23, 6, 1, 1, "#ffe08a"); });
  }
  return sprite(22, 9, (px) => { px(5, 0, 11, 4, color); px(6, 1, 4, 3, "#9fd0ee"); px(11, 1, 4, 3, "#9fd0ee"); px(0, 3, 22, 4, color); px(3, 6, 4, 3, "#24262a"); px(15, 6, 4, 3, "#24262a"); px(21, 4, 1, 1, "#ffe08a"); px(0, 4, 1, 1, "#c43a24"); });
}
