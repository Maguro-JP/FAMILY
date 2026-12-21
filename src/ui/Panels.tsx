import { useState } from "react";
import { formatTime } from "../sim/world";
import { GOD_EVENTS } from "../sim/god";
import { yearlyExpense, yearlyIncome } from "../sim/economy";
import type { LogEntry, World } from "../sim/types";

const FILTERS: { id: string; label: string; kinds: LogEntry["kind"][] }[] = [
  { id: "all", label: "すべて", kinds: ["action", "talk", "diary", "system", "event", "news", "thought"] },
  { id: "talk", label: "会話", kinds: ["talk", "thought"] },
  { id: "event", label: "できごと", kinds: ["system", "event", "news"] },
  { id: "diary", label: "日記", kinds: ["diary"] },
];

const KIND_MARK: Record<LogEntry["kind"], string> = {
  action: "・", talk: "💬", diary: "📔", system: "★", event: "◆", news: "📺", thought: "💭",
};

/** The running log, with filters so talk or diaries can be read on their own. */
export function LogPanel({ world }: { world: World }) {
  const [filter, setFilter] = useState("all");
  const kinds = FILTERS.find((f) => f.id === filter)!.kinds;
  const logs = world.log.filter((e) => kinds.includes(e.kind)).slice(-80).reverse();
  return (
    <div className="log">
      <div className="log-head">
        <h2>できごと</h2>
        <div className="chips" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={f.id === filter} className={f.id === filter ? "on" : ""} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {logs.length === 0 ? (
        <p className="empty">まだありません。</p>
      ) : (
        <ul>
          {logs.map((e, i) => (
            <li key={`${e.at}-${i}`} className={`log-${e.kind}`}>
              <span className="mark" aria-hidden>{KIND_MARK[e.kind]}</span>
              <time>{formatTime(e.at)}</time> {e.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Below the house: the latest diary and tonight's news, so the mood of the day shows at a glance. */
export function TodayStrip({ world }: { world: World }) {
  const diary = [...world.log].reverse().find((e) => e.kind === "diary");
  const news = world.news[world.news.length - 1];
  const awake = world.members.filter((m) => m.action !== "sleep").length;
  return (
    <div className="today">
      <div className="today-card">
        <h3>いまの家</h3>
        <p className="big">{awake}<small> / {world.members.length} 人が起きています</small></p>
      </div>
      <div className="today-card diary-card">
        <h3>最新の日記</h3>
        <p>{diary ? diary.text : "夜10時に、その日の日記が書かれます。"}</p>
      </div>
      <div className="today-card">
        <h3>最近のニュース</h3>
        <p>{news ? news.title : "毎晩19時にテレビでニュースが流れます。"}</p>
      </div>
    </div>
  );
}

export interface GodActions {
  run: (id: string) => void;
}

/** The watcher's window: start any event at will. Judging stays with the AI. */
export function GodPanel({ god }: { god: GodActions }) {
  return (
    <div className="god">
      <p className="god-lead">あなたはこの世界の神さまです。好きなときにできごとを起こせます。家族がどう受け止め、どう選ぶかは AI に任されています。</p>
      <div className="god-grid">
        {GOD_EVENTS.map((e) => (
          <button key={e.id} onClick={() => god.run(e.id)} title={e.note}>
            <span className="god-icon">{e.icon}</span>
            {e.label}
            <small>{e.note}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A member's big choice, shown above the map while they think it over. */
export function ChoiceBanner({ world }: { world: World }) {
  const choice = world.pendingChoice;
  if (!choice) return null;
  const who = world.members.find((m) => m.id === choice.memberId);
  return (
    <div className="choice-banner" role="status">
      <span className="choice-think" aria-hidden>🤔</span>
      <div>
        <strong className="choice-who">{who?.name ?? "家族"}が悩んでいます</strong>
        <span>「{choice.topic}」</span>
        <small>{choice.options.map((o) => o.label).join(" / ")}</small>
      </div>
    </div>
  );
}
/** Household money and jobs. */
export function MoneyPanel({ world }: { world: World }) {
  const { money, home } = world;
  const workers = world.members.filter((m) => m.job);
  const hist = [...money.history, money.savings];
  const max = Math.max(100, ...hist.map(Math.abs));
  const points = hist.map((v, i) => `${(i / Math.max(1, hist.length - 1)) * 100},${50 - (v / max) * 45}`).join(" ");
  return (
    <div className="money">
      <p className={`savings ${money.savings < 0 ? "minus" : ""}`}>
        貯金 <strong>{money.savings.toLocaleString()}</strong> 万円
      </p>
      <svg viewBox="0 0 100 50" className="spark" preserveAspectRatio="none" aria-label="貯金の移り変わり">
        <line x1="0" y1="50" x2="100" y2="50" className="axis" />
        <line x1="0" y1="25" x2="100" y2="25" className="zero" />
        <polyline points={points} />
      </svg>
      <dl>
        <dt>住まい</dt>
        <dd>{home.area}の{home.kind}（住居費 年{home.housingCost}万円）</dd>
        <dt>年収の見込み</dt>
        <dd>{yearlyIncome(world)}万円</dd>
        <dt>支出の見込み</dt>
        <dd>{yearlyExpense(world)}万円（住居費をふくむ）</dd>
      </dl>
      <h3>仕事</h3>
      {workers.length === 0 ? (
        <p className="empty">働いている人はいません。</p>
      ) : (
        <ul className="jobs">
          {workers.map((m) => (
            <li key={m.id}>
              {m.name}: {m.job!.income > 0 ? `${m.job!.title}（年収${m.job!.income}万円）` : "仕事を探している"}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
