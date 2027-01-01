import { Download, FastForward, Flower2, Menu as MenuIcon, Newspaper, Pause, Play, Save, Smartphone, Sprout, Undo2, Users, Wallet, Zap } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateWorld, migrateWorld } from "../sim/family";
import { createRng, randomSeed } from "../sim/random";
import type { LogEntry, World } from "../sim/types";
import { checkLocalModel, chooseOption, choosePlan, createLocalGenerate, speak, talkToGod, thinkAbout, writeDiary, type Generate } from "../sim/voice";
import { judgeChoice, obeyGod, runDueOrders, runGodEvent } from "../sim/god";
import { advance, applyThought, formatClock, MAX_CATCH_UP_MINUTES, pushLog, tick, type WorldEvent } from "../sim/world";
import { diaryEntry } from "../sim/diary";
import { clockStep } from "./clock";
import { AwayDigest } from "./Digest";
import { LINKED, linkWarning, nextLink } from "./link";
import { ChoiceBanner, GodPanel, LogPanel, MoneyPanel, News, TodayStrip, type GodActions } from "./Panels";
import { Ancestors, FamilyList, MemberCard } from "./People";
import { loadCast } from "./pixel/people";
import { PixelHouse } from "./pixel/PixelHouse";
import { SpectacleLayer } from "./SpectacleLayer";
import { archiveWorld, browserCopyUnreadable, downloadWorld, loadPreviousWorld, loadSavedWorld, loadWorld, saveWorld, swapWithPrevious } from "./storage";
import { Ask, Menu, TopBar, type Question } from "./TopBar";

/** Each tick advances 1 simulated minute. The standard pace is 1 real second = 1 minute. */
const SPEEDS = [
  { label: "ふつう", icon: <Play size={15} aria-hidden />, note: "1秒で1分進みます", ms: 1000 },
  { label: "10倍", icon: <FastForward size={15} aria-hidden />, note: "1秒で10分進みます", ms: 100 },
];

/**
 * Watchers open the page with ?k=<key> and only read the world.
 * The same read-only path is meant to be served from a shared server later.
 */
const viewerKey = new URLSearchParams(location.search).get("k");

export default function App() {
  // The people are illustrations; nobody is shown before their pictures are in.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => void loadCast().finally(() => setDrawn(true)), []);
  if (!drawn) return <Waiting>家族を呼んでいます…</Waiting>;
  return viewerKey ? <Viewer viewKey={viewerKey} /> : <Loader />;
}

