import { describe, expect, it } from "vitest";
import { generateWorld, isHuman } from "./family";
import { runGodEvent } from "./god";
import { createRng } from "./random";
import { spectacleOf } from "./spectacle";
import { fallbackLine } from "./voice";

describe("定型のセリフ", () => {
  const world = generateWorld(1);
  const [speaker, listener] = world.members.filter(isHuman);
  const said = (change: () => void) => {
    change();
    const rng = createRng(1);
    return new Set(Array.from({ length: 400 }, () => fallbackLine(rng, speaker, listener, world).replace(/^[^、]*、/, "")));
  };

  it.each([
    ["ポチとの別れ", "ポチとの別れのこと、覚えてる？"],
    ["佐藤家は都会に引っ越しました", "佐藤家は都会に引っ越したこと、覚えてる？"],
    ["大きな地震があった", "大きな地震があったこと、覚えてる？"],
  ])("思い出「%s」", (text, line) => {
    expect(said(() => (speaker.persona.memories = [{ at: 0, text }]))).toContain(line);
  });

  it("学校で習ったことは、そのまま引いて話す", () => {
    const lines = said(() => (speaker.knowledge = [{ text: "日本でいちばん高い山は富士山", source: "学校", at: 0 }]));
    expect(lines).toContain("知ってる？「日本でいちばん高い山は富士山」だって。");
  });

  it("子どもの夢は、自分の一人称で話す", () => {
    const lines = said(() => {
      speaker.age = 10;
      speaker.persona = { ...speaker.persona, firstPerson: "わたし", dream: "歌手" };
    });
    expect(lines).toContain("わたし、大きくなったら歌手になりたいんだ。");
  });
});

it("聞いた話の中の言葉では、大きなできごとの場面を出さない", () => {
  const kindOf = (text: string) => spectacleOf({ at: 0, text, kind: "event" })?.kind;
  expect(kindOf("凛は陸から「港町で100歳の誕生日を祝う会」と教わりました。")).toBeUndefined();
  expect(kindOf("今日は凛の誕生日。みんなでお祝いしました。")).toBe("birthday");
});

it("ボタンで起こしたできごとにも、神さまが返事をする", () => {
  const next = runGodEvent(generateWorld(1), createRng(1), "typhoon");
  expect(next.godChat?.at(-1)).toMatchObject({ from: "god", text: "「台風」を起こした。大きな台風がやってきました。" });
});
