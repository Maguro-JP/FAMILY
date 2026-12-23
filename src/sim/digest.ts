import { spectacleOf, type Spectacle } from "./spectacle";
import type { LogEntry, Member } from "./types";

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

/** Quiet years in a row become one, so a long time away is not a long list of nothing. `until` is the last of them. */
export function joinQuiet(years: DigestYear[]): (DigestYear & { until: number })[] {
  const joined: (DigestYear & { until: number })[] = [];
  for (const y of years) {
    const last = joined.at(-1);
    if (last && !last.big.length && !y.big.length) {
      last.until = y.year;
      last.small = [...last.small, ...y.small];
      last.lessons += y.lessons;
    } else joined.push({ ...y, until: y.year });
  }
  return joined;
}

/** How many of each big moment there were, in the order they first happened. */
export function countMoments(years: DigestYear[]): [Spectacle["kind"], number][] {
  const counts = new Map<Spectacle["kind"], number>();
  for (const { kind } of years.flatMap((y) => y.big)) if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts];
}

/** "蓮と葵", or "蓮、葵、凛ほか2人" when there are many. */
function names(list: string[]): string {
  const unique = [...new Set(list)];
  if (unique.length > 3) return `${unique.slice(0, 3).join("、")}ほか${unique.length - 3}人`;
  return unique.join("と");
}

/** The time away told in a few sentences, taken only from what the records say. */
export function digestStory(years: DigestYear[]): string[] {
  const texts = years.flatMap((y) => y.big.map((b) => b.entry.text));
  const find = (pattern: RegExp) => texts.flatMap((t) => pattern.exec(t)?.[1] ?? []);
  const story: string[] = [];
  const born = find(/が生まれました。名前は(.+?)です/);
  const joined = find(/が結婚しました。(.+?)が家族に加わりました/);
  if (born.length && joined.length) story.push(`${names(joined)}が家族に加わり、${names(born)}が生まれました。`);
  else if (born.length) story.push(`${names(born)}が生まれました。`);
  else if (joined.length) story.push(`${names(joined)}が家族に加わりました。`);
  const left = find(/^(.+?)は結婚して家を出ました/);
  if (left.length) story.push(`${names(left)}は結婚して家を出ました。`);
  const gone = find(/^(.+?)(?:（[^）]*）)?が\d+歳で(?:亡くなりました|天国へ旅立ちました)/);
  if (gone.length) story.push(`${names(gone)}とは、お別れをしました。`);
  const heir = find(/^(遠い親戚の.+?)が家を継ぐために/);
  if (heir.length) story.push(`${names(heir)}が、家を継ぎに来ました。`);
  const work = find(/^(.+?)(?:は新しい仕事|が昇進しました|は.+に転職しました)/);
  if (work.length) story.push(`${names(work)}には、仕事の転機がありました。`);
  const home = find(/家は(.+?)に引っ越しました/).pop();
  if (home) story.push(`いまは${home}で暮らしています。`);
  return story;
}

/** Who of the family of today was not there before: the ids of those born, married in, come to take over the house, and new pets. */
export function newcomers(entries: LogEntry[], members: Pick<Member, "id" | "name">[]): Set<string> {
  const ids = new Set<string>();
  for (const { text, memberId } of entries) {
    if (/が生まれました。名前は|が家を継ぐために|^新しい.+がやってきました/.test(text) && memberId) ids.add(memberId);
    // The record of a wedding belongs to the one who was here already, so the other is found by name.
    const spouse = /が結婚しました。(.+?)が家族に加わりました/.exec(text)?.[1];
    const joined = spouse && members.find((m) => m.name === spouse && m.id !== memberId);
    if (joined) ids.add(joined.id);
  }
  return new Set(members.filter((m) => ids.has(m.id)).map((m) => m.id));
}
