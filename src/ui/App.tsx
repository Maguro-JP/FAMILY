import { SpectacleLayer } from "./SpectacleLayer";
import type { Spectacle } from "../sim/spectacle";
import { PixelHouse } from "./pixel/PixelHouse";
import { ChoiceBanner, GodPanel, LogPanel, MoneyPanel, TodayStrip, type GodActions } from "./Panels";
import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateWorld, isPet, migrateWorld } from "../sim/family";
import { createRng, randomSeed } from "../sim/random";
import { ROOM_LABEL, type LogEntry, type Member, type World } from "../sim/types";
import { moodLabel } from "../sim/mind";
import { checkLocalModel, chooseOption, choosePlan, createLocalGenerate, speak, talkToGod, thinkAbout, writeDiary, type Generate } from "../sim/voice";
import { judgeChoice, obeyGod, runDueOrders, runGodEvent } from "../sim/god";
import { actionLabel, advance, applyThought, formatClock, MAX_CATCH_UP_MINUTES, pushLog, tick, type WorldEvent } from "../sim/world";
import { Portrait } from "./pixel/Portrait";
import { momentIcon } from "./pixel/moments";
import { countMoments, digestByYear, digestStory, joinQuiet, newcomers } from "../sim/digest";
import { diaryEntry } from "../sim/diary";
import { clockStep } from "./clock";
import { LINKED, linkWarning, nextLink } from "./link";
import { archiveWorld, browserCopyUnreadable, downloadWorld, loadPreviousWorld, loadSavedWorld, loadWorld, saveWorld, swapWithPrevious } from "./storage";

const WEATHER_ICON: Record<World["weather"], string> = { 晴れ: "☀", くもり: "☁", 雨: "☂", 雪: "❄", 台風: "🌀", 猛暑: "🔥" };


/** Each tick advances 1 simulated minute. The standard pace is 1 real second = 1 minute. */
const SPEEDS = [
  { label: "1秒=1分", ms: 1000 },
  { label: "早送り×10", ms: 100 },
];

/**
 * Watchers open the page with ?k=<key> and only read the world.
 * The same read-only path is meant to be served from a shared server later.
 */
const viewerKey = new URLSearchParams(location.search).get("k");

export default function App() {
  return viewerKey ? <Viewer viewKey={viewerKey} /> : <Loader />;
}

/**
 * Picks the newest of the disk save (written by the local server) and the browser copy.
 * The disk save is the main one; the browser copy covers running without the Python side.
 */
function Loader() {
  const [initial, setInitial] = useState<World | null>(null);
  const [unreadable, setUnreadable] = useState<unknown>(null);
  useEffect(() => {
    const local = loadWorld();
    loadSavedWorld().then((disk) => {
      const newest = [disk, local].filter((w): w is World => !!w).sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))[0];
      if (!newest && browserCopyUnreadable()) return setUnreadable(new Error("ブラウザに残っている家族の記録を読めません（新しい版で作られた記録かもしれません）。"));
      setInitial(newest ?? generateWorld(randomSeed()));
    }, setUnreadable);
  }, []);
  if (unreadable) throw unreadable; // the rescue screen offers the backups instead of replacing the family
  if (!initial) return <p className="viewer-wait">家族を呼んでいます…</p>;
  return <Host initial={initial} />;
}

interface Notice {
  text: string;
  /** Present on a failure, which stays until closed or tried again. */
  retry?: () => void;
}

function stamped(world: World): string {
  return JSON.stringify({ ...world, savedAt: Date.now() });
}

