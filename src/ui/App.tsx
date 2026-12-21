import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateWorld, isPet, migrateWorld } from "../sim/family";
import { createRng, randomSeed } from "../sim/random";
import { ROOM_LABEL, type LogEntry, type Member, type RoomId, type World } from "../sim/types";
import { checkLocalModel, createLocalGenerate, speak, writeDiary, type Generate } from "../sim/voice";
import { ACTIONS, advance, formatClock, formatTime, MAX_CATCH_UP_MINUTES, pushLog, tick, type WorldEvent } from "../sim/world";
import { Avatar } from "./Avatar";
import { archiveWorld, downloadWorld, loadPreviousWorld, loadWorld, saveWorld } from "./storage";

const ROOMS: RoomId[] = ["bedroom", "kids", "kitchen", "living", "garden", "outside"];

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
  return viewerKey ? <Viewer viewKey={viewerKey} /> : <Host />;
}

function Host() {
  const [world, setWorld] = useState<World>(() => loadWorld() ?? generateWorld(randomSeed()));
  const [speed, setSpeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [model, setModel] = useState<string | null>(null);
  const [lanUrl, setLanUrl] = useState<string | null>(null);
  const rng = useMemo(() => createRng(randomSeed()), []);
  const worldRef = useRef(world);
  worldRef.current = world;
  const busy = useRef(false);
  const catchUp = useCatchUp(world, setWorld, rng);

  useEffect(() => {
    const check = () => checkLocalModel().then(setModel);
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  const generate: Generate | undefined = useMemo(() => (model ? createLocalGenerate() : undefined), [model]);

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
        } else {
          const writer = current.members.find((m) => m.id === event.memberId);
          if (!writer) continue;
          writeDiary(generate, current, writer).then((text) =>
            setWorld((w) => withLog(w, { at: w.minutes, memberId: writer.id, text: `【${writer.name}の日記】${text}`, kind: "diary" })),
          );
        }
      }
    },
    [generate, rng],
  );

  useEffect(() => {
    if (paused || catchUp.running) return;
    const id = setInterval(() => {
      const result = tick(worldRef.current, rng, 1);
      setWorld(result.world);
      handleEvents(result.events);
    }, SPEEDS[speed].ms);
    return () => clearInterval(id);
  }, [paused, speed, rng, handleEvents, catchUp.running]);

  // Save locally, and hand the latest state to the local server for watchers.
  useEffect(() => {
    if (catchUp.running) return; // keep the old savedAt until catching up is finished
    const id = setTimeout(() => {
      saveWorld(world);
      fetch("/api/world", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(world) }).catch(() => {});
    }, 1000);
    return () => clearTimeout(id);
  }, [world, catchUp.running]);

  const startNewFamily = () => {
    if (!confirm("いまの家族は「ひとつ前の家族」として保存され、新しい家族が生まれます。よろしいですか？")) return;
    archiveWorld(world);
    setWorld(generateWorld(randomSeed()));
  };

  const restorePrevious = () => {
    const previous = loadPreviousWorld();
    if (!previous) return alert("ひとつ前の家族はまだいません。");
    if (!confirm(`${previous.familyName}家に戻します。いまの家族とは入れ替わります（いまの家族が「ひとつ前」になります）。`)) return;
    archiveWorld(world);
    setWorld(previous);
  };

  const toggleLan = async () => {
    try {
      if (lanUrl) {
        await fetch("/api/lan/stop", { method: "POST" });
        setLanUrl(null);
        return;
      }
      const res = await fetch("/api/lan/start", { method: "POST" });
      const body = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? `status ${res.status}`);
      setLanUrl(body.url);
    } catch (error) {
      alert(`スマホ向けの公開を切り替えられませんでした: ${String(error)}`);
    }
  };

  return (
    <>
    <CatchUpPanel state={catchUp} />
    <WorldView
      world={world}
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
  close: () => void;
}

/**
 * When the app was closed for a while, the world moves on by the same amount
 * (1 real second = 1 minute), fast-forwarded in small chunks so the window stays responsive.
 */
function useCatchUp(initial: World, setWorld: (w: World) => void, rng: ReturnType<typeof createRng>): CatchUpState {
  const [awayMinutes] = useState(() => {
    if (!initial.savedAt) return 0;
    const seconds = Math.floor((Date.now() - initial.savedAt) / 1000); // 1 real second = 1 minute
    return seconds >= 120 ? Math.min(seconds, MAX_CATCH_UP_MINUTES) : 0;
  });
  const [running, setRunning] = useState(awayMinutes > 0);
  const [progress, setProgress] = useState(0);
  const [digest, setDigest] = useState<LogEntry[] | null>(null);

  useEffect(() => {
    if (awayMinutes === 0) return;
    let cancelled = false;
    let current = initial;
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
        setWorld(current);
        // Keep a year heading only when something happened in that year.
        setDigest(collected.filter((e, i) => !e.text.includes("春が来ました") || (collected[i + 1] && !collected[i + 1].text.includes("春が来ました"))));
        setRunning(false);
      }
    };
    setTimeout(step, 0);
    return () => {
      cancelled = true;
    };
    // Runs once on start-up only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { running, progress, awayMinutes, digest, close: () => setDigest(null) };
}

