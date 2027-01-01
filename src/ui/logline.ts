import type { LogEntry } from "../sim/types";

/** A log entry split for display: who speaks, to whom, and the words. Entries in another form keep their whole text. */
export interface LogLine {
  who?: string;
  to?: string;
  words: string;
}

export function readLine({ kind, text }: LogEntry): LogLine {
  const talk = kind === "talk" && /^(.+?)→(.+?)「(.*)」$/s.exec(text);
  if (talk) return { who: talk[1], to: talk[2], words: talk[3] };
  const thought = kind === "thought" && /^(.+?)（心の声）(.*)$/s.exec(text);
  if (thought) return { who: thought[1], words: thought[2] };
  const diary = kind === "diary" && /^【(.+?)の日記】(.*)$/s.exec(text);
  if (diary) return { who: diary[1], words: diary[2] };
  return { words: text };
}