function Waiting({ children }: { children: ReactNode }) {
  return <p className="waiting">{children}</p>;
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
  if (!initial) return <Waiting>家族を呼んでいます…</Waiting>;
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
  const [question, setQuestion] = useState<Question | null>(null);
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
    if (!(await archiveWorld(worldRef.current))) {
      return setNotice({ text: "いまの家族をファイルに残せなかったので、新しい家族は始めていません。", retry: startNewFamily });
    }
    await saveNow(); // a named backup of the current family before it is replaced
    setWorld(generateWorld(randomSeed()));
  };

  const askNewFamily = () =>
    setQuestion({
      title: "新しい家族を始めますか",
      text: `いまの${worldRef.current.familyName}家は「ひとつ前の家族」として残り、いつでも戻せます。ファイルにもバックアップを残します。`,
      yes: "新しい家族を始める",
      onYes: startNewFamily,
    });

  const askPrevious = async () => {
    const previous = await loadPreviousWorld();
    if (!previous) return setNotice({ text: "ひとつ前の家族はまだいません。新しい家族を始めると、いまの家族がここに残ります。" });
    setQuestion({
      title: `${previous.familyName}家に戻しますか`,
      text: `いまの${worldRef.current.familyName}家とは入れ替わり、${worldRef.current.familyName}家が「ひとつ前の家族」になります。`,
      yes: `${previous.familyName}家に戻す`,
      onYes: async () => {
        const onDisk = await swapWithPrevious(worldRef.current, previous);
        setWorld(previous);
        if (!onDisk) setNotice({ text: "入れ替えた家族をファイルに保存できませんでした。このブラウザには控えています。", retry: saveNow });
      },
    });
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
    {(catchUp.running || catchUp.digest) && <AwayDigest {...catchUp} members={world.members} onClose={catchUp.close} />}
    {question && <Ask question={question} onClose={() => setQuestion(null)} />}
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
      controls={
        <>
          <div className="pace" role="group" aria-label="時間の進み方">
            <button className={paused ? "on" : ""} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
              <Pause size={15} aria-hidden /> {paused ? "止めています" : "止める"}
            </button>
            {SPEEDS.map((s, i) => (
              <button
                key={s.label}
                className={!paused && i === speed ? "on" : ""}
                aria-pressed={!paused && i === speed}
                title={s.note}
                onClick={() => {
                  setSpeed(i);
                  setPaused(false);
                }}
              >
                {s.icon} {s.label}
              </button>
            ))}
          </div>
          <button onClick={saveNow}>
            <Save size={16} aria-hidden /> 保存
          </button>
          <Menu
            label={
              <>
                <MenuIcon size={16} aria-hidden /> メニュー
              </>
            }
            items={[
              { icon: <Smartphone size={18} aria-hidden />, label: lanUrl ? "スマホへの公開を止める" : "スマホで見る", note: lanUrl ? "スマホの画面は見られなくなります" : "同じ Wi-Fi のスマホから見守れます", onPick: toggleLan },
              { icon: <Download size={18} aria-hidden />, label: "家族を書き出す", note: "記録をファイルで受け取ります", onPick: () => downloadWorld(worldRef.current) },
              { icon: <Undo2 size={18} aria-hidden />, label: "ひとつ前の家族に戻す", note: "いまの家族と入れ替えます", onPick: askPrevious },
              { icon: <Sprout size={18} aria-hidden />, label: "新しい家族を始める", note: "家族も家も、おまかせで決まります", danger: true, onPick: askNewFamily },
            ]}
            foot={
              <>
                <span className={`voice ${model ? "live" : ""}`}>言葉: {model ?? "定型文（Qwen の準備ができると替わります）"}</span>
                <span>種: {world.seed}</span>
              </>
            }
          />
        </>
      }
      aside={
        lanUrl && (
          <section className="panel lan" aria-label="スマホで見る">
            <Smartphone size={20} aria-hidden />
            <p>
              同じ Wi-Fi のスマホで、この番地を開いてください。
              <code>{lanUrl}</code>
            </p>
            <button onClick={toggleLan}>止める</button>
          </section>
        )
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
  if (!world) return <Waiting>{error ?? "家族を呼んでいます…"}</Waiting>;
  return (
    <>
      {error && (
        <div className="link-warning" role="alert">
          <span>{error}最後に見えたのは {formatClock(world.minutes)} です。</span>
        </div>
      )}
      <WorldView world={world} />
    </>
  );
}

type Tab = "family" | "money" | "news" | "ancestors" | "god";

function WorldView({ world, hold, controls, aside, god }: { world: World; hold?: boolean; controls?: ReactNode; aside?: ReactNode; god?: GodActions }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("family");
  const selected = world.members.find((m) => m.id === selectedId) ?? null;
  const tabs: { id: Tab; label: string; icon: ReactNode; body: () => ReactNode }[] = [
    { id: "family", label: "家族", icon: <Users size={18} aria-hidden />, body: () => <FamilyList world={world} onSelect={setSelectedId} /> },
    { id: "money", label: "家計", icon: <Wallet size={18} aria-hidden />, body: () => <MoneyPanel world={world} /> },
    { id: "news", label: "ニュース", icon: <Newspaper size={18} aria-hidden />, body: () => <News world={world} /> },
    { id: "ancestors", label: "ご先祖さま", icon: <Flower2 size={18} aria-hidden />, body: () => <Ancestors world={world} /> },
  ];
  if (god) tabs.push({ id: "god", label: "神さま", icon: <Zap size={18} aria-hidden />, body: () => <GodPanel world={world} god={god} /> });

  return (
    <div className="app">
      <SpectacleLayer world={world} hold={hold} />
      <TopBar world={world}>{controls}</TopBar>
      <main className="main">
        <div className="stage">
          <div className="scene">
            <PixelHouse world={world} selectedId={selectedId} onSelect={(id) => setSelectedId((cur) => (id === cur ? null : id))} />
            <ChoiceBanner world={world} />
          </div>
          <TodayStrip world={world} />
        </div>

        <aside className="side">
          {aside}
          {selected ? (
            <MemberCard key={selected.id} member={selected} world={world} onSelect={setSelectedId} onClose={() => setSelectedId(null)} />
          ) : (
            <section className="panel tabbed">
              <div className="tabs" role="tablist" aria-label="家のこと">
                {tabs.map((t) => (
                  <button key={t.id} role="tab" aria-selected={tab === t.id} className={`${t.id}-tab ${tab === t.id ? "on" : ""}`} onClick={() => setTab(t.id)}>
                    {t.icon}
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="tab-body" key={tab}>
                {tabs.find((t) => t.id === tab)!.body()}
              </div>
            </section>
          )}
          <LogPanel world={world} />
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
