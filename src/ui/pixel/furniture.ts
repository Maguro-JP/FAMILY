/**
 * Pictures of the furniture, where they stand in each room, and the spots where people use them.
 * Furniture is separate from the painted room so people can pass in front of and behind it.
 */
import type { ActionId, Comfort, HomeKind, RoomId, World } from "../../sim/types";
import { tone, widthOf } from "./art";
import { built, type Pen } from "./builder";
import { HOME_STYLE, type Wood } from "./homeStyle";
import { tree } from "./nature";
import { wallHeight, type Rect } from "./scenery";
import { fanFrame, gardenSnowman, leafHeap, paddlingPool, poolFront, warmTable } from "./seasonal";

/* ------------------------------ pictures ------------------------------ */

const BRASS = "#f2d27a";
const leg = (px: Pen, x: number, y: number, h: number, color: string, w = 1.8) => px.shape([[x, y], [x + w, y], [x + w - 0.3, y + h], [x + 0.3, y + h]], color);
/** A drawer or door front: a panel with a lit upper edge. */
const front = (px: Pen, x: number, y: number, w: number, h: number, wood: string) => {
  px.round(x, y, w, h, 0.7, tone(wood, 0.16));
  px.round(x + 0.35, y + 0.45, w - 0.7, h - 0.8, 0.5, tone(wood, -0.12));
};

const bed = (cover: string, { wood, woodDark, woodLight }: Wood) =>
  built(30, 15, (px) => {
    leg(px, 3, 13, 2, woodDark);
    px.round(0, 0, 3.2, 15, 1.4, woodDark);
    px.round(0.4, 0.3, 1.2, 13, 0.6, woodLight);
    px.round(3, 5, 25.4, 8, 1.2, "#f4f0ea");
    px.round(11.6, 4.6, 16.8, 8, 1.6, cover);
    px.round(11.6, 4.6, 4, 8, 1.4, tone(cover, -0.45));
    for (const x of [18.5, 22.5, 26]) px.round(x, 5.6, 0.5, 6, 0.2, tone(cover, 0.14));
    px.round(3.8, 3.2, 7.6, 5.2, 2, "#ffffff");
    px.round(4.6, 7.2, 6, 0.7, 0.3, "#d9d3ca");
    px.round(3, 12, 25.4, 2, 0.6, wood);
    px.round(27.6, 5, 2.4, 10, 1.1, woodDark);
  });
const wardrobe = ({ wood, woodDark, woodLight }: Wood) =>
  built(15, 25, (px) => {
    px.round(0, 1, 15, 24, 0.8, wood);
    px.round(-0.3, 0, 15.6, 2, 0.8, woodLight);
    front(px, 1, 3, 6.2, 15.4, wood);
    front(px, 7.8, 3, 6.2, 15.4, wood);
    for (const x of [2.2, 9]) px.round(x, 4.2, 3.8, 12.8, 0.6, tone(wood, -0.2));
    front(px, 1, 19.4, 13, 3.8, wood);
    for (const x of [6, 8.4]) px.round(x, 9.6, 0.7, 3, 0.3, BRASS);
    px.round(6.2, 21, 2.6, 0.7, 0.3, BRASS);
    px(0, 24, 15, 1, woodDark);
  });
const nightstand = ({ wood, woodDark, woodLight }: Wood) =>
  built(9, 15, (px) => {
    px(4.1, 4, 0.8, 3, woodDark);
    px.shape([[2.6, 0], [6.4, 0], [8, 4.2], [1, 4.2]], "#f6d58a");
    px.shape([[2.6, 0], [4, 0], [3.2, 4.2], [1, 4.2]], "#fff0c4");
    px.round(0, 7.6, 9, 7.4, 0.8, wood);
    px.round(-0.3, 6.8, 9.6, 1.5, 0.7, woodLight);
    front(px, 1, 9.2, 7, 4.4, wood);
    px.disc(4.5, 11.3, 0.6, BRASS);
  });
const desk = (pc: boolean, { wood, woodDark, woodLight }: Wood) =>
  built(24, 17, (px) => {
    if (pc) {
      px(11.6, 6.6, 1.8, 1.6, "#2c3440");
      px.round(7, 0, 11, 7, 0.9, "#2c3440");
      px.fade(7.9, 0.9, 9.2, 5.1, ["#a9dcf4", "#5fa9d6"]);
      for (const [y, w] of [[2, 5], [3.3, 3], [4.6, 4]]) px.round(9, y, w, 0.6, 0.3, "#ffffff");
    } else {
      // an open notebook, a pencil and a lamp
      px.shape([[2.4, 8], [3.6, 5], [10.4, 5], [10, 8]], "#ffffff");
      for (const y of [5.9, 6.9]) px(4.2, y, 5, 0.35, "#9aa3ad");
      px.shape([[12.4, 8], [13.6, 3.4], [14.4, 3.6], [13.4, 8]], "#e8452c");
      px.round(16, 7.2, 4, 0.9, 0.4, "#5b6670");
      px.shape([[17.6, 7.4], [18.8, 2], [19.5, 2.2], [18.4, 7.4]], "#5b6670");
      px.shape([[16.4, 0], [20, 0.8], [20.6, 3.6], [14.6, 2.2]], "#f2c14e");
    }
    for (const x of [1, 3.8]) leg(px, x, 10, 7, woodDark);
    px.round(14.6, 10, 8.4, 7, 0.5, wood);
    front(px, 15.4, 10.8, 6.8, 2.6, wood);
    front(px, 15.4, 13.8, 6.8, 2.6, wood);
    for (const y of [12, 15]) px.disc(18.8, y, 0.45, BRASS);
    px.round(-0.2, 8, 24.4, 2.5, 0.8, woodLight);
    px(0.3, 10, 23.4, 0.6, woodDark);
  });
