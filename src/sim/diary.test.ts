import { expect, it } from "vitest";
import { fallbackDiary } from "./diary";
import { generateWorld } from "./family";
import { createRng } from "./random";
import { advance } from "./world";

it("留守のあいだも、日記が毎晩 1 つずつ残る", () => {
  const { world } = advance(generateWorld(1), createRng(1), 1440);
  const diary = world.log.filter((e) => e.kind === "diary");
  expect(diary).toHaveLength(1);
  const writer = world.members.find((m) => m.id === diary[0].memberId)!;
  expect(diary[0].text).toMatch(new RegExp(`^【${writer.name}の日記】今日は`));
  expect(fallbackDiary(world, writer)).toMatch(/^今日は/);

  for (let seed = 1; seed <= 6; seed++) {
    const later = advance(generateWorld(seed), createRng(seed), 6 * 1440).world;
    expect(later.log.some((e) => e.kind === "diary")).toBe(true); // not pushed out by the day's other lines
  }
});
