import { useEffect, useRef, useState, type ReactNode } from "react";
import { seasonOf } from "../sim/lifecycle";
import { ACTIONS, placeOf } from "../sim/world";
import { AREA_INFO, homeLabel } from "../sim/economy";
import { ROOM_LABEL, type ActionId, type AreaKind, type Member, type PlaceId, type RoomId, type World } from "../sim/types";
import { Avatar } from "./Avatar";


/** Where the sun is across the sky: rises at 5:00 on the left, sets at 19:00 on the right. */
function sunLeft(minutes: number): number {
  const hour = (minutes % 1440) / 60;
  return Math.min(92, Math.max(4, ((hour - 5) / 14) * 88 + 4));
}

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

/** Far-away scenery behind the town, by where the family lives. */
const BACKDROP: Record<AreaKind, ReactNode> = {
  都会: (
    <g className="bd">
      {[0, 40, 70, 120, 150, 200, 240, 290, 330, 380, 420, 470, 510, 560].map((x, i) => (
        <rect key={x} x={x} y={10 + ((i * 23) % 40)} width={30 + ((i * 7) % 20)} height={80} />
      ))}
    </g>
  ),
  郊外: <path className="bd" d="M0 80 V50 Q80 30 160 48 T320 40 T480 46 T600 38 V80 z" />,
  下町: (
    <g className="bd">
      <path d="M0 80 V56 L30 46 L60 56 L90 44 L120 56 L150 48 L180 56 L210 42 L240 56 L270 48 L300 56 L330 44 L360 56 L390 46 L420 56 L450 42 L480 56 L510 48 L540 56 L570 44 L600 56 V80 z" />
      <rect x="440" y="4" width="10" height="52" />
    </g>
  ),
  海辺の町: (
    <g className="bd">
      <rect x="0" y="40" width="600" height="40" className="sea" />
      <path d="M380 40 L420 18 L470 40 z" />
    </g>
  ),
  山あいの村: <path className="bd" d="M0 80 V60 L70 14 L130 50 L200 6 L290 56 L360 20 L430 54 L510 10 L600 52 V80 z" />,
};

