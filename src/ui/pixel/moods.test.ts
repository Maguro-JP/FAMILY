import { describe, expect, it } from "vitest";
import { moodMark, moodSize, MOOD_EVERY } from "./moods";

const calm = { feelings: { joy: 30, sorrow: 0, worry: 0 }, needs: { hunger: 80, energy: 80, fun: 80, social: 80 }, sickDays: 0, action: "idle" as const };

describe("気持ちの雲", () => {
  it("おだやかな人には出ない", () => expect(moodMark(calm)).toBeUndefined());

  it("いちばん差し迫ったものを出す", () => {
    const hungry = { ...calm, needs: { ...calm.needs, hunger: 10 } };
    expect(moodMark(hungry)).toBe("hungry");
    expect(moodMark({ ...hungry, feelings: { joy: 0, sorrow: 80, worry: 10 } })).toBe("sad");
    expect(moodMark({ ...hungry, sickDays: 2 })).toBe("sick");
  });

  it("食べている間は、おなかがすいた印を出さない", () => {
    expect(moodMark({ ...calm, action: "eat", needs: { ...calm.needs, hunger: 10 } })).toBeUndefined();
  });

  it("出たあとは消え、しばらくしてまた出る", () => {
    expect(moodSize(1)).toBe(1);
    expect(moodSize(MOOD_EVERY - 1)).toBe(0);
    expect(moodSize(MOOD_EVERY + 1)).toBe(1);
  });
});