const shelf = ({ wood, woodDark, woodLight }: Wood) =>
  built(16, 24, (px) => {
    px.round(0, 0, 16, 24, 0.9, wood);
    px.round(0, 0, 16, 1.2, 0.6, woodLight);
    const colors = ["#d9503a", "#f08a24", "#3d6fa8", "#f4f0ea", "#5a9a45", "#7a5a9a", "#f2c14e"];
    [2, 9, 16].forEach((y, row) => {
      px(1.2, y, 13.6, 6.2, tone(woodDark, 0.35));
      let x = 1.5;
      for (let i = 0; x < 13; i++) {
        const thick = i % 3 === 2 ? 1.1 : 1.8;
        const h = 4.2 + ((i * 3 + row) % 3) * 0.6;
        const color = colors[(i * 2 + row * 3) % colors.length];
        if (i === 5 + row) {
          // one book leans on its neighbours
          px.shape([[x + 0.2, y + 6.2], [x + 1.8, y + 1.7], [x + 3, y + 2.1], [x + 1.5, y + 6.2]], color);
          break;
        }
        px.round(x, y + 6.2 - h, thick, h, 0.25, color);
        px(x + 0.3, y + 7 - h, thick - 0.6, 0.5, tone(color, -0.5));
        x += thick + 0.1;
      }
      px(1, y + 6.1, 14, 0.8, woodLight);
    });
  });
const sofa = ({ woodDark }: Wood, [body, seat]: [string, string]) =>
  built(44, 17, (px) => {
    for (const x of [3, 39.2]) leg(px, x, 14, 3, woodDark);
    px.round(2.4, 0, 39.2, 13, 3, body);
    for (const x of [4.4, 22.4]) px.round(x, 1, 17.2, 7.6, 2, tone(body, -0.14));
    px.round(3, 12, 38, 3.2, 1, tone(body, 0.2));
    for (const x of [4.4, 22.2]) {
      px.round(x, 7.8, 17.4, 5, 1.6, seat);
      px.round(x + 1, 8.3, 15.4, 1, 0.5, tone(seat, -0.3));
    }
    for (const x of [0, 38.6]) {
      px.round(x, 4.6, 5.4, 10.6, 2.2, tone(body, 0.08));
      px.round(x + 0.7, 5.1, 4, 1.4, 0.7, tone(body, -0.28));
    }
    px.shape([[6.6, 3.6], [12.2, 2.8], [12.8, 8.8], [6.8, 9.2]], "#f2c14e");
    px.shape([[7.4, 4.4], [11.5, 3.8], [11.7, 5], [7.5, 5.6]], "#f8dc92");
  });
/** Three legless chairs in a row, for a room with straw mats. People sit where they would on the sofa. */
const floorChairs = ([body, seat]: [string, string]) =>
  built(44, 17, (px) => {
    for (const x of [4, 16, 28]) {
      px.round(x + 1, 3, 10, 11, 2.2, body);
      px.round(x + 2.2, 4, 7.6, 6, 1.6, tone(body, -0.16));
      px.round(x, 11, 12, 4.4, 1.7, tone(body, 0.2));
      px.round(x, 10.6, 12, 3.8, 1.7, seat);
      px.round(x + 1.2, 11, 9.6, 0.9, 0.4, tone(seat, -0.3));
    }
  });
/** Bedding laid straight on the mats. */
const futon = (cover: string) =>
  built(30, 12, (px) => {
    px.round(0, 3, 30, 9, 1.8, "#cfc8ba");
    px.round(0, 2, 30, 9, 1.8, "#f4f0ea");
    px.round(10, 1.6, 20, 9, 1.8, cover);
    px.round(10, 1.6, 3, 9, 1.3, "#ffffff");
    for (let i = 0; i < 4; i++) for (const y of [4, 7.6]) px.disc(16 + i * 3.6 + (y > 5 ? 1.8 : 0), y, 0.6, tone(cover, -0.55));
    px.round(1.6, 1, 7.6, 5.6, 2, "#ffffff");
    px.round(2.4, 5.4, 6, 0.7, 0.3, "#d9d3ca");
  });
