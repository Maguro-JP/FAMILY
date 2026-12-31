import { describe, expect, it } from "vitest";
import { pastimeOf } from "./pastime";

const wide = { x: 0, y: 0, w: 250, h: 70 };

describe("people with nothing to do", () => {
  it("never share a pastime, however many they are", () => {
    for (const clock of [0, 20, 40, 60]) {
      const busy = Array.from({ length: 7 }, (_, n) => pastimeOf(n, clock, wide).kind).filter((k) => k !== "none");
      expect(new Set(busy).size).toBe(busy.length);
    }
  });

  it("look for books only where there is a shelf", () => {
    const kinds = (w: number) => [0, 14, 28, 42].map((t) => pastimeOf(0, t, { ...wide, w }).kind);
    expect(kinds(250)).toContain("books");
    expect(kinds(150)).not.toContain("books");
  });
});
