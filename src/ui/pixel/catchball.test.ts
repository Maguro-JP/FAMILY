import { describe, expect, it } from "vitest";
import { ballAt, pairUp } from "./catchball";
import { besideGuests } from "./townlife";

const at = (id: string, x: number, y = 100) => ({ id, x, y });

describe("playing catch", () => {
  it("pairs those who stand next to each other and leaves an odd one out", () => {
    const pairs = pairUp([at("c", 60), at("a", 10), at("b", 30)]);
    expect(pairs.map((p) => p.map((m) => m.id))).toEqual([["a", "b"]]);
  });

  it("carries the ball from hand to hand without a jump", () => {
    const [a, b] = [at("a", 10), at("b", 40, 96)];
    let last = ballAt(0, a, b);
    for (let t = 0.01; t < 6; t += 0.01) {
      const now = ballAt(t, a, b);
      expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThan(1);
      expect(now.x).toBeGreaterThanOrEqual(10);
      expect(now.x).toBeLessThanOrEqual(40);
      last = now;
    }
  });
});

describe("the friend at the door", () => {
  it("stands beside the guests, inside the place", () => {
    expect(besideGuests([{ x: 20, y: 0, age: 8 }], 60)).toBeGreaterThan(20);
    expect(besideGuests([{ x: 40, y: 0, age: 8 }, { x: 55, y: 0, age: 9 }], 60)).toBeLessThan(40);
  });
});
