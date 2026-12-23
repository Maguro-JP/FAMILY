/** What the shopkeepers put out for the season: something strung over the street, and something by the door. */
import { built, type Pen } from "./builder";

/** A paper lantern hanging from `y`. */
const lantern = (px: Pen, x: number, y: number, color: string, band: string) => {
  px(x - 0.2, y - 0.6, 0.4, 1, "#5b4a3c");
  px.glow(x, y + 2.3, 1.9, color);
  px(x - 1.85, y + 2, 3.7, 0.6, band);
  px.round(x - 1, y, 2, 0.7, 0.3, "#3b2a20");
  px.round(x - 1, y + 4, 2, 0.7, 0.3, "#3b2a20");
};
const blossom = (px: Pen, x: number, y: number) => {
  for (let i = 0; i < 5; i++) px.disc(x + Math.sin(i * 1.257) * 0.9, y - Math.cos(i * 1.257) * 0.9, 0.75, i % 2 ? "#f9c3d5" : "#f5a9c4");
  px.disc(x, y, 0.45, "#f2c14e");
};
const leaf = (px: Pen, x: number, y: number, color: string) => {
  for (const turn of [-1.2, -0.6, 0, 0.6, 1.2]) {
    const [tx, ty] = [x + Math.sin(turn) * 2.1, y + Math.cos(turn) * 2.1];
    px.shape([[x - Math.cos(turn) * 0.6, y + Math.sin(turn) * 0.6], [tx, ty], [x + Math.cos(turn) * 0.6, y - Math.sin(turn) * 0.6]], color);
  }
  px.line([[x, y], [x, y - 1.2]], 0.3, "#7a4a2a");
};

/** A rope between two poles, `w` wide, with the ornaments of the season on it. It hangs a little in the middle. */
export const streetRope = (season: string, w: number, h: number) =>
  built(w, h, (px) => {
    const sag = (x: number) => 1.5 + 4.5 * (1 - ((x - w / 2) / (w / 2)) ** 2);
    for (const x of [0, w - 1.2]) {
      px(x, 1, 1.2, h - 1, season === "冬" ? "#5a6a5c" : "#9a6b42");
      px.disc(x + 0.6, 0.8, 1, "#f2c14e");
    }
    px.line(Array.from({ length: 25 }, (_, i): [number, number] => [(w * i) / 24, sag((w * i) / 24)]), 0.35, season === "冬" ? "#3f7a4a" : "#6b5038");
    const step = season === "冬" ? 3.2 : 6.4;
    for (let x = step, i = 0; x < w - 2; x += step, i++) {
      const y = sag(x);
      if (season === "春") i % 2 ? blossom(px, x, y + 0.6) : lantern(px, x, y, "#f7b3cb", "#ffffff");
      else if (season === "夏") lantern(px, x, y, i % 2 ? "#ffffff" : "#e8452c", i % 2 ? "#e8452c" : "#ffffff");
      else if (season === "秋") leaf(px, x, y + 1.2, ["#d9482b", "#f08a24", "#f2c14e"][i % 3]);
      else px.glow(x, y + 0.8, 0.8, ["#ffd76a", "#ff7a5c", "#8fd0ff", "#9be08a"][i % 4]);
    }
  });

/** Blossom in a tub, paper wishes on bamboo, a crate of the harvest, or a fir with lights. */
export const byTheDoor = (season: string, snow: boolean) =>
  built(11, 20, (px) => {
    if (season === "春") {
      px.line([[5.5, 14], [5.2, 9], [3, 5]], 0.7, "#7a5236");
      px.line([[5.2, 9.5], [8, 5.5]], 0.6, "#7a5236");
      for (const [x, y] of [[2.4, 5], [4.6, 3.2], [7, 3.8], [8.8, 6], [5.8, 6.2], [3.6, 7.6], [7.4, 8]]) blossom(px, x, y);
      px.shape([[2.6, 14], [8.4, 14], [7.6, 20], [3.4, 20]], "#4a78a8");
      px(2.3, 13.6, 6.4, 1.1, "#6b98c4");
    } else if (season === "夏") {
      px.line([[5.4, 20], [5.4, 10], [6.4, 1.4]], 0.9, "#6f9a3e");
      // the leaves stand up and out, and the paper wishes hang below them
      for (const [x, y, side] of [[5.4, 11.4, -1], [5.4, 10, 1], [5.6, 6.6, -1], [5.9, 5, 1], [6.3, 2.4, -1], [6.4, 1.8, 1]]) {
        px.shape([[x, y + 0.6], [x + side * 2, y - 1.5], [x + side * 4.4, y - 0.6], [x + side * 2, y + 0.6]], "#8fcb52");
        px.shape([[x, y + 0.6], [x + side * 2.2, y + 0.5], [x + side * 3.8, y + 2]], "#74ab42");
      }
      for (const [x, y, c] of [[0.6, 11.6, "#e8452c"], [8.4, 10.6, "#ffd23c"], [2.2, 6.6, "#4a90c2"], [8.6, 5, "#f7a6c0"], [3.4, 13.4, "#ffffff"]] as const) px(x, y, 1.7, 4.2, c);
    } else if (season === "秋") {
      px(0.4, 13.4, 10.2, 6.6, "#b98452");
      for (const y of [15.4, 17.6]) px(0.4, y, 10.2, 0.4, "#8f6238");
      for (const [x, y, r, c] of [[2.4, 12.8, 1.9, "#f08a24"], [5.6, 12.3, 1.9, "#e5702a"], [8.7, 12.8, 1.9, "#f08a24"], [4, 10.3, 1.7, "#f59b3a"], [7.2, 10.3, 1.7, "#f08a24"]] as const) {
        px.disc(x, y, r, c);
        px.shape([[x - 0.9, y - r + 0.1], [x + 0.9, y - r + 0.1], [x, y - r + 1]], "#5f8a3c");
      }
    } else {
      px(4.7, 16, 1.6, 2.4, "#7a5236");
      px(3, 17.6, 5, 2.4, "#c43a24");
      for (const [top, half, foot] of [[8.6, 5.2, 16.4], [5.2, 4, 12], [2, 2.8, 7.6]]) px.shape([[5.5, top], [5.5 + half, foot], [5.5 - half, foot]], top === 5.2 ? "#3f8a50" : "#357845");
      if (snow) for (const [y, half] of [[16.2, 4.8], [11.8, 3.6], [7.4, 2.4]]) px.line([[5.5 - half, y], [5.5 + half, y]], 0.8, "#ffffff");
      for (const [x, y, c] of [[3.4, 14.6, "#ffd76a"], [6.2, 13.6, "#ff7a5c"], [8.4, 15.2, "#8fd0ff"], [4.4, 10.4, "#ff7a5c"], [7, 10.8, "#ffd76a"], [5.4, 6.6, "#8fd0ff"]] as const) px.glow(x, y, 0.65, c);
      px.shape(Array.from({ length: 10 }, (_, i): [number, number] => [5.5 + Math.sin(i * 0.628) * (i % 2 ? 0.7 : 1.7), 1.8 - Math.cos(i * 0.628) * (i % 2 ? 0.7 : 1.7)]), "#ffd23c");
    }
  });
