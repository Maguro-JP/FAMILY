/** Small things people hold while busy, and the little particles their work gives off. */
import type { ActionId } from "../../sim/types";
import { built } from "./builder";
import { piece } from "./set";

export type ParticleKind = "splash" | "swept" | "steam" | "dust" | "water" | "note" | "heart" | "petal" | "leaf" | "laugh";

const once = <T,>(make: () => T) => {
  let value: T | undefined;
  return () => (value ??= make());
};

const pan = once(() => built(11, 4, (px) => {
  px.round(6.4, 1.1, 4.6, 1.1, 0.5, "#7a5230");
  px.oval(3.6, 0.9, 2.6, 0.9, "#f2c14e");
  px.shape([[0, 1], [7.2, 1], [6.2, 3.8], [1, 3.8]], "#3b4048");
  px.round(-0.1, 0.8, 7.4, 0.7, 0.35, "#6b7480");
}));
const broom = once(() => built(5, 18, (px) => {
  px.round(2.1, 0, 0.9, 12.6, 0.4, "#b07a45");
  px.shape([[1.2, 12.6], [3.9, 12.6], [5, 18], [0, 18]], "#f2d27a");
  for (const x of [1.4, 2.5, 3.6]) px.line([[2.5 + (x - 2.5) * 0.7, 14.2], [x, 17.6]], 0.3, "#d0a848");
  px.round(0.9, 12, 3.3, 1.7, 0.6, "#e8452c");
}));
/** A garden broom of twigs, broader than the one for the living room. */
const besom = once(() => built(9, 20, (px) => {
  px.round(4, 0, 1, 12, 0.4, "#c9a35a");
  px.shape([[3.2, 11], [5.8, 11], [9, 20], [0, 20]], "#9a6b3a");
  for (const x of [1.2, 2.8, 4.5, 6.2, 7.8]) px.line([[4.5 + (x - 4.5) * 0.4, 13], [x, 19.6]], 0.35, "#6e4a26");
  px.round(3, 11.4, 3, 1.4, 0.5, "#e8452c");
}));
const snowball = once(() => built(6, 6, (px) => {
  px.disc(3, 3, 2.9, "#cfdde8");
  px.disc(2.7, 2.6, 2.4, "#ffffff");
}));
const book = once(() => built(9, 6, (px) => {
  px.round(0, 0.4, 9, 5.6, 0.7, "#3d6fa8");
  px.shape([[4.5, 0.8], [2.6, 0], [0.7, 0.5], [0.7, 4.8], [2.6, 4.4], [4.5, 5.2]], "#ffffff");
  px.shape([[4.5, 0.8], [6.4, 0], [8.3, 0.5], [8.3, 4.8], [6.4, 4.4], [4.5, 5.2]], "#eef0f2");
  for (const y of [1.6, 2.6, 3.6]) for (const x of [1.4, 5.3]) px(x, y, 2.3, 0.3, "#9aa3ad");
}));
const bowl = once(() => built(6, 4, (px) => {
  px.oval(3, 1, 2.3, 1, "#ffffff");
  px.shape([[0, 1.2], [6, 1.2], [5.2, 3], [4, 3.7], [2, 3.7], [0.8, 3]], "#e8452c");
  px.round(1.9, 3.4, 2.2, 0.6, 0.2, "#c43a24");
}));
/** A bowl for mixing, with a wooden spoon standing in it. */
const mixing = once(() => built(8, 7, (px) => {
  px.line([[4.8, 3.4], [6.9, 0.5]], 0.8, "#b07a45");
  px.oval(3.8, 3.4, 3.4, 1, "#dfe6ea");
  px.oval(3.8, 3.5, 2.8, 0.7, "#f2c14e");
  px.shape([[0.3, 3.6], [7.3, 3.6], [6.7, 5.6], [5.4, 6.8], [2.2, 6.8], [0.9, 5.6]], "#f4f7f8");
  px.shape([[0.5, 4.5], [7.1, 4.5], [6.8, 5.2], [0.8, 5.2]], "#4a90c2");
}));
const riceBall = once(() => built(6, 5, (px) => {
  px.shape([[3, 0], [3.7, 0.3], [5.9, 4], [5.4, 5], [0.6, 5], [0.1, 4], [2.3, 0.3]], "#ffffff");
  px.round(1.9, 2.9, 2.2, 2.1, 0.2, "#2f3a33");
}));
const can = once(() => built(10, 6, (px) => {
  px.line([[4, 1.2], [6, 0.2], [8.6, 1.4], [8.6, 3.6]], 0.6, "#357099");
  px.shape([[3.6, 4.6], [0.4, 1.8], [1, 1.2], [4, 3]], "#4a90c2");
  px.line([[0.1, 2.2], [1.2, 0.9]], 0.8, "#357099");
  px.round(3.2, 1.4, 5.2, 4.6, 0.8, "#4a90c2");
  px.round(3.8, 2, 1, 3.2, 0.5, "#8fc0e2");
}));
const briefcase = once(() => built(7, 6, (px) => {
  px.line([[2.3, 1.3], [2.3, 0.4], [4.7, 0.4], [4.7, 1.3]], 0.6, "#3b2a1c");
  px.round(0, 1.2, 7, 4.8, 0.7, "#6b4526");
  px(0, 3, 7, 0.4, "#4a2e18");
  px.round(3, 2.6, 1, 1.3, 0.3, "#f2c14e");
}));
const bag = once(() => built(7, 8, (px) => {
  for (const [x, c] of [[1.6, "#4c9a2a"], [2.6, "#6cc248"], [4.8, "#d8a060"]] as const) px.oval(x, 1.8, 0.9, 1.7, c);
  px.shape([[0, 2], [7, 2], [6.4, 8], [0.6, 8]], "#f4f0ea");
  px(0, 2, 7, 0.6, "#cfc6b8");
  px.disc(3.5, 5.2, 1.2, "#e8452c");
}));
const satchel = once(() => built(7, 7, (px) => {
  px.round(0, 0, 7, 7, 1.2, "#a92f1c");
  px.round(0, 0, 7, 4.4, 1.2, "#d2452c");
  px.round(3, 3.6, 1, 1.6, 0.3, "#f2c14e");
}));
const ball = once(() => built(5, 5, (px) => {
  px.disc(2.5, 2.5, 2.5, "#f08a24");
  px.line([[0.3, 3], [2.5, 3.5], [4.7, 3]], 0.4, "#fff3dc");
  px.disc(1.7, 1.5, 0.6, "#ffd9a8");
}));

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

