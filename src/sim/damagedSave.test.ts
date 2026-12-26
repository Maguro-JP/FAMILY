import { describe, expect, it } from "vitest";
import { generateWorld, migrateWorld } from "./family";
import { createRng } from "./random";
import type { World } from "./types";
import { advance } from "./world";

/** A save as it comes from a file: plain JSON, a day into the family's life. */
function savedWorld(): Record<string, unknown> & { members: Record<string, unknown>[] } {
  return JSON.parse(JSON.stringify(advance(generateWorld(1), createRng(1), 1440).world));
}

/** The world must survive a whole day, which touches every part of a member. */
function livesOn(world: World | null): void {
  expect(world).not.toBeNull();
  expect(advance(world!, createRng(2), 1440).world.minutes).toBe(world!.minutes + 1440);
}

describe("a save with missing parts", () => {
  const worldKeys = Object.keys(generateWorld(1)).filter((k) => !["version", "members", "minutes"].includes(k));
  it.each(worldKeys)("opens without world.%s", (key) => {
    const raw = savedWorld();
    delete raw[key];
    livesOn(migrateWorld(raw));
  });

  const memberKeys = Object.keys(generateWorld(1).members[0]);
  it.each(memberKeys)("opens when a member has no %s", (key) => {
    const raw = savedWorld();
    delete raw.members[0][key];
    livesOn(migrateWorld(raw));
  });

  it("opens when nested values and list entries are null", () => {
    const raw = savedWorld();
    raw.members[0].feelings = { joy: null };
    raw.members[0].thoughts = [null];
    raw.log = [null, ...(raw.log as unknown[])];
    raw.home = { kind: "一戸建て" };
    livesOn(migrateWorld(raw));
  });

  it("keeps the ids of the living apart after filling a missing one", () => {
    const raw = savedWorld();
    delete raw.members[0].id;
    const world = migrateWorld(raw)!;
    expect(new Set(world.members.map((m) => m.id)).size).toBe(world.members.length);
    expect(world.members.every((m) => Number(m.id.slice(1)) < world.nextId)).toBe(true);
  });

  it("goes on when only pets are left in the save", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const raw = savedWorld();
      raw.members = [{ role: "猫", name: "ミケ" }];
      expect(advance(migrateWorld(raw)!, createRng(seed), 6 * 1440).world.members.length).toBeGreaterThan(0);
    }
  });

  it("leaves a healthy save exactly as it is", () => {
    const raw = savedWorld();
    expect(migrateWorld(structuredClone(raw))).toEqual(raw);
  });

  it("gives a home without its rooms the rooms of its kind back, and keeps the added ones", () => {
    const world = generateWorld(4);
    const opened = migrateWorld({ ...world, home: { ...world.home, kind: "一戸建て", rooms: ["study", "attic"] } })!;
    expect(opened.home.rooms).toEqual(["bedroom", "kids", "kitchen", "living", "garden", "study"]);
  });

  it("refuses a save without a family", () => {
    for (const bad of [null, {}, [], "x", { ...savedWorld(), members: [] }, { ...savedWorld(), members: [null] }, { ...savedWorld(), minutes: "7" }]) {
      expect(migrateWorld(bad)).toBeNull();
    }
  });
});
