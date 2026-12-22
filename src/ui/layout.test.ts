import { describe, expect, it } from "vitest";
import { generateWorld } from "../sim/family";
import { layout } from "./layout";

describe("町での立ち位置", () => {
  it.each([2, 3, 4])("学校に%s人いても、隣の人と重なりきらず学校の中に収まる", (n) => {
    const world = generateWorld(5);
    const one = world.members[0];
    world.members = Array.from({ length: n }, (_, i) => ({ ...one, id: `p${i}`, role: "娘" as const, age: 10, action: "school" as const, room: "outside" as const }));
    const xs = [...layout(world).values()].map((s) => (s.x / 100) * 384).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(n < 4 ? 18 : 16);
    expect(xs[0]).toBeGreaterThan(0);
    expect(xs[n - 1]).toBeLessThan(64);
  });

  it("公園を歩き回る 3 人は、いつ見ても重ならない", () => {
    const world = generateWorld(5);
    const one = world.members[0];
    world.members = Array.from({ length: 3 }, (_, i) => ({ ...one, id: `p${i}`, age: 30, action: "walk" as const, room: "outside" as const }));
    for (world.minutes = 600; world.minutes < 1000; world.minutes += 4) {
      const xs = [...layout(world).values()].map((s) => (s.x / 100) * 384).sort((a, b) => a - b);
      expect(Math.min(xs[1] - xs[0], xs[2] - xs[1])).toBeGreaterThan(18);
    }
  });
});
