import { isPet } from "./family";
import { pick, type Rng } from "./random";
import { ROOM_LABEL, type Member, type World } from "./types";
import { ACTIONS, formatClock } from "./world";

/**
 * Words of the family.
 * The local Qwen server (family/server.py) writes them when it is running.
 * When it is not, short template lines are used so the world never stops.
 */

export type Generate = (system: string, user: string) => Promise<string>;

const SYSTEM_LINE =
  "あなたは家族の暮らしを描く脚本家です。指定された人物のセリフを日本語で1つだけ、40文字以内で書きます。" +
  "カギかっこ、名前、説明文は付けません。";
const SYSTEM_DIARY =
  "あなたは家族の一員として日記を書きます。日本語で、その人物らしい口調で、3文以内、120文字以内で書きます。" +
  "見出しや日付は付けません。";

export function describeMember(m: Member): string {
  return `${m.name}（${m.role}、${m.age}歳、趣味は${m.hobby}）`;
}

export function talkPrompt(world: World, speaker: Member, listener: Member): string {
  const recent = world.log
    .filter((e) => e.kind === "talk")
    .slice(-3)
    .map((e) => e.text)
    .join("\n");
  return [
    `家族: ${world.familyName}家`,
    `時刻: ${formatClock(world.minutes)}`,
    `話し手: ${describeMember(speaker)}。いま${ACTIONS[speaker.action].label}。場所は${ROOM_LABEL[speaker.room]}。`,
    `相手: ${describeMember(listener)}`,
    recent ? `最近の会話:\n${recent}` : "",
    `${speaker.name}が${listener.name}に話しかける一言を書いてください。`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function diaryPrompt(world: World, writer: Member): string {
  const dayStart = Math.floor(world.minutes / 1440) * 1440;
  const today = world.log
    .filter((e) => e.at >= dayStart && e.kind !== "system")
    .slice(-12)
    .map((e) => e.text)
    .join("\n");
  return [`書き手: ${describeMember(writer)}`, `今日の出来事:\n${today || "特になし"}`, "今日の日記を書いてください。"].join("\n");
}

const PET_LINES: Record<string, string[]> = {
  犬: ["ワン！", "ワンワン！", "クゥーン…", "（しっぽをぶんぶん振っている）"],
  猫: ["ニャー", "ゴロゴロ…", "（じっと見つめている）", "ニャッ"],
};

const TEMPLATE_LINES = [
  "{to}、今日はどうだった？",
  "ねえ{to}、ちょっと聞いてよ。",
  "{to}、おなか空いてない？",
  "最近{hobby}にはまってるんだ。",
  "{to}、いい天気だね。",
  "今日もがんばろうね、{to}。",
  "{to}、ありがとう。",
];

export function fallbackLine(rng: Rng, speaker: Member, listener: Member): string {
  if (isPet(speaker)) return pick(rng, PET_LINES[speaker.role] ?? ["……"]);
  return pick(rng, TEMPLATE_LINES).replace("{to}", listener.name).replace("{hobby}", speaker.hobby);
}

export function fallbackDiary(world: World, writer: Member): string {
  const talks = world.log.filter((e) => e.kind === "talk").length;
  return `今日も${world.familyName}家はいつもどおりだった。${writer.hobby}を少しできてよかった。${talks > 0 ? "みんなとたくさん話した。" : ""}`;
}

/** Removes quotes, names and extra lines that small models tend to add. */
export function cleanLine(text: string, maxLength: number): string {
  const firstBlock = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  const line = firstBlock
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .join(maxLength > 60 ? "" : " ")
    .replace(/^[^「]*「/, "")
    .replace(/」.*$/, "")
    .replace(/^[^：:]{1,8}[：:]/, "")
    .trim();
  return line.length > maxLength ? `${line.slice(0, maxLength)}…` : line;
}

export async function speak(generate: Generate | undefined, world: World, speaker: Member, listener: Member, rng: Rng): Promise<string> {
  if (generate && !isPet(speaker)) {
    try {
      const text = cleanLine(await generate(SYSTEM_LINE, talkPrompt(world, speaker, listener)), 40);
      if (text) return text;
    } catch {
      // The model is optional. Fall through to the template line.
    }
  }
  return fallbackLine(rng, speaker, listener);
}

export async function writeDiary(generate: Generate | undefined, world: World, writer: Member): Promise<string> {
  if (generate) {
    try {
      const text = cleanLine(await generate(SYSTEM_DIARY, diaryPrompt(world, writer)), 120);
      if (text) return text;
    } catch {
      // Same as above: keep living without the model.
    }
  }
  return fallbackDiary(world, writer);
}

/** Client for family/server.py. Same origin in the window; Vite proxy in dev. */
export function createLocalGenerate(baseUrl = "/llm", timeoutMs = 60_000): Generate {
  return async (system, user) => {
    const response = await fetch(`${baseUrl}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system, user }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`LLM server returned ${response.status}`);
    const body = (await response.json()) as { text?: string };
    return body.text ?? "";
  };
}

export async function checkLocalModel(baseUrl = "/llm"): Promise<string | null> {
  try {
    const response = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { status?: string; model?: string | null };
    return body.status === "ready" && body.model ? body.model : null;
  } catch {
    return null;
  }
}
