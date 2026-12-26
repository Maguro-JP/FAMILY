import { describe, expect, it } from "vitest";
import { applyChoice, comfortOf, decider, makeHome, passYearMoney, settleSeason, yearlyExpense } from "./economy";
import { generateWorld } from "./family";
import { createRng } from "./random";
import type { Choice, HomeKind, RoomId, World } from "./types";

const OPTIONS = [
  { id: "renovate", label: "リフォームして部屋を増やす" },
  { id: "study", label: "家に書斎をつくる" },
];

/** A family in the given home that has 1000 saved and is about to answer. */
function choosing(kind: HomeKind, extra: RoomId[] = []): World {
  const world = generateWorld(5);
  world.home = makeHome(kind, "郊外", 0, extra);
  world.money.savings = 1000;
  world.pendingChoice = { id: "c1", memberId: decider(world)!.id, topic: "家", options: OPTIONS, fallback: "study", deadline: 0 };
  return world;
}

/** The options of every choice the yearly pass offers a household of this many adults, over many seeds. */
function offered(kind: HomeKind, people: number): string[][] {
  const seen: string[][] = [];
  for (let seed = 1; seed <= 60; seed++) {
    const world = generateWorld(5);
    world.home = makeHome(kind, "郊外", 0);
    world.money.savings = 2000;
    const adult = decider(world)!;
    world.members = Array.from({ length: people }, (_, i) => ({ ...structuredClone(adult), id: `adult${i}` }));
    passYearMoney(world, createRng(seed), () => {}, (choice: Choice) => seen.push(choice.options.map((o) => o.id)));
  }
  return seen;
}

describe("adding a room to the home", () => {
  it.each(["renovate", "study"])("%s costs nothing and claims nothing when the home has no room to add", (id) => {
    const world = choosing("二世帯住宅");
    const home = world.home;
    const text = applyChoice(world, createRng(1), id);
    expect(world.money.savings).toBe(1000);
    expect(world.home).toBe(home);
    expect(text).not.toContain("できました");
  });

  it.each(["アパート", "マンション"] as HomeKind[])("choosing a study builds a study (%s)", (kind) => {
    const world = choosing(kind);
    const before = world.home.rooms;
    const text = applyChoice(world, createRng(1), "study");
    expect(world.home.rooms).toEqual([...before, "study"]);
    expect(world.money.savings).toBe(800);
    expect(text).toContain("書斎ができました");
  });

  it("renovating builds whichever room is still missing", () => {
    const flat = choosing("アパート", ["study"]);
    expect(applyChoice(flat, createRng(1), "renovate")).toContain("子ども部屋ができました");
    expect(flat.home.rooms).toContain("kids");
    const house = choosing("一戸建て");
    expect(applyChoice(house, createRng(1), "renovate")).toContain("書斎ができました");
    expect(house.home.rooms).toContain("study");
    expect([flat.money.savings, house.money.savings]).toEqual([800, 800]);
  });

  it("only offers a study or a renovation to homes that can take one", () => {
    expect(offered("アパート", 1).flat()).toContain("study");
    expect(offered("アパート", 8).flat()).toContain("renovate");
    const rich = offered("二世帯住宅", 1).flat();
    expect(rich).toContain("save");
    expect(rich).not.toContain("study");
    const full = offered("二世帯住宅", 8).flat();
    expect(full.length).toBeGreaterThan(0);
    expect(full).not.toContain("move"); // no home is larger
    expect(full).not.toContain("renovate");
  });
});

describe("moving house", () => {
  const moving = (kind: HomeKind, id: string, extra: RoomId[] = []) => {
    const world = choosing(kind, extra);
    world.pendingChoice!.options = [{ id, label: "引っ越す" }];
    return { world, text: applyChoice(world, createRng(1), id) };
  };

  it("keeps an added room when the family moves somewhere cheaper, but not the old garden", () => {
    const world = choosing("一戸建て", ["study"]);
    world.pendingChoice!.options = [{ id: "cheaper", label: "家賃の安い所へ引っ越す" }];
    applyChoice(world, createRng(1), "cheaper");
    expect(world.home.kind).toBe("アパート");
    expect(world.home.rooms).toContain("study");
    expect(world.home.rooms).not.toContain("garden");
  });

  it("never swaps the largest home for a smaller one", () => {
    const { world, text } = moving("二世帯住宅", "move");
    expect(world.home.kind).toBe("二世帯住宅");
    expect(world.money.savings).toBe(1000);
    expect(text).toContain("見送りました");
  });

  it.each(["move", "area:都会"])("%s keeps the rooms that were added", (id) => {
    const { world } = moving("アパート", id, ["kids", "study"]);
    expect(world.home.rooms).toEqual(expect.arrayContaining(["kids", "study"]));
  });
});

describe("living on what there is", () => {
  const family = (savings: number): World => {
    const world = generateWorld(5);
    world.money = { ...world.money, savings, comfort: undefined };
    return world;
  };

  it("saves hard when short, and spends more with plenty", () => {
    const [short, middle, plenty] = [family(-100), family(700), family(6000)];
    expect([short, middle, plenty].map(comfortOf)).toEqual(["節約", "ふつう", "ゆとり"]);
    expect(yearlyExpense(short)).toBeLessThan(yearlyExpense(middle));
    expect(yearlyExpense(plenty)).toBeGreaterThan(yearlyExpense(middle));
  });

  it("logs the turn once, not every season", () => {
    const world = family(700);
    settleSeason(world);
    world.money.savings = -500;
    expect(settleSeason(world)).toMatch(/節約/);
    expect(settleSeason(world)).toBeUndefined();
  });

  it("does not let savings grow without end", () => {
    const world = family(40000);
    for (let season = 0; season < 80; season++) settleSeason(world);
    expect(world.money.savings).toBeLessThan(10000);
  });
});