/** A low stool with a cushion, for whoever finds every chair taken. */
export const stool = once(() =>
  built(15, 9, (px) => {
    px.round(2, 3, 2, 6, 0.8, "#7a4a28");
    px.round(11, 3, 2, 6, 0.8, "#7a4a28");
    px.round(1, 2.4, 13, 2.4, 1, "#a86c3c");
    px.round(1.4, 0.2, 12.2, 2.8, 1.4, "#e08a3a");
    px.round(2.4, 0.6, 8, 0.8, 0.4, "#f3b26a");
  }),
);

/** What a person has in hand for an action, if anything. */
export function heldFor(action: ActionId | "lunch", season = ""): Held | null {
  switch (action) {
    case "cook":
      return { img: pan(), dx: 9, dy: -11, motion: "toss", particle: "steam", every: 0.35, aside: 1 };
    case "help":
      return { img: mixing(), dx: 0, dy: -7, motion: "bounce" };
    case "clean":
      return { img: broom(), dx: 8, dy: -8, motion: "sweep", particle: "dust", every: 0.4 };
    case "hobby":
      return { img: book(), dx: 0, dy: -6, motion: "still", particle: "note", every: 1.6 };
    case "eat":
      return { img: bowl(), dx: 0, dy: -7, motion: "bounce", particle: "steam", every: 0.9, aside: 9 };
    case "lunch":
      return { img: riceBall(), dx: 0, dy: -8, motion: "bounce" };
    case "garden":
      if (season === "秋") return { img: besom(), dx: 6, dy: -9, motion: "sweep", particle: "swept", every: 0.14, aside: 4 };
      return { img: can(), dx: -9, dy: -6, motion: "still", particle: "water", every: 0.12 };
    case "work":
      return { img: briefcase(), dx: 8, dy: -4, motion: "still" };
    case "school":
      return { img: satchel(), dx: 8, dy: -5, motion: "still" };
    case "shop":
      return { img: bag(), dx: 8, dy: -4, motion: "still" };
    case "play":
      return { img: ball(), dx: 9, dy: -8, motion: "toss" };
    case "snowman":
      return { img: snowball(), dx: 0, dy: -8, motion: "bounce" };
    case "splash":
      return { img: ball(), dx: 0, dy: -9, motion: "bounce", particle: "splash", every: 0.3, aside: 7 };
    default:
      return null;
  }
}