/** A paper lantern on legs. */
const paperLamp = () =>
  built(9, 27, (px) => {
    px.fade(0.6, 0.6, 7.8, 13.6, ["#fff4d0", "#f4d898"]);
    for (const x of [0, 8.2]) px(x, 0, 0.8, 27, "#452c1c");
    for (const x of [2.9, 5.6]) px(x, 0.5, 0.4, 13.6, "#b08a54");
    for (const y of [0, 4.7, 9.4, 14]) px(0, y, 9, y % 14 ? 0.4 : 0.8, y % 14 ? "#b08a54" : "#452c1c");
    px(0, 23, 9, 0.8, "#452c1c");
  });
export const tvFrame = (state: "off" | 0 | 1, { wood, woodDark, woodLight }: Wood) =>
  built(24, 21, (px) => {
    px.round(0.6, 14.2, 22.8, 6.8, 0.6, wood);
    px.round(0.3, 13.8, 23.4, 1.3, 0.6, woodLight);
    for (const x of [2, 12.6]) {
      front(px, x, 15.9, 9.4, 3.6, wood);
      px.round(x + 3.4, 17.3, 2.6, 0.7, 0.3, woodDark);
    }
    px(8, 12.8, 8, 1.2, "#1a1c20");
    px.round(0, 0, 24, 13.2, 1, "#26282c");
    if (state === "off") {
      px.fade(1, 1, 22, 11.2, ["#4a586c", "#2b3442"]);
      px.shape([[4, 1], [9, 1], [3.2, 12.2], [1, 12.2], [1, 8.6]], "#53637a");
    } else {
      // two pictures of someone walking through a landscape
      const [x, sky, land] = state === 0 ? [7, ["#7fc6ee", "#d3eefb"], "#6cbf5a"] : [15, ["#ffd48a", "#fff0c4"], "#e88a5a"];
      px.fade(1, 1, 22, 11.2, sky as string[]);
      px.shape([[1, 9], [7, 7], [14, 8.8], [23, 7.2], [23, 12.2], [1, 12.2]], land as string);
      px.round((x as number) - 1.6, 5.4, 3.6, 5.6, 1.2, "#e8452c");
      px.disc((x as number) + 0.2, 4.2, 1.6, "#f7d2b0");
    }
  });
const plant = () =>
  built(11, 18, (px) => {
    // long leaves that bend outwards from the pot
    const blade = (tip: [number, number], bend: [number, number], color: string) =>
      px.shape([[5, 12], [bend[0] - 0.9, bend[1]], tip, [bend[0] + 0.9, bend[1] + 0.8], [6.2, 12]], color);
    blade([-0.4, 6.4], [1.6, 7], "#3f8a24");
    blade([11.4, 5.4], [9.2, 6.4], "#3f8a24");
    blade([1.4, 2], [2.8, 5.2], "#4c9a2a");
    blade([9.4, 1.4], [8, 5], "#4c9a2a");
    blade([5.2, -0.6], [5.2, 5], "#6cc248");
    px.shape([[1.6, 12], [9.4, 12], [8.4, 18], [2.6, 18]], "#c0563f");
    px.round(1, 11, 9, 2, 0.6, "#d8705a");
  });
const lowTable = ({ woodDark, woodLight }: Wood) =>
  built(26, 9, (px) => {
    for (const x of [2, 22.2]) leg(px, x, 5, 4, woodDark);
    px.round(0, 1.8, 26, 3.4, 1.4, woodLight);
    px.round(0.8, 4.6, 24.4, 0.9, 0.4, woodDark);
    px.round(5.8, 0, 3, 2.6, 0.7, "#ffffff");
    px.disc(9.1, 1.2, 0.6, "#ffffff");
    px.shape([[13.6, 2.8], [14.8, 1.3], [20.4, 1.3], [20, 2.8]], "#5fa9d6");
  });
