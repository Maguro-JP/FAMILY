import { describe, expect, it } from "vitest";
import { makeHome } from "../../sim/economy";
import { generateWorld } from "../../sim/family";
import { hasBooks, pastimeOf } from "./pastime";

const living = { x: 0, y: 0, w: 177, h: 80 };

describe("people with nothing to do", () => {
  it("never share a pastime, however many they are", () => {
    for (const clock of [0, 20, 40, 60]) {
      const busy = Array.from({ length: 7 }, (_, n) => pastimeOf(n, clock, living).kind).filter((k) => k !== "none");
      expect(new Set(busy).size).toBe(busy.length);
    }
  });

  it("look for books only where there is a shelf", () => {
    const world = generateWorld(5);
    const kinds = (home: "一戸建て" | "古民家", comfort: "ふつう" | "ゆとり") => {
      const books = hasBooks({ home: makeHome(home, "郊外", 0), money: { ...world.money, comfort } });
      return [0, 14, 28, 42].map((t) => pastimeOf(0, t, living, books).kind);
    };
    expect(kinds("一戸建て", "ふつう")).toContain("books");
    expect(kinds("古民家", "ふつう")).not.toContain("books");
    expect(kinds("一戸建て", "ゆとり")).not.toContain("books");
  });
});