function Host({ initial }: { initial: World }) {
  const [world, setWorld] = useState<World>(initial);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [link, setLink] = useState(LINKED);
  const [speed, setSpeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [model, setModel] = useState<string | null>(null);
  const [lanUrl, setLanUrl] = useState<string | null>(null);
  const rng = useMemo(() => createRng(randomSeed()), []);
  const worldRef = useRef(world);
  worldRef.current = world;
  const busy = useRef(false);
  const catchUp = useCatchUp(worldRef, setWorld, rng);
  // The digest covers the house, so the clock waits until it is read: nothing happens unseen behind it.
  const holding = catchUp.running || catchUp.digest !== null;
  const startCatchUp = catchUp.start;
  const warning = linkWarning(link);

  useEffect(() => {
    if (!notice || notice.retry) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    const check = () => checkLocalModel().then(setModel);
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  const generate: Generate | undefined = useMemo(() => (model ? createLocalGenerate() : undefined), [model]);

  // Real headlines (if the PC is online) wait in a queue for the 19:00 TV news.
  useEffect(() => {
    const seen = new Set<string>();
    const load = () =>
      fetch("/api/news")
        .then((r) => (r.ok ? (r.json() as Promise<{ titles: string[] }>) : { titles: [] }))
        .then(({ titles }) => {
          const fresh = titles.filter((t) => !seen.has(t));
          fresh.forEach((t) => seen.add(t));
          if (fresh.length === 0) return;
          setWorld((w) => {
            const aired = new Set(w.news.map((n) => n.title));
            const queue = [...w.newsQueue, ...fresh.filter((t) => !aired.has(t) && !w.newsQueue.includes(t))].slice(-10);
            return { ...w, newsQueue: queue };
          });
        })
        .catch(() => {});
    load();
    const id = setInterval(load, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const handleEvents = useCallback(
    (events: WorldEvent[]) => {
      for (const event of events) {
        const current = worldRef.current;
        if (event.type === "talk") {
          const speaker = current.members.find((m) => m.id === event.speakerId);
          const listener = current.members.find((m) => m.id === event.listenerId);
          if (!speaker || !listener) continue;
          // Only one model call at a time. While it is busy, a template line is used.
          const useModel = !busy.current ? generate : undefined;
          if (useModel) busy.current = true;
          speak(useModel, current, speaker, listener, rng)
            .then((line) => setWorld((w) => withLine(w, speaker.id, listener.name, line)))
            .finally(() => {
              if (useModel) busy.current = false;
            });
        } else if (event.type === "plan") {
          const member = current.members.find((m) => m.id === event.memberId);
          if (!member || busy.current || !generate) continue;
          busy.current = true;
          choosePlan(generate, current, member)
            .then((choice) => {
              if (!choice) return;
              setWorld((w) => {
                const next = structuredClone(w);
                const m = next.members.find((x) => x.id === member.id);
                if (!m || !m.intent) return w;
                m.intent = { day: m.intent.day, action: choice.action, label: choice.label };
                pushLog(next, { at: next.minutes, memberId: m.id, text: `${m.name}は今日「${choice.label}」をしようと決めました。`, kind: "thought" });
                return next;
              });
            })
            .finally(() => {
              busy.current = false;
            });
        } else if (event.type === "decision") {
          // The member decides in character through the model, unless the god (the watcher) judges.
          const member = current.members.find((m) => m.id === event.memberId);
          const choice = current.pendingChoice;
          if (!member || !choice || choice.id !== event.choiceId || !generate || busy.current) continue;
          busy.current = true;
          chooseOption(generate, current, member, choice)
            .then((optionId) => {
              if (!optionId) return;
              setWorld((w) => (w.pendingChoice?.id === choice.id ? judgeChoice(w, rng, optionId) : w));
            })
            .finally(() => {
              busy.current = false;
            });
        } else if (event.type === "thought") {
          const member = current.members.find((m) => m.id === event.memberId);
          if (!member) continue;
          const useModel = !busy.current ? generate : undefined;
          if (useModel) busy.current = true;
          thinkAbout(useModel, current, member, event.about, event.fallback)
            .then((text) =>
              setWorld((w) => {
                const next = structuredClone(w);
                applyThought(next, member.id, text);
                return next;
              }),
            )
            .finally(() => {
              if (useModel) busy.current = false;
            });
        } else {
          const writer = current.members.find((m) => m.id === event.memberId);
          if (!writer) continue;
          writeDiary(generate, current, writer).then((text) =>
            setWorld((w) => withLog(w, diaryEntry(w, writer, text))),
          );
        }
      }
    },
    [generate, rng],
  );

  useEffect(() => {
    if (paused || holding) return;
    let last = Date.now();
    let rest = 0;
    const id = setInterval(() => {
      const now = Date.now();
      const step = clockStep(now - last, SPEEDS[speed].ms, rest);
      last = now;
      rest = step.rest;
      if (step.away > 0) return startCatchUp(step.away);
      if (step.minutes === 0) return;
      let next = worldRef.current;
      const events: WorldEvent[] = [];
      for (let i = 0; i < step.minutes; i++) {
        const result = tick(next, rng, 1);
        next = result.world;
        events.push(...result.events);
      }
      setWorld(next);
      handleEvents(events);
    }, SPEEDS[speed].ms);
    return () => clearInterval(id);
  }, [paused, speed, rng, handleEvents, holding, startCatchUp]);

  // Saving:
  // - every 2 s the latest state goes to the local server's memory (phones watch it;
  //   the server writes it to disk every minute, keeps hourly backups, and saves on exit);
  // - every minute and when the page closes, a copy also goes to the browser.
  // Fixed intervals, not "after the last change", because the world changes every tick.
  useEffect(() => {
    if (catchUp.running) return; // keep the old savedAt until catching up is finished
    const share = () =>
      fetch("/api/world", { method: "POST", headers: { "Content-Type": "application/json" }, body: stamped(worldRef.current) })
        .then((r) => (r.ok ? (r.json() as Promise<{ saveError?: string | null }>) : null))
        .then(
          (answer) => setLink((l) => nextLink(l, answer)),
          () => setLink((l) => nextLink(l, null)), // counted; the band appears after a few in a row
        );
    const local = () => saveWorld(worldRef.current);
    share();
    local();
    const a = setInterval(share, 2000);
    const b = setInterval(local, 60_000);
    window.addEventListener("beforeunload", local);
    return () => {
      clearInterval(a);
      clearInterval(b);
      window.removeEventListener("beforeunload", local);
    };
  }, [catchUp.running]);

  const saveNow = async () => {
    const world = worldRef.current; // a retry comes later than the render it was made in
    saveWorld(world);
    let reason = "PC のアプリが動いているか確かめてください";
    try {
      const res = await fetch("/api/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: stamped(world) });
      const body = (await res.json()) as { saved?: string; error?: string };
      if (res.ok) return setNotice({ text: `保存しました（${body.saved}）` });
      if (res.status === 500 && body.error) reason = body.error;
    } catch (error) {
      console.warn("save failed:", error);
    }
    setNotice({ text: `ファイルに保存できませんでした（${reason}）。このブラウザには控えています。`, retry: saveNow });
  };

  const startNewFamily = async () => {
    if (!confirm("いまの家族は「ひとつ前の家族」として保存され、ファイルにもバックアップを残してから新しい家族が生まれます。よろしいですか？")) return;
    if (!(await archiveWorld(world))) {
      return setNotice({ text: "いまの家族をファイルに残せなかったので、新しい家族は始めていません。", retry: startNewFamily });
    }
    await saveNow(); // a named backup of the current family before it is replaced
    setWorld(generateWorld(randomSeed()));
  };

  const restorePrevious = async () => {
    const previous = await loadPreviousWorld();
    if (!previous) return alert("ひとつ前の家族はまだいません。");
    if (!confirm(`${previous.familyName}家に戻します。いまの家族とは入れ替わります（いまの家族が「ひとつ前」になります）。`)) return;
    const onDisk = await swapWithPrevious(worldRef.current, previous);
    setWorld(previous);
    if (!onDisk) {
      setNotice({ text: "入れ替えた家族をファイルに保存できませんでした。このブラウザには控えています。", retry: saveNow });
    }
  };

  const toggleLan = async () => {
    let reason = "PC のアプリが動いているか確かめてください";
    try {
      if (lanUrl) {
        await fetch("/api/lan/stop", { method: "POST" });
        setLanUrl(null);
        return;
      }
      const res = await fetch("/api/lan/start", { method: "POST" });
      const body = (await res.json()) as { url?: string; error?: string };
      if (res.ok && body.url) return setLanUrl(body.url);
      if (res.status === 500 && body.error) reason = body.error;
    } catch (error) {
      console.warn("lan switch failed:", error);
    }
    setNotice({ text: `スマホへの公開を切り替えられませんでした（${reason}）。`, retry: toggleLan });
  };

  return (
    <>
    <CatchUpPanel state={catchUp} members={world.members} />
    {warning && (
      <div className="link-warning" role="alert">
        <span>{warning}</span>
        <button onClick={() => downloadWorld(worldRef.current)}>家族を書き出す</button>
      </div>
    )}
    {notice && (
      <div className={`notice ${notice.retry ? "failed" : ""}`} role={notice.retry ? "alert" : "status"}>
        <span>{notice.text}</span>
        {notice.retry && <button onClick={notice.retry}>もう一度</button>}
        <button onClick={() => setNotice(null)} aria-label="閉じる">×</button>
      </div>
    )}
    <WorldView
      world={world}
      hold={holding}
      god={{
        run: (id) => setWorld((w) => runGodEvent(w, rng, id)),
        say: async (text) => {
          // Wait for the model to be free so the god's answer can use it.
          const useModel = !busy.current ? generate : undefined;
          if (useModel) busy.current = true;
          try {
            const { plan, reply } = await talkToGod(useModel, worldRef.current, text);
            setWorld((w) => {
              const next = obeyGod(w, text, plan, reply);
              runDueOrders(next, rng); // "now" orders happen right away
              return next;
            });
          } finally {
            if (useModel) busy.current = false;
          }
        },
      }}
      header={
        <>
          <div className="controls">
            <button onClick={() => setPaused((p) => !p)}>{paused ? "▶ 再開" : "❚❚ 一時停止"}</button>
            {SPEEDS.map((s, i) => (
              <button key={s.label} className={i === speed ? "on" : ""} onClick={() => setSpeed(i)}>
                {s.label}
              </button>
            ))}
          </div>
          <div className={`model ${model ? "live" : ""}`} title="Qwen の読み込みが終わると言葉を書きます">
            {model ? `言葉: ${model}` : "言葉: 定型文（Qwen 未接続）"}
          </div>
        </>
      }
      footer={
        <>
          <div className="manage">
            <button className="primary" onClick={saveNow}>
              💾 保存
            </button>
            <button onClick={toggleLan}>{lanUrl ? "スマホへの公開を止める" : "📱 スマホで見る"}</button>
            <button onClick={() => downloadWorld(world)}>家族を書き出す</button>
            <button onClick={restorePrevious}>ひとつ前の家族に戻す</button>
            <button className="danger" onClick={startNewFamily}>
              新しい家族（ランダム）
            </button>
          </div>
          {lanUrl && (
            <p className="lan">
              同じ Wi-Fi のスマホで次の番地を開くと、見るだけの画面が出ます: <code>{lanUrl}</code>
            </p>
          )}
        </>
      }
    />
    </>
  );
}

interface CatchUpState {
  running: boolean;
  /** 0..1 */
  progress: number;
  awayMinutes: number;
  digest: LogEntry[] | null;
  /** Lives through this many minutes at once, then shows the digest. */
  start: (minutes: number) => void;
  close: () => void;
}

/**
 * When the app was closed or the PC slept for a while, the world moves on by the same amount
 * (1 real second = 1 minute), fast-forwarded in small chunks so the window stays responsive.
 */
function useCatchUp(worldRef: React.RefObject<World>, setWorld: React.Dispatch<React.SetStateAction<World>>, rng: ReturnType<typeof createRng>): CatchUpState {
  const [awayMinutes, setAwayMinutes] = useState(() => {
    const now = Date.now();
    return Math.min(clockStep(now - (worldRef.current.savedAt ?? now), 1000).away, MAX_CATCH_UP_MINUTES);
  });
  const [running, setRunning] = useState(awayMinutes > 0);
  const [progress, setProgress] = useState(0);
  const [digest, setDigest] = useState<LogEntry[] | null>(null);

  const start = useCallback((minutes: number) => {
    setAwayMinutes(Math.min(minutes, MAX_CATCH_UP_MINUTES));
    setProgress(0);
    setRunning(true);
  }, []);

  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    let current = worldRef.current;
    let done = 0;
    const collected: LogEntry[] = [];
    const chunk = 1440; // one simulated day per slice
    const step = () => {
      if (cancelled) return;
      const minutes = Math.min(chunk, awayMinutes - done);
      const result = advance(current, rng, minutes);
      current = result.world;
      collected.push(...result.digest);
      done += minutes;
      setProgress(done / awayMinutes);
      if (done < awayMinutes) {
        setTimeout(step, 0);
      } else {
        // Keep headlines fetched while catching up.
        const caught = current;
        setWorld((latest) => ({ ...caught, newsQueue: [...new Set([...caught.newsQueue, ...latest.newsQueue])].slice(-10) }));
        setDigest(collected);
        setRunning(false);
      }
    };
    setTimeout(step, 0);
    return () => {
      cancelled = true;
    };
  }, [running, awayMinutes, worldRef, setWorld, rng]);

  return { running, progress, awayMinutes, digest, start, close: () => setDigest(null) };
}

function describeAway(minutes: number): string {
  const days = Math.floor(minutes / 1440);
  const years = Math.floor(days / 4);
  if (years > 0) return `${years}年と${days % 4}季節`;
  if (days > 0) return `${days}季節と${Math.floor((minutes % 1440) / 60)}時間`;
  return `${Math.floor(minutes / 60)}時間${minutes % 60}分`;
}

function CatchUpPanel({ state, members }: { state: CatchUpState; members: Member[] }) {
  if (!state.running && !state.digest) return null;
  return (
    <div className="overlay" role="dialog" aria-label="留守のあいだのできごと">
      <div className="digest">
        <h2>留守のあいだに {describeAway(state.awayMinutes)} が過ぎました</h2>
        {state.running ? (
          <>
            <p>早回ししています… {Math.round(state.progress * 100)}%</p>
            <div className="track">
              <div className="fill" style={{ width: `${state.progress * 100}%` }} />
            </div>
          </>
        ) : (
          <>
            <DigestFamily entries={state.digest!} members={members} />
            {state.digest!.length === 0 ? (
              <p>大きなできごとはありませんでした。いつもどおりの毎日でした。</p>
            ) : (
              <DigestYears entries={state.digest!} members={members} />
            )}
            <button onClick={state.close}>見守りに戻る</button>
          </>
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
          <Portrait member={m} crop="head" scale={2.6} />
          {fresh.has(m.id) && <b>新しい家族</b>}
          <span>{m.name}</span>
          <small>{m.age}歳</small>
        </li>
      ))}
    </ul>
  );
}

/** Moments without a scene of their own still get a picture. */
const iconFor = (entry: LogEntry, kind: Spectacle["kind"] | null) => momentIcon(kind ?? (/結婚して家を出ました/.test(entry.text) ? "wedding" : "move"));

/** Big moments up front, year by year; everyday happenings are folded away. */
function DigestYears({ entries, members }: { entries: LogEntry[]; members: Member[] }) {
  const years = digestByYear(entries);
  const counts = countMoments(years);
  const story = digestStory(years);
  return (
    <>
      {story.length > 0 && <p className="digest-story">{story.join("")}</p>}
      {counts.length > 0 && (
        <div className="digest-counts">
          {counts.map(([kind, n]) => (
            <span key={kind}>
              <img src={momentIcon(kind)} alt="" /> {MOMENT_LABEL[kind]} <b>{n}</b>
            </span>
          ))}
        </div>
      )}
      {joinQuiet(years).map((y) => (
        <section key={y.year} className="digest-year">
          <h3>{y.until > y.year ? `${y.year}〜${y.until}年目` : `${y.year}年目`}</h3>
          {y.big.length === 0 && <p className="quiet">大きなできごとのない、おだやかな{y.until > y.year ? "日々" : "年"}でした。</p>}
          <ul>
            {y.big.map(({ entry, kind }, i) => (
              <li key={i}>
                <img src={iconFor(entry, kind)} alt="" />
                <span>
                  <time>{formatClock(entry.at).replace(/^\d+年目 /, "")}</time>
                  {entry.text}
                </span>
                {members
                  .filter((m) => m.id === entry.memberId)
                  .map((m) => (
                    <Portrait key={m.id} member={m} crop="head" scale={1.6} />
                  ))}
              </li>
            ))}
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
        </section>
      ))}
    </>
  );
}

function Viewer({ viewKey }: { viewKey: string }) {
  const [world, setWorld] = useState<World | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const read = async (r: Response): Promise<string | null> => {
      if (r.status === 204) return "PC 側で家族がまだ動いていません。";
      if (!r.ok) return "見られませんでした。PC の画面に出た番地を開き直してください。";
      const w = migrateWorld(await r.json());
      if (!w) return "PC から届いた家族を表示できませんでした。PC の画面を確かめてください。";
      setWorld(w);
      return null;
    };
    const load = () =>
      fetch(`/api/world?k=${encodeURIComponent(viewKey)}`)
        .then(read)
        .catch(() => "PC とつながりません。PC のアプリが動いているか確かめてください。")
        .then(setError);
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [viewKey]);
  if (!world) return <p className="viewer-wait">{error ?? "読み込んでいます…"}</p>;
  return (
    <>
      {error && (
        <div className="link-warning" role="alert">
          <span>{error}最後に見えたのは {formatClock(world.minutes)} です。</span>
        </div>
      )}
      <WorldView world={world} header={<div className="model">見守り表示</div>} />
    </>
  );
}

function WorldView({ world, hold, header, footer, god }: { world: World; hold?: boolean; header?: ReactNode; footer?: ReactNode; god?: GodActions }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"family" | "ancestors" | "news" | "money" | "god">("family");
  const selected = world.members.find((m) => m.id === selectedId) ?? null;
  const generation = Math.max(1, ...world.members.filter((m) => !isPet(m) && m.role !== "ロボット").map((m) => m.generation));

  return (
    <div className="app">
      <SpectacleLayer world={world} hold={hold} />
      <header className="top">
        <h1>
          <span className="brand">AI FAMILY</span> {world.familyName}家 <small>{generation}代目</small>
        </h1>
        <div className="clock">
          {formatClock(world.minutes)} <span className="weather">{WEATHER_ICON[world.weather]} {world.weather}</span>
          <span className={`purse ${world.money.savings < 0 ? "minus" : ""}`} title="貯金">💰 {world.money.savings.toLocaleString()}万円</span>
        </div>
        {header}
      </header>

      <div className="day-progress" aria-hidden>
        <div style={{ width: `${((world.minutes % 1440) / 1440) * 100}%` }} />
      </div>
      <main className="main">
        <div className="stage">
          <ChoiceBanner world={world} />
          <PixelHouse world={world} selectedId={selectedId} onSelect={(id) => setSelectedId((cur) => (id === cur ? null : id))} />
          <TodayStrip world={world} />
        </div>

        <aside className="side">
          {selected ? (
            <MemberCard member={selected} world={world} onClose={() => setSelectedId(null)} />
          ) : (
            <div className="card">
              <div className="tabs">
                <button className={tab === "family" ? "on" : ""} onClick={() => setTab("family")}>
                  家族（{world.members.length}）
                </button>
                <button className={tab === "ancestors" ? "on" : ""} onClick={() => setTab("ancestors")}>
                  ご先祖さま（{world.ancestors.length}）
                </button>
                <button className={tab === "news" ? "on" : ""} onClick={() => setTab("news")}>
                  ニュース
                </button>
                <button className={tab === "money" ? "on" : ""} onClick={() => setTab("money")}>
                  家計
                </button>
                {god && (
                  <button className={`god-tab ${tab === "god" ? "on" : ""}`} onClick={() => setTab("god")}>
                    ⚡神さま
                  </button>
                )}
              </div>
              {tab === "family" && <FamilyList world={world} onSelect={setSelectedId} />}
              {tab === "ancestors" && <Ancestors world={world} />}
              {tab === "news" && <News world={world} />}
              {tab === "money" && <MoneyPanel world={world} />}
              {tab === "god" && god && <GodPanel world={world} god={god} />}
            </div>
          )}
          <LogPanel world={world} />
          {footer}
        </aside>
      </main>
    </div>
  );
}

function withLine(world: World, speakerId: string, listenerName: string, line: string): World {
  const next = structuredClone(world);
  const speaker = next.members.find((m) => m.id === speakerId);
  if (!speaker) return world;
  if (speaker.action === "talk") speaker.says = line;
  pushLog(next, { at: next.minutes, memberId: speaker.id, text: `${speaker.name}→${listenerName}「${line}」`, kind: "talk" });
  return next;
}

function withLog(world: World, entry: World["log"][number]): World {
  const next = structuredClone(world);
  pushLog(next, entry);
  return next;
}

function FamilyList({ world, onSelect }: { world: World; onSelect: (id: string) => void }) {
  return (
    <>
      <ul className="family">
        {world.members.map((m) => (
          <li key={m.id}>
            <button onClick={() => onSelect(m.id)}>
              <Portrait member={m} crop="head" scale={2} />
              <span>
                {m.name}（{m.role}・{m.age}歳）
                <span className="doing">
                  {actionLabel(m.action, world.minutes)}・{moodLabel(m.feelings)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="seed">種: {world.seed}</p>
    </>
  );
}

function News({ world }: { world: World }) {
  if (world.news.length === 0) return <p className="empty">毎晩19時にテレビでニュースが流れます。</p>;
  return (
    <ul className="ancestors">
      {[...world.news].reverse().map((n, i) => (
        <li key={i}>
          <span className={`news-kind ${n.kind === "実際" ? "real" : ""}`}>{n.kind === "実際" ? "実際" : "世界"}</span> {formatClock(n.at)}　{n.title}
        </li>
      ))}
    </ul>
  );
}

function Ancestors({ world }: { world: World }) {
  if (world.ancestors.length === 0) return <p className="empty">まだいません。</p>;
  return (
    <ul className="ancestors">
      {[...world.ancestors].reverse().map((a) => (
        <li key={a.id}>
          {a.name}（{a.role}）{a.bornYear}年〜{a.diedYear}年・享年{a.ageAtDeath}
        </li>
      ))}
    </ul>
  );
}

const NEED_LABEL = { hunger: "満腹", energy: "体力", fun: "楽しさ", social: "人恋しさ充足" } as const;
const FEELING_LABEL = { joy: "喜び", sorrow: "悲しみ", worry: "不安" } as const;
const TRAIT_LABEL = { sociable: "社交的", tidy: "几帳面", curious: "好奇心" } as const;

function MemberCard({ member, world, onClose }: { member: Member; world: World; onClose: () => void }) {
  const nameOf = (id: string) =>
    world.members.find((m) => m.id === id)?.name ?? world.ancestors.find((a) => a.id === id)?.name ?? "家を出た人";
  const spouse = member.spouseId ? nameOf(member.spouseId) : null;
  const children = world.members.filter((m) => m.parentIds.includes(member.id));
  return (
    <div className="card member">
      <button className="close" onClick={onClose} aria-label="閉じる">
        ×
      </button>
      <div className="member-head">
        <Portrait member={member} crop="body" scale={4} />
        <div>
          <h2>
            {member.name}（{member.role}・{member.age}歳）
          </h2>
          <p>
            いま: {actionLabel(member.action, world.minutes)}（{ROOM_LABEL[member.room]}）
          </p>
          <p>
            趣味: {member.hobby}（腕前 {Math.floor(member.skill / 10)}段）
          </p>
          {member.parentIds.length > 0 && <p>親: {member.parentIds.map(nameOf).join("・")}</p>}
          {spouse && <p>配偶者: {spouse}</p>}
          {children.length > 0 && <p>子: {children.map((c) => c.name).join("・")}</p>}
        </div>
      </div>
      {member.persona.tone !== "鳴き声" && (
        <>
          <h3>人柄</h3>
          <p className="persona">
            一人称「{member.persona.firstPerson}」・{member.persona.tone}
            <br />
            大切にしていること: {member.persona.values.join("、")}
            {member.persona.dream && (
              <>
                <br />夢: {member.persona.dream}
              </>
            )}
            {member.intent && (
              <>
                <br />
                今日やりたいこと: {member.intent.label}
              </>
            )}
          </p>
          {member.persona.memories.length > 0 && (
            <ul className="mind">
              {[...member.persona.memories].reverse().slice(0, 4).map((x, i) => (
                <li key={i}>
                  <span className="src">思い出</span> {x.text}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <h3>気持ち: {moodLabel(member.feelings)}</h3>
      {(Object.keys(FEELING_LABEL) as (keyof typeof FEELING_LABEL)[]).map((k) => (
        <Bar key={k} label={FEELING_LABEL[k]} value={member.feelings[k]} kind={k} />
      ))}
      <h3>体の調子{member.sickDays > 0 ? "（風邪ぎみ）" : ""}</h3>
      {(Object.keys(NEED_LABEL) as (keyof typeof NEED_LABEL)[]).map((k) => (
        <Bar key={k} label={NEED_LABEL[k]} value={member.needs[k]} />
      ))}
      {member.thoughts.length > 0 && (
        <>
          <h3>考えていること</h3>
          <ul className="mind">
            {[...member.thoughts].reverse().slice(0, 4).map((t, i) => (
              <li key={i}>「{t.text}」</li>
            ))}
          </ul>
        </>
      )}
      {member.knowledge.length > 0 && (
        <>
          <h3>知っていること（{member.knowledge.length}）</h3>
          <ul className="mind">
            {[...member.knowledge].reverse().slice(0, 6).map((k, i) => (
              <li key={i}>
                <span className="src">{k.from ? `${k.from}から` : k.source}</span> {k.text}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="traits">
        {(Object.keys(TRAIT_LABEL) as (keyof typeof TRAIT_LABEL)[]).map((k) => (
          <span key={k}>
            {TRAIT_LABEL[k]} {Math.round(member.personality[k] * 10)}/10
          </span>
        ))}
      </div>
    </div>
  );
}

function Bar({ label, value, kind }: { label: string; value: number; kind?: string }) {
  const tone = kind ? `feel-${kind}` : value < 25 ? "low" : "";
  return (
    <div className="bar">
      <span>{label}</span>
      <div className="track">
        <div className={`fill ${tone}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
