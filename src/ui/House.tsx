import { useEffect, useRef, useState, type ReactNode } from "react";
import { seasonOf } from "../sim/lifecycle";
import { ACTIONS, placeOf } from "../sim/world";
import { AREA_INFO, homeLabel } from "../sim/economy";
import { ROOM_LABEL, type ActionId, type Member, type PlaceId, type RoomId, type World } from "../sim/types";
import { Avatar } from "./Avatar";


/** Part of the day, used for light and sky colours. */
export function dayPhase(minutes: number): "dawn" | "day" | "dusk" | "night" {
  const hour = Math.floor((minutes % 1440) / 60);
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

/** Simple line-art furniture so empty rooms still read as a home. */
const FURNITURE: Record<RoomId, ReactNode> = {
  bedroom: (
    <g>
      <rect x="6" y="38" width="70" height="22" rx="3" className="f-fill" />
      <rect x="6" y="30" width="18" height="12" rx="3" className="f-soft" />
      <rect x="150" y="20" width="26" height="40" className="f-fill" />
      <line x1="163" y1="20" x2="163" y2="60" />
    </g>
  ),
  kids: (
    <g>
      <rect x="6" y="34" width="44" height="4" className="f-fill" />
      <line x1="10" y1="38" x2="10" y2="60" />
      <line x1="46" y1="38" x2="46" y2="60" />
      <rect x="150" y="10" width="28" height="50" className="f-fill" />
      <line x1="150" y1="27" x2="178" y2="27" />
      <line x1="150" y1="44" x2="178" y2="44" />
      <circle cx="120" cy="54" r="6" className="f-accent" />
    </g>
  ),
  kitchen: (
    <g>
      <rect x="6" y="30" width="60" height="30" className="f-fill" />
      <circle cx="22" cy="30" r="4" className="f-accent" />
      <circle cx="44" cy="30" r="4" className="f-accent" />
      <rect x="150" y="6" width="28" height="54" rx="2" className="f-fill" />
      <line x1="150" y1="26" x2="178" y2="26" />
    </g>
  ),
  living: (
    <g>
      <rect x="6" y="40" width="64" height="20" rx="4" className="f-soft" />
      <rect x="6" y="32" width="64" height="10" rx="4" className="f-fill" />
      <rect x="140" y="22" width="38" height="26" rx="2" className="f-screen" />
      <line x1="159" y1="48" x2="159" y2="60" />
    </g>
  ),
  study: (
    <g>
      <rect x="6" y="30" width="52" height="5" className="f-fill" />
      <line x1="12" y1="35" x2="12" y2="60" />
      <line x1="52" y1="35" x2="52" y2="60" />
      <rect x="20" y="18" width="20" height="12" className="f-screen" />
      <rect x="140" y="6" width="38" height="54" className="f-fill" />
      <line x1="140" y1="24" x2="178" y2="24" />
      <line x1="140" y1="42" x2="178" y2="42" />
    </g>
  ),
  garden: (
    <g>
      <path d="M10 60 Q22 20 34 60" className="f-leaf" />
      <circle cx="160" cy="30" r="16" className="f-leaf" />
      <line x1="160" y1="46" x2="160" y2="60" />
      <circle cx="96" cy="56" r="3" className="f-accent" />
      <circle cx="108" cy="54" r="3" className="f-accent" />
    </g>
  ),
  outside: (
    <g>
      <line x1="0" y1="58" x2="184" y2="58" strokeDasharray="8 6" />
      <rect x="150" y="18" width="26" height="40" className="f-fill" />
      <path d="M146 20 L163 6 L180 20" className="f-fill" />
    </g>
  ),
};

function Weather({ weather }: { weather: World["weather"] }) {
  if (weather !== "雨" && weather !== "雪" && weather !== "台風") return null;
  const kind = weather === "雪" ? "snow" : "rain";
  return (
    <div className={`weather-fx ${kind} ${weather === "台風" ? "storm" : ""}`} aria-hidden>
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${((i * 7) % 10) / 10}s` }} />
      ))}
    </div>
  );
}

type Area = { x: number; y: number; w: number; h: number };
type HomeRoom = Exclude<RoomId, "outside">;
type AreaId = HomeRoom | PlaceId;

const UPSTAIRS: HomeRoom[] = ["bedroom", "kids", "study"];
const DOWNSTAIRS: HomeRoom[] = ["living", "kitchen", "garden"];
const PLACES: PlaceId[] = ["school", "office", "shop", "park", "cafe", "away"];

/** Layout in percent: the home's own rooms on top (they change with the home), the town below. */
export function areasFor(world: World): Partial<Record<AreaId, Area>> {
  const out: Partial<Record<AreaId, Area>> = {};
  const rows = [UPSTAIRS, DOWNSTAIRS].map((row) => row.filter((r) => world.home.rooms.includes(r)));
  rows.forEach((row, i) => {
    const total = row.reduce((sum, r) => sum + (r === "living" ? 2 : 1), 0);
    let x = 0;
    for (const r of row) {
      const w = (100 * (r === "living" ? 2 : 1)) / total;
      out[r] = { x, y: i * 31, w, h: 31 };
      x += w;
    }
  });
  PLACES.forEach((p, i) => (out[p] = { x: (100 / 6) * i, y: 66, w: 100 / 6, h: 34 }));
  return out;
}

const PLACE_LABEL: Record<PlaceId, string> = { school: "学校", office: "職場", shop: "商店街", park: "公園", cafe: "友だちの家", away: "遠出" };
const PLACE_ICON: Record<PlaceId, string> = { school: "🏫", office: "🏢", shop: "🏪", park: "🌳", cafe: "🏠", away: "🚃" };

/** Where in a room each action happens (0..1 across the room), so people walk to the bed, table or TV. */
const SPOT: Partial<Record<ActionId, number>> = { sleep: 0.2, rest: 0.2, eat: 0.3, cook: 0.15, tv: 0.75, hobby: 0.45, garden: 0.35 };
const WANDERS: ActionId[] = ["idle", "clean", "play", "walk", "talk"];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

/** Position of each member on the map, in percent of the map box. */
export function layout(world: World): Map<string, { x: number; y: number; area: AreaId }> {
  const areas = areasFor(world);
  const out = new Map<string, { x: number; y: number; area: AreaId }>();
  const groups = new Map<AreaId, Member[]>();
  for (const m of world.members) {
    const room = m.room as HomeRoom;
    const area: AreaId = placeOf(m) ?? (areas[room] ? room : "living");
    groups.set(area, [...(groups.get(area) ?? []), m]);
  }
  for (const [area, people] of groups) {
    const box = areas[area]!;
    people.forEach((m, i) => {
      const slot = people.length > 1 ? (i - (people.length - 1) / 2) * 0.16 : 0;
      // Wandering actions drift every few minutes, so the family keeps moving around.
      const drift = WANDERS.includes(m.action) ? (hash(`${m.id}:${Math.floor(world.minutes / 4)}`) - 0.5) * 0.5 : 0;
      const base = SPOT[m.action] ?? 0.5;
      const frac = Math.min(0.9, Math.max(0.1, base + slot + drift));
      out.set(m.id, { x: box.x + box.w * frac, y: box.y + box.h * 0.94, area });
    });
  }
  return out;
}

export function House({ world, selectedId, onSelect }: { world: World; selectedId: string | null; onSelect: (id: string) => void }) {
  const phase = dayPhase(world.minutes);
  const season = seasonOf(world.minutes);
  const spots = layout(world);
  const areas = areasFor(world);
  const homeRooms = [...UPSTAIRS, ...DOWNSTAIRS].filter((r) => areas[r]);
  const placeLabel = (p: PlaceId) => (p === "park" ? AREA_INFO[world.home.area].park : PLACE_LABEL[p]);
  const count = (area: AreaId) => [...spots.values()].filter((s) => s.area === area).length;
  const lit = (room: RoomId) => phase === "night" && world.members.some((m) => m.room === room && m.action !== "sleep");
  return (
    <section className={`house phase-${phase} weather-${world.weather}`} data-season={season} aria-label="家と町の見取り図">
      <div className="sky" aria-hidden>
        <span className={`sun ${phase}`} />
        <span className="home-tag">{homeLabel(world.home)}</span>
        <span className="season-tag">{season}</span>
      </div>
      <div className="map">
        {homeRooms.map((room) => (
          <div key={room} className={`area room room-${room} ${lit(room) ? "lit" : ""}`} style={boxStyle(areas[room]!)}>
            <div className="room-name">
              {ROOM_LABEL[room]}
              {count(room) > 0 && <span className="count">{count(room)}</span>}
            </div>
            <svg className="furniture" viewBox="0 0 184 64" preserveAspectRatio="xMidYMax meet" aria-hidden>
              {FURNITURE[room]}
            </svg>
            {room === "garden" && <Weather weather={world.weather} />}
          </div>
        ))}
        <div className="road" style={{ top: "62%", height: "4%" }} aria-hidden />
        {PLACES.map((place) => (
          <div key={place} className={`area town town-${place}`} style={boxStyle(areas[place]!)}>
            <div className="room-name">
              {PLACE_ICON[place]} {placeLabel(place)}
              {count(place) > 0 && <span className="count">{count(place)}</span>}
            </div>
            <Weather weather={world.weather} />
          </div>
        ))}
        {world.members.map((m) => {
          const at = spots.get(m.id)!;
          return <Person key={m.id} member={m} x={at.x} y={at.y} outside={!!placeOf(m)} selected={m.id === selectedId} onSelect={onSelect} />;
        })}
      </div>
    </section>
  );
}

function boxStyle(a: Area) {
  return { left: `${a.x}%`, top: `${a.y}%`, width: `${a.w}%`, height: `${a.h}%` };
}

function Person({ member: m, x, y, outside, selected, onSelect }: { member: Member; x: number; y: number; outside: boolean; selected: boolean; onSelect: (id: string) => void }) {
  const last = useRef({ x, y });
  const [walking, setWalking] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1);
  useEffect(() => {
    const dx = x - last.current.x;
    const moved = Math.abs(dx) > 0.5 || Math.abs(y - last.current.y) > 0.5;
    last.current = { x, y };
    if (!moved) return;
    if (Math.abs(dx) > 0.5) setFacing(dx < 0 ? -1 : 1);
    setWalking(true);
    const t = setTimeout(() => setWalking(false), WALK_MS);
    return () => clearTimeout(t);
  }, [x, y]);
  const latestThought = m.thoughts[m.thoughts.length - 1];
  const size = outside ? 40 : m.age < 6 || m.role === "犬" || m.role === "猫" ? 46 : 58;
  return (
    <button
      className={`person ${m.action === "sleep" ? "asleep" : ""} ${m.action === "talk" ? "talking" : ""} ${selected ? "selected" : ""} ${walking ? "walking" : ""} act-${m.action}`}
      style={{ left: `${x}%`, top: `${y}%`, ["--face" as string]: facing }}
      onClick={() => onSelect(m.id)}
      title={`${m.name}：${ACTIONS[m.action].label}`}
    >
      {m.says ? <span className="bubble">{m.says}</span> : selected && latestThought ? <span className="bubble thought">{latestThought.text}</span> : null}
      <span className="body">
        <Avatar member={m} size={size} />
      </span>
      <span className="name">{m.name}</span>
    </button>
  );
}

const WALK_MS = 1800;
