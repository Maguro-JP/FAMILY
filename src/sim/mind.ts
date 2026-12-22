import type { Feelings, Knowledge, KnowledgeSource, Member, Thought } from "./types";

/**
 * Inner life of a member: feelings, thoughts and knowledge.
 * Feelings move with events and slowly return to calm.
 * Knowledge is limited, so old and less important things are forgotten,
 * and it can be passed on by talking, so it travels across generations.
 */

const CALM: Feelings = { joy: 30, sorrow: 5, worry: 10 };
const MAX_THOUGHTS = 8;
const MAX_KNOWLEDGE = 24;

export function feel(member: Member, change: Partial<Feelings>): void {
  for (const key of Object.keys(change) as (keyof Feelings)[]) {
    member.feelings[key] = Math.max(0, Math.min(100, member.feelings[key] + (change[key] ?? 0)));
  }
}

/** Drift toward calm by a small amount per simulated minute. */
export function settle(member: Member, minutes: number): void {
  for (const key of Object.keys(CALM) as (keyof Feelings)[]) {
    const diff = CALM[key] - member.feelings[key];
    member.feelings[key] += diff * Math.min(1, 0.0015 * minutes);
  }
}

/** One word for how someone feels now. */
export function moodLabel(feelings: Feelings): string {
  const { joy, sorrow, worry } = feelings;
  if (sorrow >= 50 && sorrow >= worry) return "悲しい";
  if (worry >= 50) return "不安";
  if (joy >= 70) return "とても嬉しい";
  if (joy >= 45) return "ごきげん";
  if (sorrow >= 30) return "しんみり";
  if (worry >= 30) return "そわそわ";
  return "おだやか";
}

/** -1 sad .. 1 happy, used for the face. */
export function moodValue(feelings: Feelings): number {
  return Math.max(-1, Math.min(1, (feelings.joy - Math.max(feelings.sorrow, feelings.worry)) / 60));
}

export function learn(member: Member, text: string, source: KnowledgeSource, at: number, from?: string, origin?: KnowledgeSource): boolean {
  if (member.knowledge.some((k) => k.text === text)) return false;
  const item: Knowledge = { text, source, at, ...(from ? { from } : {}), ...(origin ? { origin } : {}) };
  member.knowledge.push(item);
  if (member.knowledge.length > MAX_KNOWLEDGE) {
    // Forget the oldest news first; what family taught is kept longest.
    const order: KnowledgeSource[] = ["ニュース", "経験", "趣味", "学校", "家族"];
    for (const source of order) {
      const index = member.knowledge.findIndex((k) => k.source === source);
      if (index >= 0) {
        member.knowledge.splice(index, 1);
        break;
      }
    }
  }
  return true;
}

export function think(member: Member, text: string, at: number): Thought {
  const thought = { at, text };
  member.thoughts.push(thought);
  if (member.thoughts.length > MAX_THOUGHTS) member.thoughts.shift();
  return thought;
}

/**
 * Passes one thing the speaker knows and the listener does not. Returns it, if any.
 * `pick` is a random number in [0, 1) that chooses which thing.
 */
export function share(speaker: Member, listener: Member, at: number, pick: number): Knowledge | undefined {
  // Personal achievements and memories are not "taught"; facts and stories are.
  const teachable: KnowledgeSource[] = ["ニュース", "学校", "家族"];
  const candidates = speaker.knowledge.filter((k) => teachable.includes(k.source) && !listener.knowledge.some((l) => l.text === k.text));
  if (candidates.length === 0) return undefined;
  const item = candidates[Math.floor(pick * candidates.length)];
  return learn(listener, item.text, "家族", at, speaker.name, item.origin ?? item.source) ? item : undefined;
}
