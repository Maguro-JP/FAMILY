import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { generateWorld } from "../sim/family";
import { createRng, randomSeed } from "../sim/random";
import { ROOM_LABEL, type Member, type RoomId, type World } from "../sim/types";
import { checkLocalModel, createLocalGenerate, speak, writeDiary, type Generate } from "../sim/voice";
import { ACTIONS, formatClock, pushLog, tick, type WorldEvent } from "../sim/world";
import { archiveWorld, downloadWorld, loadPreviousWorld, loadWorld, saveWorld } from "./storage";

const ROOMS: RoomId[] = ["bedroom", "kids", "kitchen", "living", "garden", "outside"];

/** Each tick advances 1 simulated minute. The standard pace is 1 real second = 1 minute. */
const SPEEDS = [
  { label: "1秒=1分", ms: 1000 },
  { label: "早送り×10", ms: 100 },
];

const ROLE_ICON: Record<Member["role"], string> = {
  父: "父", 母: "母", 祖父: "爺", 祖母: "婆", 息子: "息", 娘: "娘", ロボット: "機", 犬: "犬", 猫: "猫",
};

export default function App() {
  const [world, setWorld] = useState<World>(() => loadWorld() ?? generateWorld(randomSeed()));
  const [speed, setSpeed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const rng = useMemo(() => createRng(randomSeed()), []);
  const worldRef = useRef(world);
  worldRef.current = world;
  const busy = useRef(false);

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
            .then((line) => applyLine(setWorld, speaker.id, listener.name, line))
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
    if (paused) return;
    const id = setInterval(() => {
      const result = tick(worldRef.current, rng, 1);
      setWorld(result.world);
      handleEvents(result.events);
    }, SPEEDS[speed].ms);
    return () => clearInterval(id);
  }, [paused, speed, rng, handleEvents]);

  useEffect(() => {
    const id = setTimeout(() => saveWorld(world), 1000);
    return () => clearTimeout(id);
  }, [world]);

  const startNewFamily = () => {
    if (!confirm("いまの家族は「ひとつ前の家族」として保存され、新しい家族が生まれます。よろしいですか？")) return;
    archiveWorld(world);
    setSelectedId(null);
    setWorld(generateWorld(randomSeed()));
  };

  const restorePrevious = () => {
    const previous = loadPreviousWorld();
    if (!previous) return alert("ひとつ前の家族はまだいません。");
    if (!confirm(`${previous.familyName}家に戻します。いまの家族とは入れ替わります（いまの家族が「ひとつ前」になります）。`)) return;
    archiveWorld(world);
    setWorld(previous);
  };

  const selected = world.members.find((m) => m.id === selectedId) ?? null;
  const logs = world.log.slice(-60).reverse();

  return (
    <div className="app">
      <header className="top">
        <h1>
          <span className="brand">AI FAMILY</span> {world.familyName}家
        </h1>
        <div className="clock">{formatClock(world.minutes)}</div>
        <div className="controls">
          <button onClick={() => setPaused((p) => !p)}>{paused ? "▶ 再開" : "❚❚ 一時停止"}</button>
          {SPEEDS.map((s, i) => (
            <button key={s.label} className={i === speed ? "on" : ""} onClick={() => setSpeed(i)}>
              {s.label}
            </button>
          ))}
        </div>
        <div className={`model ${model ? "live" : ""}`} title="Qwen の読み込みが終わると Qwen が言葉を書きます">
          {model ? `言葉: ${model}` : "言葉: 定型文（Qwen 未接続）"}
        </div>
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
                      className={`person ${m.action === "sleep" ? "asleep" : ""} ${m.id === selectedId ? "selected" : ""}`}
                      onClick={() => setSelectedId(m.id === selectedId ? null : m.id)}
                      title={`${m.name}：${ACTIONS[m.action].label}`}
                    >
                      {m.says && <span className="bubble">{m.says}</span>}
                      <span className="avatar">{ROLE_ICON[m.role]}</span>
                      <span className="name">{m.name}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </section>

        <aside className="side">
          {selected ? <MemberCard member={selected} /> : <FamilyList world={world} onSelect={setSelectedId} />}
          <div className="log">
            <h2>できごと</h2>
            <ul>
              {logs.map((e, i) => (
                <li key={`${e.at}-${i}`} className={`log-${e.kind}`}>
                  <time>{formatClock(e.at).split(" ")[1]}</time> {e.text}
                </li>
              ))}
            </ul>
          </div>
          <div className="manage">
            <button onClick={() => downloadWorld(world)}>家族を書き出す</button>
            <button onClick={restorePrevious}>ひとつ前の家族に戻す</button>
            <button className="danger" onClick={startNewFamily}>
              新しい家族（ランダム）
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}

function applyLine(setWorld: React.Dispatch<React.SetStateAction<World>>, speakerId: string, listenerName: string, line: string) {
  setWorld((w) => {
    const next = structuredClone(w);
    const speaker = next.members.find((m) => m.id === speakerId);
    if (!speaker) return w;
    if (speaker.action === "talk") speaker.says = line;
    pushLog(next, { at: next.minutes, memberId: speaker.id, text: `${speaker.name}→${listenerName}「${line}」`, kind: "talk" });
    return next;
  });
}

function withLog(world: World, entry: World["log"][number]): World {
  const next = structuredClone(world);
  pushLog(next, entry);
  return next;
}

function FamilyList({ world, onSelect }: { world: World; onSelect: (id: string) => void }) {
  return (
    <div className="card">
      <h2>家族（{world.members.length}人）</h2>
      <ul className="family">
        {world.members.map((m) => (
          <li key={m.id}>
            <button onClick={() => onSelect(m.id)}>
              <span className="avatar small">{ROLE_ICON[m.role]}</span>
              {m.name}（{m.role}・{m.age}歳）<span className="doing">{ACTIONS[m.action].label}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="seed">種: {world.seed}</p>
    </div>
  );
}

const NEED_LABEL = { hunger: "満腹", energy: "体力", fun: "楽しさ", social: "人恋しさ充足" } as const;
const TRAIT_LABEL = { sociable: "社交的", tidy: "几帳面", curious: "好奇心" } as const;

function MemberCard({ member }: { member: Member }) {
  return (
    <div className="card">
      <h2>
        <span className="avatar small">{ROLE_ICON[member.role]}</span>
        {member.name}（{member.role}・{member.age}歳）
      </h2>
      <p>
        いま: {ACTIONS[member.action].label}（{ROOM_LABEL[member.room]}）
      </p>
      <p>趣味: {member.hobby}</p>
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
