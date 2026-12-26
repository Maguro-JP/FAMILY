/** What a family brings out for the season: a warm table, a fan, a paddling pool, a heap of leaves. */
import { tone } from "./art";
import { built } from "./builder";
import type { Wood } from "./homeStyle";

/** The low table of the winter, with a heater under it and a quilt all round. */
export const warmTable = (cover: string, { woodDark, woodLight }: Wood) =>
  built(34, 14, (px) => {
    px.shape([[3, 4], [31, 4], [34, 11.4], [32.6, 13.6], [1.4, 13.6], [0, 11.4]], cover);
    // the quilt falls in folds, with a pale band along its edge
    for (const [x, foot] of [[7, 5], [12, 11], [17, 17], [22, 23], [27, 29]]) px.line([[x, 5.4], [foot, 11.4]], 0.4, tone(cover, 0.18));
    for (const [x, foot] of [[9.5, 8], [14.5, 14], [19.5, 20], [24.5, 26]]) px.line([[x, 5.4], [foot, 11.2]], 1, tone(cover, -0.2));
    px.shape([[0.3, 11], [33.7, 11], [33.2, 12.6], [0.8, 12.6]], "#fbf3e2");
    px.round(2, 2.6, 30, 3, 1.3, woodLight);
    px.round(2.8, 5, 28.4, 0.8, 0.4, woodDark);
    // mandarins in a bowl, and tea
    for (const [x, y] of [[14.6, 1.6], [17.2, 1.5], [19.6, 1.7], [16.1, -0.1], [18.4, 0]]) px.disc(x, y, 1.35, y < 1 ? "#f59b3a" : "#f08a24");
    px.shape([[12.4, 2], [21.8, 2], [20.2, 4.2], [14, 4.2]], "#8a4a34");
    px.round(6.4, 1.4, 3, 2.6, 0.6, "#ffffff");
    px.round(6.4, 2.2, 3, 0.6, 0.2, "#5fa9d6");
  });

/** An electric fan. The blades are drawn at two angles and take turns while it runs. */
export const fanFrame = (state: "off" | 0 | 1) =>
  built(13, 23, (px) => {
    px.oval(6.5, 21.2, 5, 1.7, "#e9eef0");
    px.oval(6.5, 20.7, 4.2, 1, "#ffffff");
    px.disc(8.6, 21, 0.45, "#e8452c");
    px(5.9, 12, 1.2, 8.6, "#cfd8dc");
    px.disc(6.5, 6.5, 6.2, "#f4f8f9");
    px.disc(6.5, 6.5, 5.6, "#d3e6ee");
    const turn = state === "off" ? 0.2 : state * 1.05 + 0.5;
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.094;
      const at = (r: number, d: number): [number, number] => [6.5 + Math.cos(a + d) * r, 6.5 + Math.sin(a + d) * r];
      px.shape([at(0.8, 0), at(3.4, -0.5), at(5, -0.2), at(5, 0.35), at(3.2, 0.6)], state === "off" ? "#5fa9d6" : "#7fc0e4");
    }
    for (let i = 0; i < 8; i++) px.line([[6.5, 6.5], [6.5 + Math.cos(i * 0.785) * 5.8, 6.5 + Math.sin(i * 0.785) * 5.8]], 0.2, "#ffffff");
    px.disc(6.5, 6.5, 1.3, "#ffffff");
    px.disc(6.5, 6.5, 0.6, "#e8452c");
  });

/** A paddling pool with a toy duck in it, wide enough for two children. */
export const paddlingPool = () =>
  built(40, 14, (px) => {
    px.oval(20, 8.4, 20, 5.6, "#3f8fc4");
    px.oval(20, 5.6, 20, 5, "#ff8a6a");
    px.oval(20, 5.7, 17.8, 3.8, "#4d9ccf");
    px.oval(20, 6.3, 17.2, 3.2, "#8fd0ee");
    px.line([[7, 5.6], [11, 6]], 0.4, "#e2f3fb");
    px.line([[17, 4.6], [22, 4.6]], 0.4, "#e2f3fb");
  });

