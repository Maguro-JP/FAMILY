import { describe, expect, it } from "vitest";
import { aroundFurniture, room, standAt, wayAround, type Floor } from "./floor";

// A living room: a low table on the left, toys on the right, and a passage in front of and behind both.
const table = { left: 20, right: 60, top: 18, bottom: 27 };
const toys = { left: 90, right: 116, top: 24, bottom: 34 };
const living: Floor = { area: { x: 9, y: 11, w: 170, h: 26 }, blocks: [table, toys] };
const inside = (p: { x: number; y: number }) => living.blocks.some((b) => p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom);

describe("部屋の中の立ち位置", () => {
  it("8 人が同じ所に立とうとしても、重ならず、家具の上にも立たない", () => {
    const people: { x: number; y: number }[] = [];
    for (let i = 0; i < 8; i++) people.push(standAt({ x: 40, y: 22 }, people, living));
    people.forEach((p, i) => {
      expect(inside(p)).toBe(false);
      expect(room(p, people.filter((_, j) => j !== i))).toBeGreaterThanOrEqual(15);
    });
  });

  it("空いていれば、行きたい所にそのまま立つ", () => {
    expect(standAt({ x: 75, y: 30 }, [{ x: 40, y: 30 }], living)).toEqual({ x: 75, y: 30 });
  });
});

describe("部屋の中の歩き方", () => {
  const walk = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const points = [from, ...wayAround(from, to, living), to];
    return points.slice(1).flatMap((p, i) => Array.from({ length: 50 }, (_, k) => ({ x: points[i].x + ((p.x - points[i].x) * k) / 50, y: points[i].y + ((p.y - points[i].y) * k) / 50 })));
  };

  it("机とおもちゃの上を通らずに、部屋の端から端まで歩く", () => {
    expect(walk({ x: 10, y: 25 }, { x: 170, y: 28 }).some(inside)).toBe(false);
  });

  it("さえぎる物が無ければ、まっすぐ歩く", () => {
    expect(wayAround({ x: 65, y: 20 }, { x: 85, y: 30 }, living)).toEqual([]);
  });

  it("扉から出る人も入る人も、壁ぎわを横へ歩かず、壁の家具の後ろを通らない", () => {
    const [door, spot] = [{ x: 170, y: 3 }, { x: 130, y: 30 }]; // nothing on the floor between them
    for (const way of [walk(door, spot), walk(spot, door)]) expect(way.filter((p) => p.y < living.area.y && Math.abs(p.x - door.x) > 1)).toEqual([]);
  });

  it("家の中の区間だけを回り道にし、扉と町の道順は変えない", () => {
    const path = [{ x: 170, y: 25, enter: true, door: "living" }, { x: 5, y: 80, jump: true, place: "street" }, { x: 300, y: 80 }];
    const out = aroundFurniture({ x: 10, y: 25 }, "living", path, new Map([["living", living]]));
    expect(out.length).toBeGreaterThan(path.length);
    expect(out.slice(-3)).toEqual(path);
  });
});
