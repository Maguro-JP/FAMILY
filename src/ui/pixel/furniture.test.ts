import { describe, expect, it } from "vitest";
import type { ActionId } from "../../sim/types";
import { seatFor } from "./furniture";
import { VIEW_W, type Rect } from "./scenery";

// Room widths that really occur: three to a row, two to a row, and a whole row.
const rooms: Rect[] = [96, 128, 192, VIEW_W].map((w) => ({ x: 0, y: 100, w, h: 68 }));
const uses: [string, ActionId][] = [["bedroom", "sleep"], ["kids", "sleep"], ["kitchen", "eat"], ["living", "tv"]];

describe("家具の席", () => {
  it.each(uses)("%s で %s をする3人は、別々の席で部屋の中に収まる", (room, action) => {
    for (const r of rooms) {
      const seats = [0, 1, 2].map((n) => seatFor(room, action, n, "human", r)!);
      expect(new Set(seats.map((s) => `${s.x},${s.y}`)).size).toBe(3);
      for (const s of seats) {
        expect(s.x).toBeGreaterThan(r.x);
        expect(s.x).toBeLessThan(r.x + r.w);
        expect(s.y).toBeLessThanOrEqual(r.y + r.h);
      }
    }
  });

  it("冬のリビングでは、2 人がこたつに入り、続く人はソファーに座る", () => {
    for (const r of rooms) {
      const seats = [0, 1, 2, 3, 4].map((n) => seatFor("living", n % 2 ? "idle" : "tv", n, "human", r, "冬")!);
      expect(new Set(seats.map((s) => `${s.x},${s.y}`)).size).toBe(5);
      expect(seats.slice(0, 2).every((s) => s.y > seats[2].y)).toBe(true);
      expect(seats.every((s) => s.pose === "sit" && s.x > r.x && s.x < r.x + r.w)).toBe(true);
    }
  });

  it("秋は、落ち葉の山の横に、重ならずに立ってはく", () => {
    for (const r of rooms) {
      const [first, second] = [0, 1].map((n) => seatFor("garden", "garden", n, "human", r, "秋")!);
      expect(first.x - second.x).toBeGreaterThan(12);
      expect(second.x).toBeGreaterThan(r.x);
      expect(first.x).not.toBe(seatFor("garden", "garden", 0, "human", r, "夏")!.x);
    }
  });

  it("雪だるまを作る子は、雪だるまの両側に分かれて立つ", () => {
    for (const r of rooms) {
      const seats = [0, 1, 2].map((n) => seatFor("garden", "snowman", n, "human", r)!);
      expect(seats[1].x - seats[0].x).toBeGreaterThan(26);
      expect(seats[0].x - seats[2].x).toBeGreaterThan(12);
      expect(seats[2].x).toBeGreaterThan(r.x);
    }
  });

  it("プールには 2 人が入り、続く子は、重ならずに横に立つ", () => {
    for (const r of rooms) {
      const seats = [0, 1, 2].map((n) => seatFor("garden", "splash", n, "human", r)!);
      expect(seats.map((s) => s.pose)).toEqual(["sit", "sit", "stand"]);
      expect(seats[1].x - seats[0].x).toBeGreaterThan(12);
      expect(seats.every((s) => s.x > r.x && s.x < r.x + r.w)).toBe(true);
    }
  });

  it("具合が悪い人もベッドで休む", () => {
    expect(seatFor("bedroom", "rest", 0, "human", rooms[2])?.pose).toBe("sleep");
  });
});