const diningTable = ({ woodDark, woodLight }: Wood, comfort: Comfort) => {
  const up = comfort === "ゆとり" ? 6 : 0; // room for the flowers
  return built(40, 13 + up, (px) => {
    for (const x of [2, 36.2]) leg(px, x, 6 + up, 7, woodDark);
    px.round(0, 2 + up, 40, 4.4, 1.3, woodLight);
    px.round(0.6, 5.9 + up, 38.8, 1, 0.5, woodDark);
    px(12, 2 + up, 16, 5.4, "#fbf8f1");
    px(12, 6.6 + up, 16, 0.8, "#e8452c");
    if (comfort === "節約") {
      // rice balls on one plate
      px.round(15, 2.6, 10, 1.6, 0.8, "#dfe6ea");
      for (const x of [16.2, 20.2]) {
        px.shape([[x, 3.2], [x + 1.6, 0.2], [x + 3.4, 3.2]], "#ffffff");
        px(x + 1, 2, 1.3, 1.3, "#1f1a17");
      }
      return;
    }
    if (comfort === "ゆとり") {
      // a bunch of flowers and a cake
      px.shape([[19.2, 7], [16.6, 3.4], [20, 2.4], [23.4, 3.6], [20.8, 7]], "#4c9a2a");
      for (const [x, y, c] of [[17, 2.6, "#e8452c"], [20.2, 1.4, "#f7a8b8"], [23, 2.8, "#f2c14e"]] as const) {
        px.disc(x, y, 1.6, c);
        px.disc(x, y, 0.5, "#ffffff");
      }
      px.round(27, 5.2, 7, 3, 0.6, "#fff3dc");
      px.round(27, 5, 7, 1.1, 0.5, "#e8452c");
      px.disc(30.5, 4.6, 0.7, "#c43a24");
    } else px.disc(20, -0.1, 0.9, "#f08a24");
    px.shape([[18, up], [22, up], [21.4, 3.2 + up], [18.6, 3.2 + up]], "#4a90c2");
    for (const x of [4, 12.8, 25.4, 33]) {
      px.round(x, 3 + up, 4.2, 1.3, 0.6, "#ffffff");
      px.round(x + 0.9, 2.3 + up, 2.4, 1.2, 0.6, "#f2c14e");
    }
  });
};
const chair = ({ wood, woodDark, woodLight }: Wood) =>
  built(8, 14, (px) => {
    for (const x of [0.2, 6]) leg(px, x, 8, 6, woodDark);
    px.round(0, 0, 8, 8, 1.3, woodDark);
    px.round(1.2, 1.2, 5.6, 5, 0.8, wood);
    px.round(-0.2, 7, 8.4, 2.2, 0.8, woodLight);
  });
const fridge = () =>
  built(13, 28, (px) => {
    px.round(0, 0, 13, 28, 1.6, "#cdd6dc");
    px.round(0, 0, 11.6, 9.8, 1.5, "#f0f4f6");
    px.round(0, 10.4, 11.6, 17, 1.5, "#f0f4f6");
    px.round(1, 3.6, 0.9, 4.4, 0.4, "#7d8890");
    px.round(1, 12.6, 0.9, 6.4, 0.4, "#7d8890");
    px.disc(6.4, 4.4, 1.4, "#f2c14e");
    px.shape([[5.6, 13.6], [9, 14], [8.6, 18], [5.2, 17.6]], "#f7b7a8");
    px(1, 27.2, 11, 0.8, "#7d8890");
  });
export const stoveFrame = (state: "off" | 0 | 1) =>
  built(22, 21, (px) => {
    if (state !== "off") {
      for (const [x, tall] of state === 0 ? [[4, 1.8], [6.4, 1.3], [8.6, 1.8]] : [[4, 1.3], [6.4, 1.9], [8.6, 1.2]]) {
        px.shape([[x - 0.9, 5.2], [x, 5.2 - tall], [x + 0.9, 5.2]], "#ff8a2a");
        px.shape([[x - 0.4, 5.2], [x, 5.2 - tall * 0.5], [x + 0.4, 5.2]], "#ffe08a");
      }
    }
    const [pot, shine] = state === "off" ? ["#c43a24", "#e8705a"] : ["#5b6670", "#8f9aa4"];
    const y = state === "off" ? 0.8 : 0;
    px.round(2, y + 1, 9, 0.9, 0.4, pot);
    px.round(3, y, 7, 4, 1, pot);
    px.round(3.8, y + 0.7, 1, 2.4, 0.5, shine);
    px.round(0, 5, 22, 16, 1, "#e6eaed");
    px.round(-0.2, 4.8, 22.4, 2, 0.7, "#aeb9c1");
    for (const x of [3, 6, 9]) px.disc(x, 8.4, 0.9, "#4b5058");
    px.round(13.6, 7.9, 5.6, 1.1, 0.5, "#e8452c");
    px.round(2.6, 10.4, 16.8, 9, 0.9, "#9aa3ad");
    px.fade(3.8, 12.2, 14.4, 6, state === "off" ? ["#3a4452", "#20262f"] : ["#5a2413", "#d9702a"]);
    px.round(4, 11, 14, 0.7, 0.3, "#e9edf0");
  });
/** Sink with a tap, a drying rack and a cupboard below. */
const sink = ({ woodDark }: Wood) =>
  built(24, 18, (px) => {
    px.round(12.4, 0, 0.9, 4.4, 0.4, "#8f9aa4");
    px.round(12.4, 0, 4, 0.9, 0.4, "#aab5bd");
    px(15.6, 0.4, 0.8, 1.3, "#8f9aa4");
    for (const [x, y, c] of [[2, 0.6, "#7fc3e8"], [4, 0, "#ffffff"], [6, 0.8, "#f2c14e"]] as const) px.round(x, y, 1.3, 4, 0.6, c);
    px.round(0, 6, 24, 12, 0.6, "#ecdcbc");
    px.round(-0.2, 3.8, 24.4, 2.6, 0.8, "#d5dbe0");
    px.round(8.6, 4.2, 10, 1.1, 0.5, "#8f9aa4");
    for (const x of [1, 12.4]) px.round(x, 7.4, 10.6, 8.2, 0.6, "#dcc79c");
    for (const x of [1.6, 13]) px.round(x, 8, 9.4, 7, 0.5, "#f3e6cb");
    for (const x of [9.6, 13.7]) px.round(x, 9.8, 0.7, 3, 0.3, woodDark);
    px(0, 16.4, 24, 1.6, "#a8926a");
  });
