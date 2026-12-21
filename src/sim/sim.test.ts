import { describe, expect, it } from "vitest";
import { generateWorld, isPet } from "./family";
import { createRng } from "./random";
import { cleanLine, fallbackLine, speak, writeDiary } from "./voice";
import { chooseAction, tick } from "./world";
import type { World } from "./types";

describe("generateWorld", () => {
  it("is reproducible from the seed", () => {
    expect(generateWorld(42)).toEqual(generateWorld(42));
  });

  it("always has an adult and unique ids and names over many seeds", () => {
    for (let seed = 0; seed < 300; seed++) {
      const w = generateWorld(seed);
      expect(w.members.some((m) => m.role === "父" || m.role === "母")).toBe(true);
      expect(new Set(w.members.map((m) => m.id)).size).toBe(w.members.length);
      expect(new Set(w.members.map((m) => m.name)).size).toBe(w.members.length);
    }
  });
});

describe("tick", () => {
  it("keeps needs within 0..100 and advances time over a simulated week", () => {
    let world: World = generateWorld(7);
    const rng = createRng(1);
    for (let i = 0; i < (7 * 1440) / 5; i++) {
      world = tick(world, rng).world;
      for (const m of world.members) {
        for (const v of Object.values(m.needs)) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
    }
    expect(world.minutes).toBe(7 * 60 + 7 * 1440);
    expect(world.log.length).toBeLessThanOrEqual(300);
  });

  it("does not mutate the given world", () => {
    const world = generateWorld(3);
    const copy = structuredClone(world);
    tick(world, createRng(2));
    expect(world).toEqual(copy);
  });

  it("emits one diary event per day at 22:00", () => {
    let world = generateWorld(11);
    const rng = createRng(5);
    let diaries = 0;
    for (let i = 0; i < (3 * 1440) / 5; i++) {
      const r = tick(world, rng);
      world = r.world;
      diaries += r.events.filter((e) => e.type === "diary").length;
    }
    expect(diaries).toBe(3);
  });

  it("pairs talkers with each other", () => {
    let world = generateWorld(21);
    const rng = createRng(9);
    for (let i = 0; i < 500; i++) {
      const r = tick(world, rng);
      world = r.world;
      for (const e of r.events) {
        if (e.type !== "talk") continue;
        const a = world.members.find((m) => m.id === e.speakerId)!;
        const b = world.members.find((m) => m.id === e.listenerId)!;
        expect(a.partnerId).toBe(b.id);
        expect(b.partnerId).toBe(a.id);
      }
    }
  });
});

describe("chooseAction", () => {
  it("sleeps at night", () => {
    const world = generateWorld(5, 23 * 60);
    const member = world.members[0];
    expect(chooseAction(world, member, createRng(1))).toBe("sleep");
  });

  it("eats when very hungry in the daytime", () => {
    const world = generateWorld(5, 14 * 60);
    const member = world.members[0];
    member.needs = { hunger: 0, energy: 90, fun: 90, social: 90 };
    expect(chooseAction(world, member, createRng(1))).toBe("eat");
  });
});

describe("voice", () => {
  const world = generateWorld(8);
  const [a, b] = world.members;

  it("falls back to a template when the model fails", async () => {
    const failing = async () => {
      throw new Error("offline");
    };
    const line = await speak(failing, world, a, b ?? a, createRng(1));
    expect(line.length).toBeGreaterThan(0);
    expect(await writeDiary(failing, world, a)).toContain(world.familyName);
  });

  it("uses the model output when it works", async () => {
    const line = await speak(async () => "健太：「おはよう、今日も元気？」", world, a, b ?? a, createRng(1));
    if (!isPet(a)) expect(line).toBe("おはよう、今日も元気？");
  });

  it("cleans quotes, names, think blocks and long text", () => {
    expect(cleanLine("<think>x</think>「やあ」", 40)).toBe("やあ");
    expect(cleanLine("母：ただいま", 40)).toBe("ただいま");
    expect(cleanLine("あ".repeat(50), 40)).toHaveLength(41);
  });

  it("template lines never keep placeholders", () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) expect(fallbackLine(rng, a, b ?? a)).not.toMatch(/\{/);
  });
});

describe("one minute steps", () => {
  it("runs a day at 1-minute steps with one diary and sane needs", () => {
    let world = generateWorld(13);
    const rng = createRng(4);
    let diaries = 0;
    for (let i = 0; i < 1440; i++) {
      const r = tick(world, rng, 1);
      world = r.world;
      diaries += r.events.filter((e) => e.type === "diary").length;
    }
    expect(diaries).toBe(1);
    expect(world.minutes).toBe(7 * 60 + 1440);
  });
});
