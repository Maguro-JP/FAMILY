import { asksNotTo, GOD_EVENTS, godReplyFallback, readOrder, whenFrom, type GodPlan } from "./god";
import { isPet } from "./family";
import { pick, type Rng } from "./random";
import { ROOM_LABEL, type Choice, type Member, type World } from "./types";
import { innerState } from "./events";
import { INTENT_CHOICES, parseIntent, personaPrompt } from "./persona";
import { ACTIONS, formatClock } from "./world";

/**
 * Words of the family.
 * The local Qwen server (family/server.py) writes them when it is running.
 * When it is not, short template lines are used so the world never stops.
 */

export type Generate = (system: string, user: string) => Promise<string>;

/**
 * Each call uses the member's own persona as the system instructions, followed by the task.
 * This is how one shared model acts as a separate, consistent agent for every member.
 */
const TASK_LINE =
  "相手に話しかける一言を日本語で1つだけ、40文字以内で書きます。カギかっこ、名前、説明文は付けません。" +
  "相手の呼び方は続柄に合わせます。例: 「お母さん、雪がすごいね。今日は早めに帰ってきてね。」";
const TASK_PLAN = "今日いちばんやりたいことを、選択肢から1つだけ選んで、その言葉だけを答えます。";
const TASK_THOUGHT = "出来事について心の中で思ったことを、自分らしい口調で日本語1文、40文字以内で書きます。カギかっこ、名前、説明文は付けません。";
const TASK_DIARY = "今日の日記を、自分らしい口調で日本語3文以内、120文字以内で書きます。見出しや日付は付けません。";

export function systemFor(member: Member, task: string): string {
  return `${personaPrompt(member)}\n${task}`;
}

export function describeMember(m: Member): string {
  return `${m.name}（${m.role}、${m.age}歳、趣味は${m.hobby}）`;
}