/** Low cabinet with a telephone and a vase. */
const cabinet = ({ wood, woodDark, woodLight }: Wood) =>
  built(16, 17, (px) => {
    px.shape([[2, 5], [3, 2.4], [6.4, 2.4], [7.4, 5]], "#3b4048");
    px.round(1, 1, 7.4, 1.6, 0.7, "#3b4048");
    px.disc(4.7, 3.7, 0.8, "#c9d2d8");
    px(12.2, -0.4, 0.4, 2, "#4c9a2a");
    for (const [x, y, c] of [[11.4, 0.2, "#e8452c"], [13.4, -0.1, "#f7a8b8"]] as const) px.disc(x, y, 0.9, c);
    px.shape([[11.4, 1.2], [13.6, 1.2], [14.2, 3.4], [13.4, 5], [11.6, 5], [10.8, 3.4]], "#4a90c2");
    for (const x of [1, 13.2]) leg(px, x, 15, 2, woodDark);
    px.round(0, 5, 16, 11, 0.7, wood);
    px.round(-0.3, 4.7, 16.6, 1.4, 0.6, woodLight);
    for (const y of [6.8, 11.2]) {
      front(px, 1, y, 14, 3.8, wood);
      px.disc(8, y + 1.9, 0.6, "#f2c14e");
    }
  });
/** A tank of bright fish on the cabinet, for families with money to spare. */
const fishTank = ({ wood, woodDark, woodLight }: Wood) =>
  built(20, 21, (px) => {
    px.fade(0, 0, 20, 11, ["#a8e0f2", "#4aa6cc"]);
    px(0, 9.2, 20, 1.8, "#d9c08a");
    for (const [x, h] of [[3, 5], [4.4, 3.4], [16, 4.6]]) px.shape([[x - 0.6, 9.4], [x - 0.9, 9.4 - h * 0.6], [x, 9.4 - h], [x + 0.6, 9.4 - h * 0.5], [x + 0.5, 9.4]], "#3f8a24");
    for (const [x, y, c] of [[8.6, 3.2, "#f08a24"], [13, 5.6, "#e8452c"], [7.2, 6.8, "#f2c14e"]] as const) {
      px.shape([[x + 0.8, y], [x + 2.8, y - 1.1], [x + 2.8, y + 1.1]], c);
      px.disc(x, y, 1.2, c);
      px.disc(x - 0.4, y - 0.2, 0.25, "#1f1a17");
    }
    for (const [x, y] of [[11, 2], [11.6, 3.6], [10.8, 5]]) px.disc(x, y, 0.35, "#ffffff");
    px(0, 0, 20, 0.9, "#3b4048");
    px.round(0, 11, 20, 10, 0.6, wood);
    px.round(-0.2, 10.8, 20.4, 1.3, 0.6, woodLight);
    for (const x of [1, 10.4]) front(px, x, 12.8, 8.6, 6.8, wood);
    for (const x of [8.2, 11]) px.round(x, 15, 0.7, 2.4, 0.3, BRASS);
    px(0, 20.2, 20, 0.8, woodDark);
  });
const basket = () =>
  built(11, 11, (px) => {
    px.disc(3.4, 3, 2.6, "#ffffff");
    px.disc(7.2, 2.6, 2.6, "#7fb8e0");
    px.disc(5.4, 2.6, 1.8, "#f7c6d0");
    px.shape([[0.6, 4], [10.4, 4], [9.4, 11], [1.6, 11]], "#cda868");
    for (const x of [2.6, 4.5, 6.4, 8.3]) px(x - 0.2, 5, 0.5, 5.6, "#b48c4c");
    for (const y of [6.8, 8.8]) px(1.2, y, 8.6, 0.4, "#b48c4c");
    px.round(-0.1, 3.2, 11.2, 1.9, 0.9, "#e3c48a");
  });
const rug = (w: number, color: string, h = 11) =>
  built(w, h, (px) => {
    for (let y = 0.6; y < h - 0.4; y += 1.2) for (const x of [-0.9, w - 0.3]) px(x, y, 1.2, 0.5, tone(color, -0.4));
    px.round(0, 0, w, h, 0.8, color);
    px.round(1.8, 1.6, w - 3.6, h - 3.2, 1, tone(color, -0.4));
    px.round(2.5, 2.3, w - 5, h - 4.6, 0.8, color);
    for (let i = 7; i < w - 5; i += 6) px.shape([[i - 1.6, h / 2], [i, h / 2 - 1.1], [i + 1.6, h / 2], [i, h / 2 + 1.1]], tone(color, -0.5));
  });
