import { describe, expect, it } from "vitest";
import { createRng } from "../../sim/random";
import { isTown, planRoute, reroute, STREET, type Street, type Waypoint } from "./route";

const rooms: Record<string, { x: number; y: number }> = { bedroom: { x: 0, y: 100 }, kids: { x: 200, y: 100 }, living: { x: 0, y: 170 }, kitchen: { x: 200, y: 170 } };
const street: Street = { feet: new Map([...Object.entries(rooms).map(([id, r]) => [id, { x: r.x + 100, y: r.y + 32 }] as const), ["entrance", { x: 60, y: 205 }]]), walkY: 85, gateY: 93 };
const places = [...Object.keys(rooms), "school", "shop"];
const spotIn = (p: string) => (rooms[p] ? { x: rooms[p].x + 40, y: rooms[p].y + 50 } : { x: p === "school" ? 30 : 160, y: 80 });
const inside = (place: string, p: { x: number; y: number }) =>
  isTown(place) ? p.y <= 95 : p.x >= rooms[place].x && p.x < rooms[place].x + 200 && p.y >= rooms[place].y + 29 && p.y < rooms[place].y + 70;

describe("歩く道順", () => {
  it("途中で何度行き先が変わっても、壁を抜けず目的地に着く", () => {
    const rng = createRng(3);
    const pick = () => places[Math.floor(rng() * places.length)];
    let at = spotIn("living");
    let here = "living";
    let path: Waypoint[] = [];
    for (let n = 0; n < 3000; n++) {
      const to = pick();
      const fading = !!path[0]?.enter && rng() < 0.5;
      if (fading) at = { x: path[0].x, y: path[0].y };
      path = reroute(at, here, path, fading, to, spotIn(to), street);
      // Walk part of the way (or all of it) before the next change of mind.
      const steps = Math.floor(rng() * (path.length + 1));
      for (let i = 0; i < steps; i++) {
        const next = path.shift()!;
        if (next.jump) here = next.place!;
        expect(inside(here, next), `${here} → ${to}`).toBe(true);
        at = { x: next.x, y: next.y };
      }
      if (path.length === 0) {
        here = to;
        expect(at).toEqual(spotIn(to));
      }
    }
  });

  it("外出は玄関を通る", () => {
    const path = planRoute(spotIn("bedroom"), "bedroom", "school", spotIn("school"), street);
    expect(path.filter((p) => p.door).map((p) => p.door)).toEqual(["bedroom", "living", "entrance"]);
    expect(path.find((p) => p.place === STREET)).toBeTruthy();
  });

  it("引っ越しで元の部屋が無くなったら、壁を抜けずその場に現れる", () => {
    expect(planRoute({ x: 0, y: 0 }, "study", "living", spotIn("living"), street)).toMatchObject([{ jump: true, place: "living" }]);
  });
});