/** Buildings for each place in town, drawn at the bottom of their area. */
const BUILDINGS: Record<PlaceId, ReactNode> = {
  school: (
    <g>
      <rect x="20" y="20" width="144" height="44" fill="#f1e6cf" />
      <rect x="72" y="4" width="40" height="22" fill="#f1e6cf" />
      <circle cx="92" cy="15" r="7" fill="#fff" />
      <path d="M92 10 v5 h4" stroke="#2a2522" strokeWidth="1.4" fill="none" />
      {[30, 52, 120, 142].map((x) => <rect key={x} x={x} y="30" width="14" height="12" className="win" />)}
      <rect x="84" y="40" width="16" height="24" fill="#8a5a2b" />
    </g>
  ),
  office: (
    <g>
      <rect x="40" y="0" width="70" height="64" fill="#9fb1c2" />
      <rect x="110" y="20" width="40" height="44" fill="#b9c6d3" />
      {[6, 18, 30, 42].map((y) => [48, 66, 84].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="12" height="8" className="win" />))}
      {[28, 40].map((y) => <rect key={y} x="118" y={y} width="24" height="7" className="win" />)}
    </g>
  ),
  shop: (
    <g>
      <rect x="14" y="24" width="156" height="40" fill="#f6efe2" />
      <path d="M10 24 h164 l-6 12 h-152 z" className="awning" />
      <rect x="24" y="40" width="40" height="24" className="win" />
      <rect x="120" y="40" width="40" height="24" className="win" />
      <rect x="80" y="40" width="24" height="24" fill="#8a5a2b" />
    </g>
  ),
  park: (
    <g>
      <rect x="0" y="54" width="184" height="10" fill="#9cc47a" />
      <circle cx="30" cy="30" r="20" fill="#5f9e4a" />
      <rect x="27" y="40" width="6" height="18" fill="#7a5230" />
      <circle cx="150" cy="34" r="16" fill="#6fae55" />
      <rect x="147" y="42" width="6" height="16" fill="#7a5230" />
      <rect x="76" y="46" width="34" height="4" fill="#8a5a2b" />
      <line x1="80" y1="50" x2="80" y2="58" stroke="#2a2522" strokeWidth="2" />
      <line x1="106" y1="50" x2="106" y2="58" stroke="#2a2522" strokeWidth="2" />
    </g>
  ),
  cafe: (
    <g>
      <path d="M30 30 L92 2 L154 30 z" fill="#c0563f" />
      <rect x="40" y="30" width="104" height="34" fill="#fbf4e6" />
      <rect x="56" y="38" width="20" height="16" className="win" />
      <rect x="108" y="38" width="20" height="16" className="win" />
      <rect x="84" y="42" width="16" height="22" fill="#8a5a2b" />
    </g>
  ),
  away: (
    <g>
      <rect x="0" y="54" width="184" height="4" fill="#555" />
      <rect x="16" y="24" width="150" height="30" rx="8" fill="#e8ecef" />
      <rect x="16" y="40" width="150" height="5" fill="var(--red)" />
      {[28, 58, 88, 118].map((x) => <rect key={x} x={x} y="28" width="22" height="10" className="win" />)}
      <circle cx="40" cy="56" r="5" fill="#333" />
      <circle cx="140" cy="56" r="5" fill="#333" />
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

/** Vertical bands in percent: the town along the top (under the sky), the road, then the home. */
export const TOWN_BAND = { y: 0, h: 34 };
export const ROAD_BAND = { y: 34, h: 4 };
export const HOME_TOP = 38;
const HOME_ROW_H = 31;

/** Layout in percent: the town on top, the home's own rooms below (they change with the home). */
export function areasFor(world: World): Partial<Record<AreaId, Area>> {
  const out: Partial<Record<AreaId, Area>> = {};
  const rows = [UPSTAIRS, DOWNSTAIRS].map((row) => row.filter((r) => world.home.rooms.includes(r)));
  rows.forEach((row, i) => {
    const total = row.reduce((sum, r) => sum + (r === "living" ? 2 : 1), 0);
    let x = 0;
    for (const r of row) {
      const w = (100 * (r === "living" ? 2 : 1)) / total;
      out[r] = { x, y: HOME_TOP + i * HOME_ROW_H, w, h: HOME_ROW_H };
      x += w;
    }
  });
  PLACES.forEach((p, i) => (out[p] = { x: (100 / 6) * i, y: TOWN_BAND.y, w: 100 / 6, h: TOWN_BAND.h }));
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
        {phase === "night" ? (
          <>
            {[8, 19, 33, 47, 61, 76, 88].map((x, i) => <span key={x} className="star" style={{ left: `${x}%`, top: `${20 + ((i * 37) % 50)}%` }} />)}
            <span className="moon" />
          </>
        ) : (
          <span className={`sun ${phase}`} style={{ left: `${sunLeft(world.minutes)}%` }} />
        )}
        {world.weather !== "晴れ" && world.weather !== "猛暑" && [10, 42, 70].map((x) => <span key={x} className="cloud" style={{ left: `${x}%` }} />)}
        {(world.weather === "晴れ" || world.weather === "猛暑") && <span className="cloud small" style={{ left: "62%" }} />}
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
            {room !== "garden" && <span className="window" aria-hidden />}
            {lit(room) && <span className="lamp" aria-hidden />}
            <svg className="furniture" viewBox="0 0 184 64" preserveAspectRatio="xMidYMax meet" aria-hidden>
              {FURNITURE[room]}
            </svg>
            {room === "garden" && <Weather weather={world.weather} />}
          </div>
        ))}
        <div className="road" style={{ top: "62%", height: "4%" }} aria-hidden />
        <svg className="backdrop" viewBox="0 0 600 80" preserveAspectRatio="none" style={{ top: "66%", height: "22%" }} aria-hidden>
          {BACKDROP[world.home.area]}
        </svg>
        {PLACES.map((place) => (
          <div key={place} className={`area town town-${place}`} style={boxStyle(areas[place]!)}>
            <div className="room-name">
              {PLACE_ICON[place]} {placeLabel(place)}
              {count(place) > 0 && <span className="count">{count(place)}</span>}
            </div>
            <svg className="building" viewBox="0 0 184 64" preserveAspectRatio="xMidYMax meet" aria-hidden>
              {place === "park" && world.home.area === "海辺の町" ? (
                <g>
                  <rect x="0" y="30" width="184" height="34" fill="#7fb7d9" />
                  <path d="M0 40 q12 -6 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" fill="none" stroke="#fff" strokeWidth="2" />
                  <rect x="0" y="54" width="184" height="10" fill="#ead9a8" />
                </g>
              ) : (
                BUILDINGS[place]
              )}
            </svg>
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
      className={`person ${m.action === "sleep" ? "asleep" : ""} ${m.action === "talk" ? "talking" : ""} ${selected ? "selected" : ""} ${walking ? "walking" : ""} ${m.role === "ロボット" ? "robot" : ""} act-${m.action}`}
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