const floorLamp = () =>
  built(9, 27, (px) => {
    px(4.1, 5, 0.8, 20, "#5b4a3a");
    px.round(1.6, 25, 5.8, 2, 0.9, "#5b4a3a");
    px.shape([[2.4, 0], [6.6, 0], [9, 6.2], [0, 6.2]], "#f6d58a");
    px.shape([[2.4, 0], [4, 0], [2.6, 6.2], [0, 6.2]], "#fff0c4");
    px(0, 5.6, 9, 0.6, "#e0b45c");
  });
const toys = () =>
  built(22, 9, (px) => {
    for (const [x, y, c] of [[0, 5, "#4a90c2"], [4.2, 5, "#f2c14e"], [2.1, 0.9, "#e8452c"]] as const) {
      px.round(x, y, 4, 4, 0.5, c);
      px.round(x + 0.9, y + 0.9, 2.2, 2.2, 0.4, tone(c, -0.35));
    }
    px.disc(16, 5.6, 3.4, "#f08a24");
    px.shape([[12.7, 5], [19.3, 5], [19.3, 6.2], [12.7, 6.2]], "#fff3dc");
    px.disc(14.9, 3.9, 0.7, "#ffd9a8");
  });
const teddy = () =>
  built(9, 11, (px) => {
    const [fur, dark, pale] = ["#c08a52", "#a8703c", "#e3bf94"];
    for (const x of [1.6, 7.4]) px.disc(x, 1.4, 1.4, dark);
    px.disc(4.5, 7.6, 3, fur);
    for (const x of [1.4, 7.6]) px.disc(x, 6.8, 1.2, dark);
    for (const x of [2, 7]) px.disc(x, 9.7, 1.4, dark);
    px.disc(4.5, 7.9, 1.8, pale);
    px.disc(4.5, 3.2, 3.1, fur);
    px.disc(4.5, 4.2, 1.4, pale);
    for (const x of [3, 6]) px.disc(x, 2.8, 0.4, "#1f1a17");
    px.disc(4.5, 3.8, 0.5, "#1f1a17");
  });
const armchair = ({ woodDark }: Wood) =>
  built(20, 17, (px) => {
    for (const x of [1.4, 16.8]) leg(px, x, 14, 3, woodDark);
    px.round(2, 0, 16, 13, 3, "#3f6b5a");
    px.round(4, 1.2, 12, 7.4, 2, "#4f7f6c");
    px.round(3, 12, 14, 3, 0.8, "#2b4a3e");
    px.round(4, 8, 12, 5, 1.6, "#5f927d");
    for (const x of [0, 15.4]) {
      px.round(x, 5, 4.6, 10.2, 2, "#345a4b");
      px.round(x + 0.7, 5.5, 3.2, 1.2, 0.6, "#6d9c89");
    }
  });
/** The washing line; the washing is taken in when it rains or snows. */
const laundry = (dry: boolean) =>
  built(34, 20, (px) => {
    for (const x of [0, 33]) px(x, 0, 1, 20, "#8a949c");
    px(0, 1, 34, 0.7, "#8a949c");
    if (!dry) return;
    px.round(4, 1.8, 7, 8.6, 0.5, "#ffffff");
    px(4, 8.6, 7, 0.7, "#9cc4e0");
    px.shape([[13, 2], [15.6, 1.8], [17, 2.8], [18.4, 1.8], [21, 2], [22.2, 4.6], [20.4, 5.2], [20, 4.4], [20, 9], [14, 9], [14, 4.4], [13.6, 5.2], [11.8, 4.6]], "#e8452c");
    px.shape([[24.4, 1.8], [29.6, 1.8], [30, 11.4], [27.6, 11.4], [27, 5.4], [26.4, 11.4], [24, 11.4]], "#4a90c2");
    for (const x of [5, 9.6, 15, 19, 25.2, 28.6]) px(x, 1, 0.6, 1.7, "#e3b06a");
  });
const flowerBed = (season: string) =>
  built(26, 9, (px) => {
    const colors = season === "冬" ? ["#7a8f5a"] : season === "秋" ? ["#f08a24", "#c43a24", "#f2c14e"] : ["#e8452c", "#ffffff", "#f2c14e", "#f3a9bd"];
    for (let i = 0; i < 6; i++) {
      const [x, y] = [3 + i * 4, 1.6 + (i % 2)];
      px(x - 0.25, y, 0.5, 5, "#4c9a2a");
      px.shape([[x, 5.4], [x + 1.7, 3.8], [x + 0.4, 5.8]], "#4c9a2a");
      if (season === "冬") {
        px.disc(x, y + 1.6, 1.1, colors[0]);
        continue;
      }
      for (let p = 0; p < 5; p++) px.disc(x + Math.cos(p * 1.257) * 0.95, y + Math.sin(p * 1.257) * 0.95, 0.85, colors[i % colors.length]);
      px.disc(x, y, 0.6, colors[i % colors.length] === "#f2c14e" ? "#a8642a" : "#ffe08a");
    }
    px.round(0, 5, 26, 4, 0.7, "#8a5f3a");
    px.round(0, 5, 26, 1.1, 0.5, "#b08354");
    for (const x of [6.5, 13, 19.5]) px(x, 6, 0.4, 3, "#6b4629");
  });