/** How the speaker sees the listener, so the model calls people correctly. */
export function relationTo(speaker: Member, listener: Member): string {
  const fem = listener.sex === "female";
  if (listener.role === "犬" || listener.role === "猫") return `家で飼っている${listener.role}`;
  if (listener.role === "ロボット") return "家のロボット";
  if (speaker.role === "ロボット") return `お世話をしている家族（${listener.role}）`;
  if (speaker.spouseId === listener.id) return fem ? "妻" : "夫";
  if (listener.parentIds.includes(speaker.id)) return fem ? "娘" : "息子";
  if (speaker.parentIds.includes(listener.id)) return fem ? "母親" : "父親";
  const siblings = speaker.parentIds.length > 0 && speaker.parentIds.some((id) => listener.parentIds.includes(id));
  if (siblings) return listener.age > speaker.age ? (fem ? "姉" : "兄") : fem ? "妹" : "弟";
  if (listener.age - speaker.age >= 40) return fem ? "祖母" : "祖父";
  if (speaker.age - listener.age >= 40) return fem ? "孫娘" : "孫";
  return `家族（${listener.role}）`;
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
    `天気: ${world.weather}`,
    `話し手: ${describeMember(speaker)}。いま${ACTIONS[speaker.action].label}。場所は${ROOM_LABEL[speaker.room]}。${innerState(speaker)}`,
    `相手: ${describeMember(listener)}。あなたから見て${relationTo(speaker, listener)}で、「${addressName(speaker, listener)}」と呼びます。${innerState(listener)}`,
    recent ? `最近の会話:\n${recent}` : "",
    `${speaker.name}が${listener.name}に話しかける一言を書いてください。最近知ったことや気持ちを話題にしてもかまいません。`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function diaryPrompt(world: World, writer: Member): string {
  const dayStart = Math.floor(world.minutes / 1440) * 1440;
  // Only what matters to a diary: happenings, the news, and the writer's own words and thoughts.
  const today = world.log
    .filter((e) => e.at >= dayStart && (e.kind === "event" || e.kind === "news" || ((e.kind === "talk" || e.kind === "thought") && e.memberId === writer.id)))
    .filter((e) => !e.text.startsWith("今日の天気"))
    .slice(-8)
    .map((e) => `・${e.text}`)
    .join("\n");
  return [`書き手: ${describeMember(writer)}。${innerState(writer)}`, `今日の天気: ${world.weather}`, `今日の出来事:\n${today || "特になし"}`, "今日の日記を書いてください。"].join("\n");
}

export function thoughtPrompt(world: World, member: Member, about: string): string {
  return [`人物: ${describeMember(member)}。${innerState(member)}`, `時刻: ${formatClock(world.minutes)}`, `出来事: ${about}`, "このとき心の中で思ったことを書いてください。"].join("\n");
}

export async function thinkAbout(generate: Generate | undefined, world: World, member: Member, about: string, fallback: string): Promise<string> {
  if (generate) {
    try {
      const text = cleanLine(await generate(systemFor(member, TASK_THOUGHT), thoughtPrompt(world, member, about)), 40);
      if (text && !looksBroken(text)) return text;
    } catch {
      // Use the ready-made words.
    }
  }
  return fallback;
}

const PET_LINES: Record<string, string[]> = {
  犬: ["ワン！", "ワンワン！", "クゥーン…", "（しっぽをぶんぶん振っている）", "（おなかを見せて転がった）"],
  猫: ["ニャー", "ゴロゴロ…", "（じっと見つめている）", "ニャッ", "（足にすり寄ってきた）"],
};
const TO_PET = ["よしよし、{to}。", "{to}、おいで。", "{to}はかわいいなあ。", "{to}、散歩に行こうか。", "{to}、ごはんはさっき食べたでしょ。"];
const TO_BABY = ["{to}、いないいないばあ！", "{to}、よく眠れたかな。", "{to}、大きくなったね。", "よしよし、{to}。"];
const ROBOT_LINES = ["{to}、本日ノ予定ヲ確認シマス。", "{to}、オ手伝イスルコトハアリマスカ。", "{to}、室温ハ快適デス。", "{to}、水分補給ヲオ忘レナク。"];

/** How one family member calls another. */
export function addressName(speaker: Member, listener: Member): string {
  const rel = relationTo(speaker, listener);
  const map: Record<string, string> = { 父親: "お父さん", 母親: "お母さん", 祖父: "おじいちゃん", 祖母: "おばあちゃん", 兄: "お兄ちゃん", 姉: "お姉ちゃん" };
  return map[rel] ?? listener.name;
}

function byTime(hour: number): string[] {
  if (hour >= 5 && hour < 10) return ["おはよう、{to}。よく眠れた？", "{to}、朝ごはん何にする？", "{to}、今日はなにするの？"];
  if (hour >= 17 && hour < 21) return ["{to}、おかえり。", "{to}、今日はどうだった？", "{to}、晩ごはんの時間だよ。"];
  if (hour >= 21 || hour < 5) return ["{to}、そろそろ寝ようか。", "{to}、今日もお疲れさま。"];
  return ["{to}、お昼なに食べた？", "ねえ{to}、ちょっと聞いてよ。", "{to}、ひと休みしない？"];
}

const BY_WEATHER: Record<string, string[]> = {
  晴れ: ["{to}、いい天気だね。散歩日和だよ。", "{to}、洗濯物がよく乾きそう。"],
  くもり: ["{to}、なんだか空が重たいね。"],
  雨: ["{to}、雨の音が落ち着くね。", "{to}、傘持っていきなよ。"],
  雪: ["{to}、雪だよ！外が真っ白。", "{to}、雪かきしなきゃね。"],
  台風: ["{to}、風がすごいね。外に出ないでね。", "{to}、窓、ちゃんと閉めた？"],
  猛暑: ["{to}、暑すぎるね…。水、飲んでる？", "{to}、アイス食べたくない？"],
};

function lineCandidates(rng: Rng, world: World, speaker: Member, listener: Member): string[] {
  const hour = Math.floor((world.minutes % 1440) / 60);
  const lines = [...byTime(hour), ...(BY_WEATHER[world.weather] ?? [])];
  lines.push(`最近${speaker.hobby}にはまってるんだ。`, "{to}、ありがとう。いつも助かってる。");
  if (listener.action !== "talk" && listener.action !== "idle") lines.push(`{to}、${ACTIONS[listener.action].label.replace(/(ている|中)$/, "")}の？`);
  if (listener.sickDays > 0) lines.push("{to}、具合はどう？無理しないでね。");
  if (speaker.feelings.sorrow >= 50) lines.push("{to}…ちょっと元気が出なくて。", "{to}、そばにいてくれる？");
  if (speaker.feelings.worry >= 50) lines.push("{to}、なんだか心配で。", "{to}、大丈夫かな…。");
  if (speaker.feelings.joy >= 70) lines.push("{to}、今日はなんだかいい気分！", "{to}、聞いて聞いて、いいことあったんだ。");
  const memory = speaker.persona.memories.length ? pick(rng, speaker.persona.memories).text : undefined;
  if (memory) lines.push(`{to}、${memory}こと、覚えてる？`);
  if (speaker.persona.dream && rng() < 0.3) lines.push(speaker.age < 18 ? `{to}、ぼく大きくなったら${speaker.persona.dream}になりたいんだ。` : `{to}、いつか${speaker.persona.dream.replace(/こと$/, "")}のが夢なんだ。`);
  const known = speaker.knowledge.length ? pick(rng, speaker.knowledge) : undefined;
  if (known) {
    const origin = known.origin ?? known.source;
    if (origin === "ニュース") lines.push(known.from ? `{to}、${known.from}から聞いたんだけど「${known.text}」だって。` : `{to}、ニュース見た？「${known.text}」だって。`);
    else if (origin === "学校") lines.push(`{to}、知ってる？${known.text}んだって。`);
    else if (known.source === "趣味") lines.push(`{to}、${known.text}んだ！`);
  }
  return lines;
}

export function fallbackLine(rng: Rng, speaker: Member, listener: Member, world?: World): string {
  if (isPet(speaker)) return pick(rng, PET_LINES[speaker.role] ?? ["……"]);
  const to = addressName(speaker, listener);
  let pool: string[];
  if (speaker.role === "ロボット") pool = ROBOT_LINES;
  else if (isPet(listener)) pool = TO_PET;
  else if (listener.age < 3 && listener.role !== "ロボット") pool = TO_BABY;
  else pool = world ? lineCandidates(rng, world, speaker, listener) : byTime(12);
  return pick(rng, pool).replaceAll("{to}", to);
}

export function fallbackDiary(world: World, writer: Member): string {
  const dayStart = Math.floor(world.minutes / 1440) * 1440;
  const event = world.log.filter((e) => e.at >= dayStart && e.kind === "event" && !e.text.startsWith("今日の天気")).pop();
  const feeling = writer.feelings.sorrow >= 50 ? "少し寂しい一日だった。" : writer.feelings.joy >= 60 ? "いい一日だった。" : "おだやかな一日だった。";
  return `今日は${world.weather}。${event ? event.text : `${world.familyName}家はいつもどおりだった。`}${feeling}`;
}

/** Small models sometimes loop ("お母さん、お母さん。") or answer almost nothing. */
export function looksBroken(text: string): boolean {
  if (text.length < 4) return true;
  const parts = text.split(/[、。！？!?\s]+/).filter(Boolean);
  return parts.length >= 2 && new Set(parts).size <= parts.length / 2;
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
      const text = cleanLine(await generate(systemFor(speaker, TASK_LINE), talkPrompt(world, speaker, listener)), 40);
      if (text && !looksBroken(text)) return text;
    } catch {
      // The model is optional. Fall through to the template line.
    }
  }
  return fallbackLine(rng, speaker, listener, world);
}

