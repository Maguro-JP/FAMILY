import { pick, type Rng } from "./random";
import type { ActionId, Member, Persona, Role, Sex } from "./types";

/**
 * Personas: one lasting character per member, used as that member's own
 * instructions for the shared language model. Children take one value from a
 * parent, so families keep a little of their own character over generations.
 */

const VALUES = ["家族", "自由", "努力", "好奇心", "やさしさ", "正直さ", "のんびり", "友だち", "ものづくり", "自然"];
const KID_DREAMS = ["宇宙飛行士", "パン屋さん", "サッカー選手", "お医者さん", "絵かき", "ロボット博士", "動物園の飼育員", "電車の運転士", "歌手", "探検家"];
const ADULT_DREAMS = ["家族みんなで旅行に行くこと", "自分の店を持つこと", "庭を花でいっぱいにすること", "本を1冊書くこと", "趣味の腕を極めること", "子どもたちの成長を見届けること", "古い車を直して走らせること"];
const ELDER_DREAMS = ["孫やひ孫と長く過ごすこと", "家族の歴史を語り継ぐこと", "穏やかに毎日を楽しむこと", "若いころの趣味をもう一度始めること"];

const TONES = {
  child: ["元気な子どもらしい口調", "甘えん坊な口調", "ちょっと生意気な口調", "はずかしがりな口調"],
  adult: ["ていねいな口調", "くだけた口調", "のんびりした口調", "ぶっきらぼうだが温かい口調", "明るくよくしゃべる口調"],
  elder: ["おだやかで昔ながらの口調", "ゆっくりした口調", "ちゃきちゃきした口調"],
};

function firstPersonFor(sex: Sex, age: number, rng: Rng): string {
  if (age < 6) return sex === "male" ? "ぼく" : "わたし";
  if (sex === "male") return age >= 65 ? pick(rng, ["わし", "わたし", "俺"]) : pick(rng, ["俺", "僕", "私"]);
  return age >= 65 ? pick(rng, ["わたし", "あたし"]) : pick(rng, ["私", "わたし", "あたし", "うち"]);
}

export function dreamFor(age: number, rng: Rng): string {
  if (age < 18) return pick(rng, KID_DREAMS);
  if (age < 65) return pick(rng, ADULT_DREAMS);
  return pick(rng, ELDER_DREAMS);
}

export function createPersona(rng: Rng, role: Role, sex: Sex, age: number, parents: Member[] = []): Persona {
  if (role === "ロボット") return { firstPerson: "ワタクシ", tone: "機械的だがやさしい口調", values: ["家族を守ること", "正確さ"], dream: "家族の役に立ち続けること", memories: [] };
  if (role === "犬" || role === "猫") return { firstPerson: "", tone: "鳴き声", values: ["ごはん", "家族"], dream: "", memories: [] };
  const inherited = parents.flatMap((p) => p.persona?.values ?? []).filter((v) => VALUES.includes(v));
  const values = new Set<string>();
  if (inherited.length > 0) values.add(pick(rng, inherited)); // the family's way, handed down
  while (values.size < 2) values.add(pick(rng, VALUES));
  const stage = age < 18 ? "child" : age < 65 ? "adult" : "elder";
  return {
    firstPerson: firstPersonFor(sex, age, rng),
    tone: pick(rng, TONES[stage]),
    values: [...values],
    dream: dreamFor(age, rng),
    memories: [],
  };
}

/** Grown-ups speak differently from children; refresh at 18 and 65 but keep values and memories. */
export function growUp(member: Member, rng: Rng): boolean {
  if (member.age !== 18 && member.age !== 65) return false;
  const stage = member.age === 18 ? "adult" : "elder";
  member.persona.tone = pick(rng, TONES[stage]);
  member.persona.firstPerson = firstPersonFor(member.sex, member.age, rng);
  member.persona.dream = dreamFor(member.age, rng);
  return true;
}

const MAX_MEMORIES = 12;

export function remember(member: Member, text: string, at: number): void {
  if (!member.persona || member.persona.tone === "鳴き声") return;
  member.persona.memories.push({ at, text });
  if (member.persona.memories.length > MAX_MEMORIES) member.persona.memories.shift();
}

/** The member's own instructions for the language model. */
export function personaPrompt(m: Member): string {
  const p = m.persona;
  const traits = [
    m.personality.sociable > 0.6 ? "人と話すのが好き" : m.personality.sociable < 0.3 ? "人見知り" : "",
    m.personality.tidy > 0.6 ? "几帳面" : m.personality.tidy < 0.3 ? "おおざっぱ" : "",
    m.personality.curious > 0.6 ? "好奇心旺盛" : "",
  ].filter(Boolean);
  const memories = p.memories.slice(-4).map((x) => x.text).join("、");
  return [
    `あなたは${m.name}です。${m.role}、${m.age}歳。`,
    p.firstPerson ? `一人称は「${p.firstPerson}」。${p.tone}で話します。` : "",
    traits.length ? `性格: ${traits.join("、")}。` : "",
    `大切にしていること: ${p.values.join("、")}。`,
    p.dream ? `夢: ${p.dream}。` : "",
    `趣味: ${m.hobby}。`,
    memories ? `大事な思い出: ${memories}。` : "",
    "この人物になりきって答えます。",
  ]
    .filter(Boolean)
    .join("");
}

/** Choices offered to a member each morning. */
export const INTENT_CHOICES: { label: string; action: ActionId }[] = [
  { label: "趣味", action: "hobby" },
  { label: "家族と話す", action: "talk" },
  { label: "掃除", action: "clean" },
  { label: "庭仕事", action: "garden" },
  { label: "のんびりする", action: "tv" },
];

/** Rule-based choice used without the model: follows values, then personality. */
export function defaultIntent(m: Member, rng: Rng): { label: string; action: ActionId } {
  const v = m.persona.values;
  if (v.includes("家族") || v.includes("友だち") || m.personality.sociable > 0.7) return INTENT_CHOICES[1];
  if (v.includes("ものづくり") || v.includes("好奇心") || v.includes("努力")) return INTENT_CHOICES[0];
  if (v.includes("自然")) return INTENT_CHOICES[3];
  if (m.personality.tidy > 0.7) return INTENT_CHOICES[2];
  return pick(rng, INTENT_CHOICES);
}

export function parseIntent(text: string): { label: string; action: ActionId } | undefined {
  return INTENT_CHOICES.find((c) => text.includes(c.label));
}