/* ------------------------------ placement ------------------------------ */

export interface Furniture {
  /** Set for furniture the scene animates. */
  id?: "tv" | "stove" | "windy" | "fan" | "snowman";
  img: HTMLCanvasElement;
  x: number; // centre
  base: number; // floor contact; also the depth
  /** Its near side, the same size, drawn over people who sit inside it. */
  front?: HTMLCanvasElement;
  flat?: boolean; // rugs: always under people
}

export function furnitureIn(room: Exclude<RoomId, "outside">, r: Rect, season: string, weather: World["weather"], kind: HomeKind = "一戸建て", comfort: Comfort = "ふつう"): Furniture[] {
  const style = HOME_STYLE[kind];
  const w = style.wood;
  const snow = weather === "雪";
  const floor = r.y + wallHeight(r);
  const at = (img: HTMLCanvasElement, frac: number, depth: number, more: Partial<Furniture> = {}): Furniture => ({
    img,
    x: Math.round(Math.min(r.x + r.w - widthOf(img) / 2 - 1, Math.max(r.x + widthOf(img) / 2 + 1, r.x + r.w * frac))),
    base: floor + depth,
    ...more,
  });
  const sleepOn = (cover: string) => (style.floorLiving ? futon(cover) : bed(cover, w));
  // Rugs are the first thing a family goes without.
  const pieces = (list: Furniture[]) => (comfort === "節約" ? list.filter((f) => !f.flat) : list);
  switch (room) {
    case "bedroom":
      return pieces([
        at(rug(Math.round(r.w * 0.3), style.rug.bedroom), 0.6, 33, { flat: true }),
        at(nightstand(w), 0.35, 5),
        at(wardrobe(w), 0.9, 5),
        at(basket(), 0.6, 5),
        ...BEDS.map((f) => at(sleepOn(style.bedCover), f, 22)),
      ]);
    case "kids":
      return pieces([
        at(rug(Math.round(r.w * 0.28), "#f08a24"), 0.66, 34, { flat: true }),
        at(desk(false, w), 0.38, 5),
        at(shelf(w), 0.9, 5),
        ...BEDS.map((f) => at(sleepOn("#4a90c2"), f, 22)),
        at(teddy(), 0.93, 20),
        at(toys(), 0.74, 33),
      ]);
    case "study":
      return pieces([
        at(rug(Math.round(r.w * 0.36), "#5a7a9a"), 0.5, 33, { flat: true }),
        at(desk(true, w), 0.2, 6),
        at(shelf(w), 0.91, 5),
        at(plant(), 0.4, 4),
        at(armchair(w), 0.5, 22),
      ]);
    case "living":
      return pieces([
        // Sofa, table and rug make one place to sit.
        at(rug(62, style.rug.living, 21), SOFA, 33, { flat: true }),
        comfort === "ゆとり" ? at(fishTank(w), 0.545, 5) : at(cabinet(w), 0.56, 5),
        ...(r.w > 220 ? [at(shelf(w), 0.34, 5)] : []),
        at(style.floorLiving ? paperLamp() : floorLamp(), 0.03, 8),
        at(style.floorLiving ? floorChairs(style.sofa) : sofa(w, style.sofa), SOFA, 13),
        at(tvFrame("off", w), 0.72, 6, { id: "tv" }),
        at(plant(), 0.97, 6),
        at(lowTable(w), SOFA, 26),
        ...(season === "冬" ? [at(warmTable(style.quilt, w), (tableX(r) - r.x) / r.w, 35)] : []),
        ...(season === "夏" ? [at(fanFrame("off"), 0.95, 21, { id: "fan" })] : []),
      ]);
    case "kitchen":
      return pieces([
        at(stoveFrame("off"), 0.12, 5, { id: "stove" }),
        at(fridge(), 0.93, 5),
        at(sink(w), 0.62, 4),
        at(chair(w), 0.5 - 13 / r.w, 19),
        at(chair(w), 0.5, 19),
        at(chair(w), 0.5 + 13 / r.w, 19),
        at(diningTable(w, comfort), 0.5, 28),
      ]);
    case "garden":
      return pieces([
        at(tree(false, season, snow), 0.2, 6, { id: "windy" }),
        at(laundry(!["雨", "雪", "台風"].includes(weather)), 0.52, 8, { id: "windy" }),
        at(tree(true, season, snow), 0.87, 10, { id: "windy" }),
        at(flowerBed(season), 0.3, 32),
        ...(season === "夏" && ["晴れ", "くもり", "猛暑"].includes(weather) ? [at(paddlingPool(), POOL, 33, { front: poolFront() })] : []),
        ...(snow ? [at(gardenSnowman(2), POOL, 33, { id: "snowman" })] : []),
        ...(season === "秋" && weather !== "台風" ? [at(leafHeap(), HEAP, 32)] : []),
      ]);
  }
}