function describeAway(minutes: number): string {
  const days = Math.floor(minutes / 1440);
  const years = Math.floor(days / 4);
  if (years > 0) return `${years}年と${days % 4}季節`;
  if (days > 0) return `${days}季節と${Math.floor((minutes % 1440) / 60)}時間`;
  return `${Math.floor(minutes / 60)}時間${minutes % 60}分`;
}

function CatchUpPanel({ state }: { state: CatchUpState }) {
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
            {state.digest!.length === 0 ? (
              <p>大きなできごとはありませんでした。いつもどおりの毎日でした。</p>
            ) : (
              <ul>
                {state.digest!.map((e, i) => (
                  <li key={i} className={e.text.includes("春が来ました") ? "year" : ""}>
                    {e.text.includes("春が来ました") ? e.text : `${formatClock(e.at)}　${e.text}`}
                  </li>
                ))}
              </ul>
            )}
            <button onClick={state.close}>見守りに戻る</button>
          </>
        )}
      </div>
    </div>
  );
}

function Viewer({ viewKey }: { viewKey: string }) {
  const [world, setWorld] = useState<World | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const load = () =>
      fetch(`/api/world?k=${encodeURIComponent(viewKey)}`)
        .then(async (r) => {
          if (r.status === 204) throw new Error("PC 側で家族がまだ動いていません。");
          if (!r.ok) throw new Error("見られませんでした。PC の画面に出た番地を開き直してください。");
          const w = migrateWorld(await r.json());
          if (w) setWorld(w);
          setError(null);
        })
        .catch((e: Error) => setError(e.message));
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, [viewKey]);
  if (!world) return <p className="viewer-wait">{error ?? "読み込んでいます…"}</p>;
  return <WorldView world={world} header={<div className="model">見守り表示{error ? `（${error}）` : ""}</div>} />;
}

function WorldView({ world, header, footer }: { world: World; header?: ReactNode; footer?: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"family" | "ancestors">("family");
  const selected = world.members.find((m) => m.id === selectedId) ?? null;
  const logs = world.log.slice(-60).reverse();
  const generation = Math.max(1, ...world.members.filter((m) => !isPet(m) && m.role !== "ロボット").map((m) => m.generation));

  return (
    <div className="app">
      <header className="top">
        <h1>
          <span className="brand">AI FAMILY</span> {world.familyName}家 <small>{generation}代目</small>
        </h1>
        <div className="clock">{formatClock(world.minutes)}</div>
        {header}
      </header>

      <main className="main">
        <section className="house" aria-label="家の見取り図">
          {ROOMS.map((room) => (
            <div key={room} className={`room room-${room}`}>
              <div className="room-name">{ROOM_LABEL[room]}</div>
              <div className="room-people">
                {world.members
                  .filter((m) => m.room === room)
                  .map((m) => (
                    <button
                      key={m.id}
                      className={`person ${m.action === "sleep" ? "asleep" : ""} ${m.action === "talk" ? "talking" : ""} ${m.id === selectedId ? "selected" : ""}`}
                      onClick={() => setSelectedId(m.id === selectedId ? null : m.id)}
                      title={`${m.name}：${ACTIONS[m.action].label}`}
                    >
                      {m.says && <span className="bubble">{m.says}</span>}
                      <Avatar member={m} />
                      <span className="name">{m.name}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </section>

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
              </div>
              {tab === "family" ? <FamilyList world={world} onSelect={setSelectedId} /> : <Ancestors world={world} />}
            </div>
          )}
          <div className="log">
            <h2>できごと</h2>
            <ul>
              {logs.map((e, i) => (
                <li key={`${e.at}-${i}`} className={`log-${e.kind}`}>
                  <time>{formatTime(e.at)}</time> {e.text}
                </li>
              ))}
            </ul>
          </div>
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
              <Avatar member={m} size={30} />
              <span>
                {m.name}（{m.role}・{m.age}歳）
                <span className="doing">{ACTIONS[m.action].label}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="seed">種: {world.seed}</p>
    </>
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
        <Avatar member={member} size={84} />
        <div>
          <h2>
            {member.name}（{member.role}・{member.age}歳）
          </h2>
          <p>
            いま: {ACTIONS[member.action].label}（{ROOM_LABEL[member.room]}）
          </p>
          <p>趣味: {member.hobby}</p>
          {member.parentIds.length > 0 && <p>親: {member.parentIds.map(nameOf).join("・")}</p>}
          {spouse && <p>配偶者: {spouse}</p>}
          {children.length > 0 && <p>子: {children.map((c) => c.name).join("・")}</p>}
        </div>
      </div>
      {(Object.keys(NEED_LABEL) as (keyof typeof NEED_LABEL)[]).map((k) => (
        <Bar key={k} label={NEED_LABEL[k]} value={member.needs[k]} />
      ))}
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

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="bar">
      <span>{label}</span>
      <div className="track">
        <div className={`fill ${value < 25 ? "low" : ""}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