export async function writeDiary(generate: Generate | undefined, world: World, writer: Member): Promise<string> {
  if (generate) {
    try {
      const text = cleanLine(await generate(systemFor(writer, TASK_DIARY), diaryPrompt(world, writer)), 120);
      if (text && !looksBroken(text)) return text;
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

export function planPrompt(world: World, member: Member): string {
  return [`時刻: ${formatClock(world.minutes)}`, `天気: ${world.weather}`, innerState(member), `選択肢: ${INTENT_CHOICES.map((c) => c.label).join("、")}`].join("\n");
}

/** Lets the member choose today's wish as their own agent. Undefined keeps the rule-based wish. */
export async function choosePlan(generate: Generate | undefined, world: World, member: Member): Promise<{ label: string; action: Member["action"] } | undefined> {
  if (!generate) return undefined;
  try {
    return parseIntent(await generate(systemFor(member, TASK_PLAN), planPrompt(world, member)));
  } catch {
    return undefined;
  }
}

const TASK_CHOICE = "人生の大きな選択です。自分の人柄と家族の暮らしを考えて、選択肢から1つだけ選び、その言葉だけを答えます。";

/** The member answers a big choice in character. Returns an option id, or undefined to use the default. */
export async function chooseOption(generate: Generate | undefined, world: World, member: Member, choice: Choice): Promise<string | undefined> {
  if (!generate) return undefined;
  const prompt = [
    `悩みごと: ${choice.topic}`,
    `家計: 貯金${world.money.savings}万円。住まいは${world.home.area}の${world.home.kind}。家族は${world.members.length}人。`,
    `選択肢: ${choice.options.map((o) => o.label).join(" / ")}`,
  ].join("\n");
  try {
    const answer = await generate(systemFor(member, TASK_CHOICE), prompt);
    return choice.options.find((o) => answer.includes(o.label))?.id;
  } catch {
    return undefined;
  }
}

const GOD_SYSTEM =
  "あなたはこの小さな世界の神さまです。家族を見守る、おおらかで少し古風な口調で話します。" +
  "見ている人（もう一柱の神）から願いを受け、日本語1〜2文、60文字以内で返事をします。カギかっこや説明文は付けません。";

/**
 * The god chat. The rules read the message first; if they cannot, the model may pick one event
 * from the fixed list. The god then answers in its own voice. Without the model, a set reply is used.
 */
export async function talkToGod(generate: Generate | undefined, world: World, text: string): Promise<{ plan: GodPlan; reply: string }> {
  let plan = readOrder(world, text);
  if (plan.kind === "unknown" && generate && !asksNotTo(text)) {
    try {
      const labels = GOD_EVENTS.map((e) => e.label).join(" / ");
      const answer = await generate("願いに合うできごとを、選択肢から1つだけ選び、その言葉だけを答えます。合うものが無ければ「なし」と答えます。", `願い: ${text}\n選択肢: ${labels}`);
      const event = GOD_EVENTS.find((e) => answer.includes(e.label));
      const member = world.members.find((m) => text.includes(m.name));
      if (event) plan = { kind: "event", eventId: event.id, memberId: member?.id, dueAt: whenFrom(text, world.minutes) };
    } catch {
      // keep the rule reading
    }
  }
  const fallback = godReplyFallback(world, plan);
  // A refusal gets the set reply: the model might answer as if it granted the event.
  if (!generate || plan.kind === "refrain") return { plan, reply: fallback };
  try {
    const intent = plan.kind === "unknown" ? "願いの意味が分からなかったので、例を挙げて聞き返す" : `願いを聞き入れた（${fallback}）`;
    const line = cleanLine(await generate(GOD_SYSTEM, `願い: ${text}\n${world.familyName}家の様子: 家族${world.members.length}人、貯金${world.money.savings}万円。\nあなたの答え: ${intent}`), 60);
    return { plan, reply: line && !looksBroken(line) ? line : fallback };
  } catch {
    return { plan, reply: fallback };
  }
}
