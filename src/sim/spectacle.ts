import type { LogEntry } from "./types";

/** A big moment that deserves a full-screen scene, not just a log line. */
export interface Spectacle {
  kind: "birth" | "death" | "wedding" | "newYear" | "quake" | "birthday";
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
];

/** Picks the scene for a log entry, or undefined for everyday entries. */
export function spectacleOf(entry: LogEntry): Spectacle | undefined {
  if (entry.kind !== "system" && entry.kind !== "event") return undefined;
  const rule = RULES.find((r) => r.test.test(entry.text));
  return rule ? { kind: rule.kind, title: rule.title, text: entry.text, at: entry.at } : undefined;
}
