import { describe, expect, it } from "vitest";
import { generateWorld, isHuman, isPet } from "./family";
import { aiGodTurn, GOD_EVENTS, obeyGod, readOrder, runDueOrders, runGodEvent } from "./god";
import { createRng } from "./random";
import type { World } from "./types";
import { tick } from "./world";

/** A family in which every human is already in bed, so a cold has nobody left to reach. */
function allSick(): World {
  const w = generateWorld(1);
  for (const m of w.members) if (isHuman(m)) m.sickDays = 2;
  return w;
}

/** A house with only a pet: no human for any event to happen to. */
function noHumans(): World {
  const w = Array.from({ length: 50 }, (_, seed) => generateWorld(seed)).find((x) => x.members.some(isPet))!;
  w.members = w.members.filter(isPet);
  return w;
}

const NO_COLD = "風邪をひく元気な人がいないので、何も起こりませんでした。";
const NO_LOTTERY = "宝くじに当たる人がいないので、何も起こりませんでした。";
const lastText = (w: World) => w.log[w.log.length - 1]?.text;

describe("god events with nobody to happen to", () => {
  it("button: one more cold than there are humans changes nobody and says so", () => {
    let w = generateWorld(1);
    const rng = createRng(1);
    const humans = w.members.filter(isHuman).length;
    for (let i = 0; i < humans; i++) w = runGodEvent(w, rng, "cold");
    expect(w.members.filter(isHuman).every((m) => m.sickDays > 0)).toBe(true);
    const after = runGodEvent(w, rng, "cold");
    expect(after.members).toEqual(w.members);
    expect(lastText(after)).toBe(NO_COLD);
  });

  it("button: a lottery without humans gives no money and says so", () => {
    const w = noHumans();
    const after = runGodEvent(w, createRng(1), "lottery");
    expect(after.money).toEqual(w.money);
    expect(after.members).toEqual(w.members);
    expect(lastText(after)).toBe(NO_LOTTERY);
  });

  it("button: no event throws, whether all humans are sick or there are none", () => {
    for (const world of [allSick(), noHumans()]) {
      for (const e of GOD_EVENTS) expect(() => runGodEvent(world, createRng(1), e.id), e.id).not.toThrow();
    }
  });

  it("order: a cold asked for in the chat is carried out without an error", () => {
    const w = allSick();
    const next = obeyGod(w, "風邪をはやらせて", readOrder(w, "風邪をはやらせて"), "承知した。");
    runDueOrders(next, createRng(1));
    expect(next.godOrders).toEqual([]);
    expect(next.members).toEqual(w.members);
    expect(lastText(next)).toBe(NO_COLD);
  });

  it("AI god: its daily turn reaches the cold and does not throw", () => {
    for (const policy of ["normal", "harsh"] as const) {
      let colds = 0;
      for (let seed = 0; seed < 100; seed++) {
        const w = allSick();
        w.godPolicy = policy;
        aiGodTurn(w, createRng(seed));
        if (lastText(w) === NO_COLD) colds++;
      }
      expect(colds, policy).toBeGreaterThan(0);
    }
  });

  it("AI god: the world keeps ticking past 13:00 while everyone is sick", () => {
    let colds = 0;
    for (let seed = 0; seed < 100; seed++) {
      let w = allSick();
      w.godPolicy = "harsh";
      w.minutes = 12 * 60 + 50;
      const rng = createRng(seed);
      while (w.minutes < 13 * 60 + 10) w = tick(w, rng).world;
      if (w.log.some((l) => l.text === NO_COLD)) colds++;
    }
    expect(colds).toBeGreaterThan(0);
  });
});
