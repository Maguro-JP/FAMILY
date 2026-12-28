import { describe, expect, it } from "vitest";
import { STROLL_SPEED, looksAtGoods, strollTo } from "./stroll";

const place = { x: 100, w: 60 };

describe("people who have arrived in town", () => {
  it("stay inside the place while they move about", () => {
    for (const area of ["park", "shop"]) {
      for (let t = 0; t < 60; t += 0.5) {
        const x = strollTo(area, t, 0.3, 155, place);
        expect(x).toBeGreaterThan(place.x);
        expect(x).toBeLessThan(place.x + place.w);
      }
    }
  });

  it("have the time to walk to the other end of the park before they turn back", () => {
    const ends = [0, 6.5].map((t) => strollTo("park", t, 0, 130, place));
    expect(Math.abs(ends[0] - ends[1]) / STROLL_SPEED).toBeLessThan(6.5);
    expect(ends[0]).not.toBe(ends[1]);
  });

  it("look at the goods and then turn round", () => {
    const views = Array.from({ length: 50 }, (_, i) => looksAtGoods(i / 10));
    expect(views).toContain(true);
    expect(views).toContain(false);
  });
});
