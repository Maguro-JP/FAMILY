import type { ReactNode } from "react";
import { countMoments, digestByYear, digestStory, joinQuiet, newcomers } from "../sim/digest";
import type { Spectacle } from "../sim/spectacle";
import type { LogEntry, Member } from "../sim/types";
import { formatClock } from "../sim/world";
import { MomentIcon } from "./icons";
import { Face } from "./pixel/Portrait";

function describeAway(minutes: number): string {
  const days = Math.floor(minutes / 1440);
  const years = Math.floor(days / 4);
  if (years > 0) return `${years}年と${days % 4}季節`;
  if (days > 0) return `${days}季節と${Math.floor((minutes % 1440) / 60)}時間`;
  return `${Math.floor(minutes / 60)}時間${minutes % 60}分`;
}

/** Covers the house while the time away is lived through, and then tells what happened. */
export function AwayDigest({ awayMinutes, progress, digest, members, onClose }: { awayMinutes: number; progress: number; digest: LogEntry[] | null; members: Member[]; onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="留守のあいだのできごと">
      <div className="digest">
        <header>
          <p>おかえりなさい</p>
          <h2>
            留守のあいだに <b>{describeAway(awayMinutes)}</b> が過ぎました
          </h2>
        </header>
        {digest ? (
          <>
            <div className="digest-body">
              <DigestFamily entries={digest} members={members} />
              {digest.length === 0 ? <p className="digest-story">大きなできごとはありませんでした。いつもどおりの毎日でした。</p> : <DigestYears entries={digest} members={members} />}
            </div>
            <footer>
              <button className="primary" autoFocus onClick={onClose}>
                見守りに戻る
              </button>
            </footer>
          </>
        ) : (
          <div className="digest-body">
            <p>早回ししています… {Math.round(progress * 100)}%</p>
            <div className="track">
              <div className="fill" style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const MOMENT_LABEL: Partial<Record<string, string>> = { birth: "誕生", death: "お別れ", wedding: "結婚", move: "住まい", career: "仕事", fortune: "幸運", quake: "地震" };

/** The faces of the family as it is now, with the ones who joined while away marked. */
function DigestFamily({ entries, members }: { entries: LogEntry[]; members: Member[] }) {
  const fresh = newcomers(entries, members);
  return (
    <ul className="digest-family" aria-label="いまの家族">
      {members.map((m) => (
        <li key={m.id} className={fresh.has(m.id) ? "fresh" : undefined}>
          <Face member={m} size={56} />
          {fresh.has(m.id) && <b>新しい家族</b>}
          <span>{m.name}</span>
          <small>{m.age}歳</small>
        </li>
      ))}
    </ul>
  );
}

/** Moments without a scene of their own still get a mark. */
const markFor = (entry: LogEntry, kind: Spectacle["kind"] | null): Spectacle["kind"] => kind ?? (/結婚して家を出ました/.test(entry.text) ? "wedding" : "move");

/** Big moments up front, year by year; everyday happenings are folded away. */
function DigestYears({ entries, members }: { entries: LogEntry[]; members: Member[] }) {
  const years = digestByYear(entries);
  const counts = countMoments(years);
  const story = digestStory(years);
  return (
    <>
      {story.length > 0 && <p className="digest-story">{story.join("")}</p>}
      {counts.length > 0 && (
        <ul className="digest-counts" aria-label="大きなできごとの数">
          {counts.map(([kind, n]) => (
            <li key={kind}>
              <MomentIcon kind={kind} size={14} /> {MOMENT_LABEL[kind]} <b>{n}</b>
            </li>
          ))}
        </ul>
      )}
      <div className="digest-years">
        {joinQuiet(years).map((y) => (
          <Year key={y.year} name={y.until > y.year ? `${y.year}〜${y.until}年目` : `${y.year}年目`}>
            {y.big.length === 0 && <p className="quiet">大きなできごとのない、おだやかな{y.until > y.year ? "日々" : "年"}でした。</p>}
            <ul>
              {y.big.map(({ entry, kind }, i) => {
                const who = members.find((m) => m.id === entry.memberId);
                return (
                  <li key={i}>
                    <MomentIcon kind={markFor(entry, kind)} size={17} />
                    <span>
                      <time>{formatClock(entry.at).replace(/^\d+年目 /, "")}</time>
                      {entry.text}
                    </span>
                    {who && <Face member={who} size={34} />}
                  </li>
                );
              })}
            </ul>
            {y.small.length + y.lessons > 0 && (
              <details>
                <summary>日々のこと（{y.small.length + y.lessons}件）</summary>
                {y.small.map((e, i) => (
                  <p key={i}>{e.text}</p>
                ))}
                {y.lessons > 0 && <p>家族どうしで {y.lessons}回、知っていることを教え合いました。</p>}
              </details>
            )}
          </Year>
        ))}
      </div>
    </>
  );
}

function Year({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section>
      <h3>{name}</h3>
      {children}
    </section>
  );
}