/** The near side of the pool, drawn over whoever sits in the water. Same size as the pool. */
export const poolFront = () => {
  const band = (y: number, rx: number, ry: number, from: number) =>
    Array.from({ length: 25 }, (_, i): [number, number] => [20 - Math.cos((i / 24) * Math.PI) * rx, Math.max(from, y + Math.sin((i / 24) * Math.PI) * ry)]);
  return built(40, 14, (px) => {
    px.shape([...band(8.4, 20, 5.6, 8.4), [40, 5.6], ...band(5.6, 20, 5, 5.6).reverse()], "#3f8fc4");
    px.shape([...band(5.6, 20, 5, 5.6), ...band(5.7, 17.8, 3.8, 5.7).reverse()], "#ff8a6a");
    px.shape([[3, 6.6], [37, 6.6], ...band(6.3, 17, 3.1, 6.6).reverse()], "#8fd0ee");
    for (let i = 0; i < 9; i++) px.disc(4.4 + i * 3.9, 9.6 + Math.sin((i / 8) * Math.PI) * 2.4, 0.8, i % 2 ? "#ffd23c" : "#ffffff");
    px.line([[14, 8.4], [19, 8.7]], 0.4, "#e2f3fb");
    px.oval(20, 7, 2.2, 1.3, "#ffd23c");
    px.disc(21.5, 5.2, 1.3, "#ffd23c");
    px.shape([[22.5, 4.9], [24.1, 5.4], [22.5, 5.9]], "#f08a24");
    px.disc(21.9, 4.9, 0.3, "#1f1a17");
  }, false);
};

/** Fallen leaves swept together, and the rake. */
export const leafHeap = () =>
  built(26, 17, (px) => {
    px.line([[23.6, 0.6], [18.4, 13.4]], 0.9, "#a87c52");
    px.shape([[0, 16.4], [2.6, 12], [7, 8.6], [11.6, 7.6], [16, 9.4], [19.4, 13], [21, 16.4]], "#c4662c");
    const colors = ["#d9482b", "#f08a24", "#f2c14e", "#e5702a", "#b5532a"];
    for (let i = 0; i < 42; i++) {
      const row = i % 6;
      const wide = 2.4 + row * 1.5;
      const x = 11 + (((i * 7) % 13) / 6 - 1) * wide;
      const y = 8.8 + row * 1.3;
      const a = i * 2.4;
      px.shape([[x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.1], [x - Math.sin(a) * 0.8, y + Math.cos(a) * 0.7], [x - Math.cos(a) * 1.5, y - Math.sin(a) * 1.1], [x + Math.sin(a) * 0.8, y - Math.cos(a) * 0.7]], colors[i % 5]);
    }
    for (let i = 0; i < 5; i++) px.line([[18.2, 13], [15.8 + i * 1.3, 16.6]], 0.45, "#6b7278");
  });

/** The snowman in the garden as it grows: 0 a big ball, 1 a head on top, 2 dressed. All the same size. */
export const gardenSnowman = (step: 0 | 1 | 2) =>
  built(26, 27, (px) => {
    const ball = (x: number, y: number, r: number) => {
      px.disc(x, y, r, "#cfdde8");
      px.disc(x - r * 0.12, y - r * 0.14, r * 0.86, "#ffffff");
    };
    if (step === 2) {
      for (const side of [-1, 1]) {
        px.line([[13 + side * 6, 16], [13 + side * 11.6, 11.4]], 0.8, "#7a4a28");
        px.line([[13 + side * 9.4, 13.2], [13 + side * 11.8, 13.6]], 0.6, "#7a4a28");
      }
    }
    ball(13, 19.4, 7.4);
    if (step === 0) return;
    ball(13, 9.2, 5);
    if (step === 1) return;
    px.shape([[9, 4.6], [17, 4.6], [16, 0.2], [10, 0.2]], "#3f8fc4");
    px.round(8, 4, 10, 1.4, 0.6, "#2f6f9c");
    for (const x of [11.2, 14.8]) px.disc(x, 8.4, 0.6, "#1f1a17");
    px.shape([[12.7, 9.4], [17, 10.3], [12.7, 11]], "#f08a24");
    px.round(8.6, 12.6, 8.8, 2, 1, "#e8452c");
    px.round(14.4, 13.6, 2, 4.6, 0.7, "#c43a24");
    for (const y of [18, 21]) px.disc(12.4, y, 0.6, "#1f1a17");
  });
