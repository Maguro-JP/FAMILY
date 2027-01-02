import { describe, expect, it } from "vitest";
import { makeHome } from "../../sim/economy";
import { generateWorld } from "../../sim/family";
import type { ActionId, RoomId } from "../../sim/types";
import { areasFor, type Rect } from "../layout";
import { seatFor } from "./furniture";

const homes = (["アパート", "マンション", "一戸建て", "二世帯住宅", "古民家"] as const).map((kind) => areasFor({ ...generateWorld(5), home: makeHome(kind, "郊外", 0) }));
/** The room `id` in every kind of home that has one. */
const roomsOf = (id: RoomId): Rect[] => homes.flatMap((areas) => areas[id as keyof typeof areas] ?? []);
const uses: [RoomId, ActionId][] = [["bedroom", "sleep"], ["kids", "sleep"], ["kitchen", "eat"], ["kitchen", "help"], ["living", "tv"]];

describe("家具の席", () => {
  it.each(uses)("%s で %s をする3人は、別々の席で部屋の中に収まる", (room, action) => {
    for (const r of roomsOf(room)) {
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
    for (const r of roomsOf("living")) {
      const seats = [0, 1, 2, 3, 4].map((n) => seatFor("living", n % 2 ? "idle" : "tv", n, "human", r, "冬")!);
      expect(new Set(seats.map((s) => `${s.x},${s.y}`)).size).toBe(5);
      expect(seats.slice(0, 2).every((s) => s.y > seats[2].y)).toBe(true);
      expect(seats.every((s) => s.pose === "sit" && s.x > r.x && s.x < r.x + r.w)).toBe(true);
    }
  });

  it("秋は、落ち葉の山の横に、重ならずに立ってはく", () => {
    for (const r of roomsOf("garden")) {
      const [first, second] = [0, 1].map((n) => seatFor("garden", "garden", n, "human", r, "秋")!);
      expect(first.x - second.x).toBeGreaterThan(12);
      expect(second.x).toBeGreaterThan(r.x);
      expect(first.x).not.toBe(seatFor("garden", "garden", 0, "human", r, "夏")!.x);
    }
  });

  it("雪だるまを作る子は、雪だるまの両側に分かれて立つ", () => {
    for (const r of roomsOf("garden")) {
      const seats = [0, 1, 2].map((n) => seatFor("garden", "snowman", n, "human", r)!);
      expect(seats[1].x - seats[0].x).toBeGreaterThan(26);
      expect(seats[0].x - seats[2].x).toBeGreaterThan(12);
      expect(seats[2].x).toBeGreaterThan(r.x);
    }
  });

  it("プールには 2 人が入り、続く子は、重ならずに横に立つ", () => {
    for (const r of roomsOf("garden")) {
      const seats = [0, 1, 2].map((n) => seatFor("garden", "splash", n, "human", r)!);
      expect(seats.map((s) => s.pose)).toEqual(["sit", "sit", "stand"]);
      expect(seats[1].x - seats[0].x).toBeGreaterThan(12);
      expect(seats.every((s) => s.x > r.x && s.x < r.x + r.w)).toBe(true);
    }
  });

  it("具合が悪い人もベッドで休む", () => {
    expect(seatFor("bedroom", "rest", 0, "human", roomsOf("bedroom")[0])?.pose).toBe("sleep");
  });
});
