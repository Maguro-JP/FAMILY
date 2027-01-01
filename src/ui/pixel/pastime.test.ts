import { describe, expect, it } from "vitest";
import { pastimeOf } from "./pastime";

const living = { x: 0, y: 0, w: 177, h: 80 };

describe("people with nothing to do", () => {
  it("never share a pastime, however many they are", () => {
    for (const clock of [0, 20, 40, 60]) {
      const busy = Array.from({ length: 7 }, (_, n) => pastimeOf(n, clock, living).kind).filter((k) => k !== "none");
      expect(new Set(busy).size).toBe(busy.length);
    }
  });
});
