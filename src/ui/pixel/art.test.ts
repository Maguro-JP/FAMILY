import { describe, expect, it } from "vitest";
import { doubled } from "./art";

const grid = (rows: string[]) => Uint32Array.from(rows.join(""), (c) => (c === "#" ? 1 : 0));
const show = (px: Uint32Array, w: number) => Array.from({ length: px.length / w }, (_, y) => [...px.slice(y * w, y * w + w)].map((v) => (v ? "#" : ".")).join(""));

describe("doubled", () => {
  it("cuts the corners of a staircase and keeps straight edges and single pixels", () => {
    expect(show(doubled(grid(["#..", "##.", "###"]), 3, 3, false), 6)).toEqual(["##....", "###...", "###...", "#####.", "######", "######"]);
    expect(show(doubled(grid(["...", ".#.", "..."]), 3, 3, false), 6)).toEqual(["......", "......", "..##..", "..##..", "......", "......"]);
  });

  it("rounds a block at the border only when nothing lies beyond it", () => {
    const block = grid(["##", "##"]);
    expect(show(doubled(block, 2, 2, false), 4)).toEqual(["####", "####", "####", "####"]);
    expect(show(doubled(block, 2, 2, true), 4)).toEqual([".##.", "####", "####", ".##."]);
  });
});
