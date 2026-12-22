import { describe, expect, it } from "vitest";
import { countMoments, digestByYear, digestStory } from "./digest";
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

  it("家族に起きたことを、記録にある名前だけで文にする", () => {
    const years = digestByYear([
      at(100, "陸と裕子が結婚しました。裕子が家族に加わりました。"),
      at(200, "裕子と陸に女の子が生まれました。名前は凛です。"),
      at(300, "中村家は下町のアパートに引っ越しました。"),
      at(400, "陸が昇進しました。年収は620万円に。"),
      at(5800, "ポチ（犬）が14歳で天国へ旅立ちました。"),
      at(5900, "清が80歳で亡くなりました。"),
      at(6000, "中村家は海辺の町の一戸建てに引っ越しました。"),
    ]);
    expect(digestStory(years)).toEqual([
      "裕子が家族に加わり、凛が生まれました。",
      "ポチと清とは、お別れをしました。",
      "陸には、仕事の転機がありました。",
      "いまは海辺の町の一戸建てで暮らしています。",
    ]);
    expect(digestStory([])).toEqual([]);
  });

  it("実際に進めた世界の出来事を取りこぼさない", () => {
    const { digest } = advance(generateWorld(77), createRng(8), 5 * 4 * 1440);
    const years = digestByYear(digest);
    const kept = years.reduce((n, y) => n + y.big.length + y.small.length + y.lessons, 0);
    expect(kept).toBe(digest.filter((e) => !/年目の春が来ました/.test(e.text)).length);
  });
});
