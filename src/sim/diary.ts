import type { LogEntry, Member, World } from "./types";

/** The day in ready-made words, for when the model does not write the diary. */
export function fallbackDiary(world: World, writer: Member): string {
  const dayStart = Math.floor(world.minutes / 1440) * 1440;
  const event = world.log.filter((e) => e.at >= dayStart && e.kind === "event" && !e.text.startsWith("今日の天気")).pop();
  const feeling = writer.feelings.sorrow >= 50 ? "少し寂しい一日だった。" : writer.feelings.joy >= 60 ? "いい一日だった。" : "おだやかな一日だった。";
  return `今日は${world.weather}。${event ? event.text : `${world.familyName}家はいつもどおりだった。`}${feeling}`;
}

export function diaryEntry(world: World, writer: Member, text: string): LogEntry {
  return { at: world.minutes, memberId: writer.id, text: `【${writer.name}の日記】${text}`, kind: "diary" };
}
