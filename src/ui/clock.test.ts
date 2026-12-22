import { describe, expect, it } from "vitest";
import { clockStep } from "./clock";

/** Minutes lived in each update when the updates come after these gaps. */
function lived(gaps: number[], msPerMinute: number): number[] {
  let rest = 0;
  return gaps.map((gap) => {
    const step = clockStep(gap, msPerMinute, rest);
    rest = step.rest;
    return step.minutes;
  });
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

describe("時計の進み", () => {
  it("更新の間が少しゆれても、毎回 1 分ずつ進む", () => {
    expect(lived([996, 1004, 1030, 970, 990, 1010], 1000)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("更新がいつも少し遅くても、1秒＝1分のまま進む", () => {
    expect(sum(lived(Array(1000).fill(1004), 1000))).toBe(1004);
  });

  it("裏に回って更新が 1 分に 1 回になっても、遅れない", () => {
    expect(sum(lived(Array(5).fill(60_000), 1000))).toBe(300);
  });

  it("だれも見ていなかった長い間は、早回しに回す（早送り中でも 1秒＝1分）", () => {
    for (const speed of [1000, 100]) expect(clockStep(600_000, speed, 500)).toEqual({ minutes: 0, rest: 0, away: 600 });
  });

  it("早送りの遅れは、画面が固まらない所までにする", () => {
    expect(clockStep(60_000, 100)).toEqual({ minutes: 120, rest: 0, away: 0 });
  });

  it("PC の時計が戻っても、世界は戻らない", () => {
    expect(clockStep(-3_600_000, 1000)).toEqual({ minutes: 0, rest: 0, away: 0 });
  });
});
