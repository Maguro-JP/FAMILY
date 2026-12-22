import { spectacleOf, type Spectacle } from "./spectacle";
import type { LogEntry } from "./types";

const YEAR = 4 * 1440;

export interface DigestYear {
  year: number;
  /** Moments that change the family: births, partings, weddings, moves, work... */
  big: { entry: LogEntry; kind: Spectacle["kind"] | null }[];
  small: LogEntry[];
  /** How many times someone taught something to someone else; too many to list. */
  lessons: number;
}

/** Sorts what happened while away by year, with the big moments apart from the everyday ones. */
export function digestByYear(entries: LogEntry[]): DigestYear[] {
  const years = new Map<number, DigestYear>();
  for (const entry of entries) {
    const kind = spectacleOf(entry)?.kind ?? null;
    if (kind === "newYear") continue;
    const year = Math.floor(entry.at / YEAR) + 1;
    const y = years.get(year) ?? { year, big: [], small: [], lessons: 0 };
    years.set(year, y);
    if (/と教わりました/.test(entry.text)) y.lessons++;
    else if ((kind && kind !== "birthday") || /結婚して家を出ました|家を継ぐために/.test(entry.text)) y.big.push({ entry, kind });
    else y.small.push(entry);
  }
  return [...years.values()].sort((a, b) => a.year - b.year);
}

/** How many of each big moment there were, in the order they first happened. */
export function countMoments(years: DigestYear[]): [Spectacle["kind"], number][] {
  const counts = new Map<Spectacle["kind"], number>();
  for (const { kind } of years.flatMap((y) => y.big)) if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts];
}
