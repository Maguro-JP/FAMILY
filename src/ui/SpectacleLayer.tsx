import { useEffect, useRef, useState } from "react";
import { spectacleOf, type Spectacle } from "../sim/spectacle";
import type { LogEntry, World } from "../sim/types";

const ICON: Record<Spectacle["kind"], string> = {
  birth: "👶", death: "🕯️", wedding: "💍", newYear: "🌸", quake: "⚠️", birthday: "🎂", move: "🏡", career: "💼", fortune: "🎉",
};
const SHOW_MS = 5000;

function keyOf(e: LogEntry): string {
  return `${e.at}|${e.text}`;
}

/**
 * Plays a short full-screen scene for big moments (birth, death, wedding...).
 * Only entries that happen while watching are played; the away digest covers the rest.
 */
export function SpectacleLayer({ world }: { world: World }) {
  // Entries already on screen when watching starts are not replayed (the away digest covers them).
  const seen = useRef(new Set(world.log.map(keyOf)));
  const [queue, setQueue] = useState<Spectacle[]>([]);

  useEffect(() => {
    const fresh = world.log.filter((e) => !seen.current.has(keyOf(e))).map(spectacleOf).filter((s): s is Spectacle => !!s);
    seen.current = new Set(world.log.map(keyOf));
    if (fresh.length) setQueue((q) => [...q, ...fresh].slice(-5));
  }, [world]);

  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS);
    return () => clearTimeout(timer);
  }, [current]);

  if (!current) return null;
  return (
    <div className={`spectacle spectacle-${current.kind}`} onClick={() => setQueue((q) => q.slice(1))} role="alert">
      <div className="spectacle-particles" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * 0.35}s` }} />)}
      </div>
      <div className="spectacle-card">
        <div className="spectacle-icon">{ICON[current.kind]}</div>
        <div className="spectacle-title">{current.title}</div>
        <p>{current.text}</p>
        <small>クリックで閉じる</small>
      </div>
    </div>
  );
}
