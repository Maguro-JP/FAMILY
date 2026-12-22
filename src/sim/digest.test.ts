import { describe, expect, it } from "vitest";
import { countMoments, digestByYear } from "./digest";
import { generateWorld } from "./family";
import { createRng } from "./random";
import type { LogEntry } from "./types";
import { advance } from "./world";

const at = (minutes: number, text: string, kind: LogEntry["kind"] = "system"): LogEntry => ({ at: minutes, text, kind });

describe("留守のまとめ", () => {
  it("大きな出来事と日常を分け、教え合いは回数にする", () => {
    const years = digestByYear([
      at(100, "陸と裕子が結婚しました。裕子が家族に加わりました。"),
      at(200, "凛は陸から「虹は7色に見える」と教わりました。", "event"),
      at(300, "屋根の修理が必要になり、150万円かかりました。", "event"),
      at(5760, "2年目の春が来ました。"),
      at(5800, "陸が80歳で亡くなりました。"),
    ]);
    expect(years.map((y) => y.year)).toEqual([1, 2]);
    expect(years[0]).toMatchObject({ lessons: 1, big: [{ kind: "wedding" }] });
    expect(years[0].small).toHaveLength(1);
    expect(countMoments(years)).toEqual([["wedding", 1], ["death", 1]]);
  });

  it("実際に進めた世界の出来事を取りこぼさない", () => {
    const { digest } = advance(generateWorld(77), createRng(8), 5 * 4 * 1440);
    const years = digestByYear(digest);
    const kept = years.reduce((n, y) => n + y.big.length + y.small.length + y.lessons, 0);
    expect(kept).toBe(digest.filter((e) => !/年目の春が来ました/.test(e.text)).length);
  });
});
