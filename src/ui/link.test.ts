import { describe, expect, it } from "vitest";
import { LINKED, linkWarning, nextLink } from "./link";

const after = (...answers: Parameters<typeof nextLink>[1][]) => linkWarning(answers.reduce(nextLink, LINKED));

describe("保存先とのつながり", () => {
  it("3 回続けて送れなかったら知らせ、また送れたら消す", () => {
    expect(after(null, null)).toBeNull();
    expect(after(null, null, null)).toContain("つながっていません");
    expect(after(null, null, null, {})).toBeNull();
  });

  it("ファイルに書けない間は理由を出し、書けたら消す", () => {
    const full = { saveError: "ディスクの空きがありません" };
    expect(after(full)).toContain("ディスクの空きがありません");
    expect(after(full, null, { saveError: null })).toBeNull();
  });
});