const BEDS = [0.14, 0.46];
const SOFA = 0.2;
/** Where the heap of leaves is across the garden. */
const HEAP = 0.76;
/** Where the paddling pool, or the snowman, is across the garden. */
const POOL = 0.74;
/** The middle of the heated table, beside the sofa so that nobody sits in front of anybody. */
const tableX = (r: Rect) => Math.round(Math.max(r.x + 24, r.x + r.w * SOFA) + 41);

export type PoseKind = "stand" | "sit" | "sleep";
export interface Seat {
  x: number;
  y: number;
  /** Draw depth, when it differs from y (lying on a bed, sitting on a sofa). */
  z: number;
  pose: PoseKind;
  /** Nothing in the room to sit on here, so the person brings a stool. */
  stool?: boolean;
}

/** Where the n-th person doing `action` in `room` should be, or null to stand anywhere. In winter they gather at the heated table, in autumn they sweep the leaves. */
export function seatFor(room: string, action: ActionId, n: number, kind: "human" | "robot" | "pet", r: Rect, season = ""): Seat | null {
  const floor = r.y + wallHeight(r);
  const seat = (frac: number, depth: number, pose: PoseKind, z = 0, dx = 0): Seat => ({ x: Math.round(r.x + r.w * frac + dx), y: floor + depth, z: floor + depth + z, pose });
  const onStool = (frac: number, depth: number, dx: number): Seat => ({ ...seat(frac, depth, "sit", 0, dx), stool: true });
  if (kind === "robot") {
    if (action === "sleep") return seat(0.58, 9, "sleep");
    if (action === "cook") return seat(0.12, 12, "stand", 0, n * 12);
    return null;
  }
  if (action === "sleep" || action === "rest") {
    if (kind === "pet") return seat(0.6, 32, "sleep", 0, n * 20 - 10);
    if (room !== "bedroom" && room !== "kids") return seat(0.6, 30, "sleep", 0, n * 26);
    const f = BEDS[n];
    // Beds first; anyone else gets a futon on the floor in front.
    if (f !== undefined) {
      const x = Math.round(Math.max(r.x + 17, r.x + r.w * f));
      return { x, y: floor + 20, z: floor + 22.5, pose: "sleep" };
    }
    return seat(0.24, 36, "sleep", 0, (n - BEDS.length) * 30);
  }
  if (kind === "pet") return action === "eat" ? seat(0.86, 34, "stand", 0, -n * 18) : null;
  if (action === "cook") return seat(0.12, 12, "stand", 0, 2 + n * 12);
  if (action === "eat") {
    if (n < 3) return seat(0.5, 20, "sit", 0, [-13, 13, 0][n]);
    return onStool(0.5, 37, [-24, 24, -8, 8][(n - 3) % 4]);
  }
  if (season === "冬" && room === "living" && (action === "tv" || action === "idle")) {
    // Two with their legs under the quilt, three on the sofa beside them. The table is drawn over their legs.
    if (n < 2) return { x: tableX(r) + [-9, 9][n], y: floor + 31, z: floor + 32, pose: "sit" };
    if (n >= 5) return action === "idle" ? null : { x: r.x + r.w - 10 - (n - 5) * 14, y: floor + 24, z: floor + 24, pose: "sit", stool: true };
    return seatFor(room, "tv", n - 2, kind, r);
  }
  if (action === "tv") {
    const x = Math.max(r.x + 24, r.x + r.w * SOFA);
    if (n < 3) return { x: Math.round(x + [-12, 12, 0][n]), y: floor + 13, z: floor + 14, pose: "sit" };
    return onStool(0.5, 24, (n - 3) * 16);
  }
  if (action === "hobby") {
    if (room === "bedroom") return onStool(0.7, 31, n * 16);
    if (room === "study") return n === 0 ? seat(0.5, 22, "sit", 1) : seat(0.2, 14, "stand", 0, (n - 1) * 14);
    if (room === "kids") return n === 0 ? seat(0.38, 13, "stand") : onStool(0.6, 31, (n - 1) * 15);
  }
  if (action === "splash") {
    const x = Math.round(Math.min(r.x + r.w - 22, r.x + r.w * POOL));
    if (n < 2) return { x: x + [-10, 10][n], y: floor + 31, z: floor + 31, pose: "sit" };
    return { x: x - 28 - (n - 2) * 14, y: floor + 30, z: floor + 30, pose: "stand" };
  }
  if (action === "snowman") return seat(POOL, 31, "stand", 0, [-19, 17][n] ?? -19 - (n - 1) * 16);
  // Beside the heap, each a little further from it, so that the leaves fly towards it.
  if (action === "garden" && season === "秋") return seat(HEAP, n === 0 ? 30 : 33, "stand", 0, -26 - n * 17); // in front of the flowers
  if (action === "garden") return seat(0.3, 22, "stand", 0, n * 16 - 6);
  return null;
}
