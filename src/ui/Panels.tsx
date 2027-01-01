import { BookOpen, House, Newspaper, Send, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { comfortOf, yearlyExpense, yearlyIncome } from "../sim/economy";
import { isHuman } from "../sim/family";
import { GOD_EVENTS, POLICY_LABEL } from "../sim/god";
import { seasonOf, yearOf } from "../sim/lifecycle";
import type { LogEntry, Member, World } from "../sim/types";
import { formatClock, formatTime } from "../sim/world";
import { EntryIcon, GodIcon } from "./icons";
import { readLine } from "./logline";
import { Face, Portrait } from "./pixel/Portrait";

const FILTERS: { id: string; label: string; kinds: LogEntry["kind"][]; empty: string }[] = [
  { id: "all", label: "すべて", kinds: ["action", "talk", "diary", "system", "event", "news", "thought"], empty: "家族が動きだすと、ここに流れます。" },
  { id: "talk", label: "会話", kinds: ["talk", "thought"], empty: "家族が話しはじめると、ここに流れます。" },
  { id: "event", label: "できごと", kinds: ["system", "event", "news"], empty: "まだ変わったことはありません。" },
  { id: "diary", label: "日記", kinds: ["diary"], empty: "夜10時に、その日の日記が書かれます。" },
];

/** Entries with names that stay the same while newer ones arrive, so only the new ones are added to the page. */
function named(entries: LogEntry[]): { key: string; entry: LogEntry }[] {
  const seen = new Map<string, number>();
  return entries.map((entry) => {
    const name = `${entry.at}|${entry.text}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    return { key: `${name}|${n}`, entry };
  });
}

/** The running log, newest first, with filters so talk or diaries can be read on their own. */
export function LogPanel({ world }: { world: World }) {
  const [filter, setFilter] = useState("all");
  const { kinds, empty } = FILTERS.find((f) => f.id === filter)!;
  const logs = named(world.log.filter((e) => kinds.includes(e.kind)).slice(-80)).reverse();
  const people = new Map(world.members.map((m) => [m.id, m]));
  return (
    <section className="panel log" aria-label="できごと">
      <div className="log-head">
        <h2>できごと</h2>
        <div className="chips" role="tablist" aria-label="見るもの">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={f.id === filter} className={f.id === filter ? "on" : ""} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {logs.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <ol>
          {logs.map(({ key, entry }, i) => {
            const older = logs[i + 1]?.entry;
            return (
              <Line key={key} entry={entry} member={entry.memberId ? people.get(entry.memberId) : undefined} dayStarts={!!older && Math.floor(older.at / 1440) !== Math.floor(entry.at / 1440)} />
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Line({ entry, member, dayStarts }: { entry: LogEntry; member?: Member; dayStarts: boolean }) {
  const { who, to, words } = readLine(entry);
  return (
    <li className={`line line-${entry.kind}`}>
      {member ? (
        <Face member={member} size={30} />
      ) : (
        <span className="line-mark">
          <EntryIcon kind={entry.kind} size={16} />
        </span>
      )}
      <div className="line-body">
        {who && (
          <p className="line-who">
            <b>{who}</b>
            {to && <span>→ {to}</span>}
            {entry.kind === "thought" && <span>心の声</span>}
            {entry.kind === "diary" && <span>の日記</span>}
          </p>
        )}
        <p className="line-words">{words}</p>
      </div>
      <time>{formatTime(entry.at)}</time>
      {dayStarts && (
        <span className="line-day">
          {yearOf(entry.at)}年目 {seasonOf(entry.at)}
        </span>
      )}
    </li>
  );
}

/** Below the house: who is up, the latest diary and tonight's news, so the mood of the day shows at a glance. */
export function TodayStrip({ world }: { world: World }) {
  const diary = [...world.log].reverse().find((e) => e.kind === "diary");
  const news = world.news[world.news.length - 1];
  const people = world.members.filter(isHuman);
  const awake = people.filter((m) => m.action !== "sleep").length;
  const out = people.filter((m) => m.room === "outside").length;
  const written = diary && readLine(diary);
  return (
    <div className="panel today">
      <div>
        <h3>
          <House size={14} aria-hidden /> いまの家
        </h3>
        <p>
          <b>{awake}</b>人が起きています
          <span>{out > 0 ? `${out}人は外にいます` : "みんな家にいます"}</span>
        </p>
      </div>
      <div>
        <h3>
          <BookOpen size={14} aria-hidden /> {written?.who ? `${written.who}の日記` : "日記"}
        </h3>
        <p>{written ? written.words : "夜10時に、その日の日記が書かれます。"}</p>
      </div>
      <div>
        <h3>
          <Newspaper size={14} aria-hidden /> ニュース
        </h3>
        <p>{news ? news.title : "毎晩19時にテレビでニュースが流れます。"}</p>
      </div>
    </div>
  );
}

export function News({ world }: { world: World }) {
  if (world.news.length === 0) return <p className="empty">毎晩19時にテレビでニュースが流れます。</p>;
  return (
    <ul className="records">
      {[...world.news].reverse().map((n) => (
        <li key={`${n.at}|${n.title}`}>
          <span className="records-mark">
            <Newspaper size={16} aria-hidden />
          </span>
          <span>
            {n.title}
            <small>
              <span className={`tag ${n.kind === "実際" ? "real" : ""}`}>{n.kind === "実際" ? "実際のニュース" : "この世界"}</span> {formatClock(n.at)}
            </small>
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface GodActions {
  run: (id: string) => void;
  /** Sends a chat message to the god. Resolves when the god has answered. */
  say: (text: string) => Promise<void>;
}

const EXAMPLES = ["しばらく試練を多めに", "今夜、お客さんを呼んで", "穏やかに見守って"];

/** The watcher talks to the god in chat; the god answers and makes it happen. Quick buttons stay below. */
export function GodPanel({ world, god }: { world: World; god: GodActions }) {
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);
  const chat = world.godChat ?? [];
  const orders = world.godOrders ?? [];
  const someone = world.members.find(isHuman)?.name;
  const wish = someone ? `明日、${someone}に宝くじを当ててあげて` : "明日、宝くじを当てて";
  const end = useRef<HTMLLIElement>(null);
  const count = chat.length + (waiting ? 1 : 0);
  useEffect(() => {
    const list = end.current!.parentElement!;
    list.scrollTop = list.scrollHeight;
  }, [count]);
  const send = async (message: string) => {
    const trimmed = message.trim();
    if (!trimmed || waiting) return;
    setWaiting(true);
    setText("");
    try {
      await god.say(trimmed);
    } finally {
      setWaiting(false);
    }
  };
  return (
    <div className="god">
      <p className="god-lead">
        神さまへのお告げ <span className="tag">方針: {POLICY_LABEL[world.godPolicy ?? "normal"]}</span>
      </p>
      <ul className="god-chat" aria-live="polite">
        {chat.length === 0 && <GodWords>なんなりと申せ。この家に起こしてほしいことを聞こう。</GodWords>}
        {chat.slice(-12).map((m, i) =>
          m.from === "god" ? (
            <GodWords key={i}>{m.text}</GodWords>
          ) : (
            <li key={i} className="god-msg you">
              {m.text}
            </li>
          ),
        )}
        {waiting && (
          <GodWords>
            <span className="typing" aria-label="考えています">
              <i />
              <i />
              <i />
            </span>
          </GodWords>
        )}
        <li ref={end} aria-hidden />
      </ul>
      <form
        className="god-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`例: ${wish}`} aria-label="神さまへのお告げ" maxLength={120} />
        <button type="submit" className="primary" disabled={waiting || !text.trim()}>
          <Send size={15} aria-hidden /> 送る
        </button>
      </form>
      <div className="examples">
        {[wish, ...EXAMPLES].map((ex) => (
          <button key={ex} onClick={() => void send(ex)} disabled={waiting}>
            {ex}
          </button>
        ))}
      </div>
      {orders.length > 0 && (
        <div className="part">
          <h3>予約中のお告げ</h3>
          <ul className="orders">
            {orders.map((o) => (
              <li key={o.id}>
                <GodIcon id={o.eventId} size={15} />
                <span>
                  {GOD_EVENTS.find((e) => e.id === o.eventId)?.label}
                  {o.memberId ? `（${world.members.find((m) => m.id === o.memberId)?.name ?? "？"}）` : ""}
                </span>
                <small>{formatClock(o.dueAt)}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="part">
        <h3>すぐに起こす</h3>
        <div className="god-grid">
          {GOD_EVENTS.map((e) => (
            <button key={e.id} onClick={() => god.run(e.id)}>
              <GodIcon id={e.id} size={20} />
              <span>
                {e.label}
                <small>{e.note}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function GodWords({ children }: { children: React.ReactNode }) {
  return (
    <li className="god-msg god-says">
      <span className="god-face" aria-hidden>
        <Zap size={14} />
      </span>
      <span>{children}</span>
    </li>
  );
}

/** A member's big choice, shown over the map while they think it over. */
export function ChoiceBanner({ world }: { world: World }) {
  const choice = world.pendingChoice;
  if (!choice) return null;
  const who = world.members.find((m) => m.id === choice.memberId);
  return (
    <div className="choice" role="status">
      {who && <Portrait member={who} crop="head" size={48} />}
      <div>
        <strong>{who?.name ?? "家族"}が悩んでいます</strong>
        <p>「{choice.topic}」</p>
        <p className="choice-options">
          {choice.options.map((o) => (
            <span key={o.id}>{o.label}</span>
          ))}
        </p>
      </div>
    </div>
  );
}

const [CHART_W, CHART_H, PAD] = [340, 92, 8];

/** Household money and jobs. */
export function MoneyPanel({ world }: { world: World }) {
  const { money, home } = world;
  const workers = world.members.filter((m) => m.job);
  const income = yearlyIncome(world);
  const expense = yearlyExpense(world);
  return (
    <div className="money">
      <p className={`savings ${money.savings < 0 ? "minus" : ""}`}>
        貯金 <strong>{money.savings.toLocaleString()}</strong> 万円
      </p>
      <SavingsChart world={world} />
      <dl>
        <dt>暮らしぶり</dt>
        <dd>{comfortOf(world)}</dd>
        <dt>住まい</dt>
        <dd>
          {home.area}の{home.kind}
          <small>住居費は年{home.housingCost}万円</small>
        </dd>
        <dt>年収の見込み</dt>
        <dd>{income.toLocaleString()}万円</dd>
        <dt>支出の見込み</dt>
        <dd>
          {expense.toLocaleString()}万円
          <small>住居費をふくむ</small>
        </dd>
      </dl>
      <div className="part">
        <h3>仕事</h3>
        {workers.length === 0 ? (
          <p className="empty">働いている人はいません。</p>
        ) : (
          <ul className="jobs">
            {workers.map((m) => (
              <li key={m.id}>
                <Face member={m} size={30} />
                <span>
                  {m.name}
                  <small>{m.job!.income > 0 ? m.job!.title : "仕事を探しています"}</small>
                </span>
                {m.job!.income > 0 && <b>年収{m.job!.income.toLocaleString()}万円</b>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Savings at the start of each year and now. Pointing at the line tells the amount of that year. */
function SavingsChart({ world }: { world: World }) {
  const [at, setAt] = useState<number | null>(null);
  const { history, savings } = world.money;
  const amounts = [...history, savings];
  const last = amounts.length - 1;
  const [low, high] = [Math.min(0, ...amounts), Math.max(100, ...amounts)];
  const xOf = (i: number) => PAD + (i / Math.max(1, last)) * (CHART_W - PAD * 2);
  const yOf = (v: number) => CHART_H - PAD - ((v - low) / (high - low)) * (CHART_H - PAD * 2);
  const nameOf = (i: number) => (i === last ? "いま" : `${yearOf(world.minutes) - (last - 1 - i)}年目のはじめ`);
  const line = amounts.map((v, i) => `${xOf(i)},${yOf(v)}`).join(" ");
  const shown = Math.min(at ?? last, last);
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        role="img"
        aria-label={`貯金の移り変わり。${nameOf(0)}は${amounts[0].toLocaleString()}万円、いまは${savings.toLocaleString()}万円`}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setAt(Math.max(0, Math.min(last, Math.round((((e.clientX - box.left) / box.width) * CHART_W - PAD) / ((CHART_W - PAD * 2) / Math.max(1, last))))));
        }}
        onPointerLeave={() => setAt(null)}
      >
        <defs>
          <linearGradient id="chart-wash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.3" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points={`${xOf(0)},${yOf(0)} ${line} ${xOf(last)},${yOf(0)}`} className="chart-area" />
        <line x1={PAD} y1={yOf(0)} x2={CHART_W - PAD} y2={yOf(0)} className="chart-zero" />
        {at !== null && <line x1={xOf(shown)} y1={PAD} x2={xOf(shown)} y2={CHART_H - PAD} className="chart-cross" />}
        <polyline points={line} className="chart-line" />
        <circle cx={xOf(shown)} cy={yOf(amounts[shown])} r={4.5} className="chart-dot" />
      </svg>
      <figcaption>
        {nameOf(shown)} <b>{amounts[shown].toLocaleString()}万円</b>
      </figcaption>
    </figure>
  );
}