export const PARTICLES: Record<ParticleKind, { img: () => HTMLCanvasElement; vx: number; vy: number; life: number; sway: number }> = {
  steam: { img: once(() => built(2, 2, (px) => px.disc(1, 1, 1.1, "rgba(255,255,255,0.7)"), false)), vx: 1.5, vy: -9, life: 1.3, sway: 2 },
  dust: { img: once(() => built(2, 2, (px) => px.disc(1, 1, 1, "#e6d8bd"), false)), vx: 8, vy: -5, life: 0.7, sway: 0 },
  water: { img: once(() => built(1, 2, (px) => px.oval(0.5, 1, 0.5, 1, "#6fb8e8"), false)), vx: -8, vy: 22, life: 0.4, sway: 0 },
  splash: { img: once(() => built(2, 2, (px) => px.disc(1, 1, 0.8, "#bfe6f7"), false)), vx: 5, vy: -12, life: 0.45, sway: 0 },
  swept: { img: once(() => built(3, 3, (px) => px.shape([[0, 2.7], [0.4, 0.8], [2.9, 0], [2.2, 2.1]], "#d9642b"), false)), vx: 17, vy: -7, life: 0.6, sway: 2 },
  note: { img: once(() => built(4, 5, (px) => { px.line([[2.4, 4], [2.4, 0.4], [3.9, 1.6]], 0.6, "#1f1a17"); px.oval(1.5, 4.1, 1.2, 0.9, "#1f1a17"); }, false)), vx: 2, vy: -9, life: 1.8, sway: 5 },
  heart: { img: once(() => built(5, 4, (px) => { px.disc(1.3, 1.2, 1.3, "#e8452c"); px.disc(3.7, 1.2, 1.3, "#e8452c"); px.shape([[0.2, 1.9], [2.5, 0.9], [4.8, 1.9], [2.5, 4.4]], "#e8452c"); }, false)), vx: 0, vy: -10, life: 1.5, sway: 4 },
  laugh: { img: once(() => built(8, 5, (px) => { for (const [a, b] of [[[1.4, 4.2], [0.4, 1.8]], [[4, 3.4], [4, 0.4]], [[6.6, 4.2], [7.6, 1.8]]] as const) px.line([[a[0], a[1]], [b[0], b[1]]], 1, "#f08a24"); })), vx: 0, vy: -3, life: 1, sway: 0 },
  petal: { img: once(() => built(2, 1, (px) => px.oval(1, 0.5, 1.1, 0.6, "#ffc4d2"), false)), vx: 5, vy: 7, life: 5, sway: 6 },
  leaf: { img: once(() => built(2, 2, (px) => { px.shape([[0, 1.9], [0.3, 0.6], [2.1, 0], [1.6, 1.5]], "#e88a34"); px.line([[0, 1.9], [1.6, 0.5]], 0.2, "#b4541f"); }, false)), vx: 6, vy: 9, life: 4, sway: 8 },
};

const CAR_COLORS = ["#e8452c", "#f08a24", "#f4f0ea", "#3d76b8", "#3b4048"];
const CARS = ["hatchback", "roadster", "camper", "hatchback", "truck"];
/** The n-th car on the road, driving to the right. */
export const carImage = (n: number): HTMLCanvasElement => piece(CARS[n % CARS.length], 0, { cloth: CAR_COLORS[(n * 3 + 1) % CAR_COLORS.length] });
