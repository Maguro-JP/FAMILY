import type { LogEntry } from "./types";

/** A big moment that deserves a full-screen scene, not just a log line. */
export interface Spectacle {
  kind: "birth" | "death" | "wedding" | "newYear" | "quake" | "birthday" | "move" | "career" | "fortune";
  title: string;
  text: string;
  at: number;
}

const RULES: { kind: Spectacle["kind"]; test: RegExp; title: string }[] = [
  { kind: "birth", test: /が生まれました/, title: "誕生" },
  { kind: "death", test: /亡くなりました|天国へ旅立ちました/, title: "お別れ" },
  { kind: "wedding", test: /が結婚しました/, title: "結婚" },
  { kind: "newYear", test: /年目の春が来ました/, title: "新しい年" },
  { kind: "quake", test: /大きな地震/, title: "地震" },
  { kind: "birthday", test: /誕生日/, title: "お誕生日" },
  { kind: "move", test: /に引っ越しました|リフォームして/, title: "新しい住まい" },
  { kind: "career", test: /昇進しました|に転職しました|新しい仕事.*決まりました/, title: "仕事の転機" },
  { kind: "fortune", test: /宝くじが当たりました/, title: "大当たり" },
];

/** Picks the scene for a log entry, or undefined for everyday entries. */
export function spectacleOf(entry: LogEntry): Spectacle | undefined {
  if (entry.kind !== "system" && entry.kind !== "event") return undefined;
  const told = entry.text.replace(/「[^」]*」/g, ""); // quoted news is not what happened here
  const rule = RULES.find((r) => r.test.test(told));
  return rule ? { kind: rule.kind, title: rule.title, text: entry.text, at: entry.at } : undefined;
}
