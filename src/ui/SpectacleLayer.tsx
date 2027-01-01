import { useEffect, useRef, useState } from "react";
import { seasonOf } from "../sim/lifecycle";
import { spectacleOf, type Spectacle } from "../sim/spectacle";
import type { LogEntry, Member, World } from "../sim/types";
import { MomentIcon } from "./icons";
import { dayPhase } from "./layout";
import { MOMENT_H, MOMENT_SHARP, MOMENT_SECONDS, MOMENT_W, paintMoment, STILL_AT, type Moment } from "./pixel/moments";

/** Moments that belong to the whole household; the others star the people they name. */
const EVERYONE: Spectacle["kind"][] = ["newYear", "quake", "move"];

type Scene = Spectacle & Moment & { note?: string };

function keyOf(e: LogEntry): string {
  return `${e.at}|${e.text}`;
}

/** Who appears: the people named first, in the order they are named, then the rest of the family. */
function castFor(s: Spectacle, now: Member[], before: Member[]): Member[] {
  const gone = s.kind === "death" ? before.filter((m) => !now.some((n) => n.id === m.id)) : [];
  const named = [...gone, ...now].filter((m) => s.text.includes(m.name)).sort((a, b) => s.text.indexOf(a.name) - s.text.indexOf(b.name));
  if (EVERYONE.includes(s.kind)) return now;
  const others = now.filter((m) => !named.includes(m));
  return [...named, ...others];
}

/** A line of our own under the record, for the moments that call for one. */
function noteFor(s: Spectacle, now: Member[]): string | undefined {
  if (s.kind === "death" && now.length > 0) return "家族みんなで見送りました。";
  if (s.kind === "birth") return `家族がひとり増えました。`;
  return undefined;
}

/**
 * Plays a short scene for big moments (birth, death, wedding...), acted by the family itself.
 * Only entries that happen while watching are played. What is there at the start, and what comes
 * during a hold (the away digest is up), counts as seen.
 */
export function SpectacleLayer({ world, hold = false }: { world: World; hold?: boolean }) {
  const seen = useRef(new Set(world.log.map(keyOf)));
  const before = useRef(world.members);
  const [queue, setQueue] = useState<Scene[]>([]);

  useEffect(() => {
    const fresh = (hold ? [] : world.log)
      .filter((e) => !seen.current.has(keyOf(e)))
      .map(spectacleOf)
      .filter((s): s is Spectacle => !!s)
      .map((s) => {
        const cast = castFor(s, world.members, before.current);
        return { ...s, cast, note: noteFor(s, world.members), season: seasonOf(world.minutes), area: world.home.area, homeKind: world.home.kind, phase: dayPhase(world.minutes), weather: world.weather };
      });
    seen.current = new Set(world.log.map(keyOf));
    before.current = world.members;
    if (fresh.length) setQueue((q) => [...q, ...fresh].slice(-5));
  }, [world, hold]);

  const current = queue[0];
  const next = () => setQueue((q) => q.slice(1));
  useEffect(() => {
    if (!current) return;
    const next = () => setQueue((q) => q.slice(1));
    const timer = setTimeout(next, MOMENT_SECONDS[current.kind] * 1000);
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if (e.key !== "Escape" && (e.key !== " " || typing)) return;
      e.preventDefault(); // Space would also press the button that has the focus
      next();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [current]);

  if (!current) return null;
  return (
    // The key gives each scene a new element: a reused one would stay faded out from the scene before.
    <div key={`${current.at}|${current.text}`} className={`spectacle spectacle-${current.kind}`} style={{ animationDuration: `${MOMENT_SECONDS[current.kind]}s` }} onClick={next} role="alert">
      <div className="spectacle-card">
        <Stage scene={current} />
        <div className="spectacle-words">
          <h2>
            <MomentIcon kind={current.kind} size={18} /> {current.title}
          </h2>
          <p>{current.text}</p>
          {current.note && <p className="spectacle-note">{current.note}</p>}
          <small>押すと閉じます{queue.length > 1 && `（あと ${queue.length - 1}件）`}</small>
        </div>
      </div>
    </div>
  );
}

function Stage({ scene }: { scene: Scene }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    // Reduced motion: one still picture, taken after any shaking has stopped.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return paintMoment(ctx, scene, STILL_AT);
    const start = performance.now();
    let frame = 0;
    let last = -1;
    const loop = (now: number) => {
      const tick = Math.floor((now - start) / 66); // about 15 pictures a second suits pixel art
      if (tick !== last) paintMoment(ctx, scene, Math.max(0, now - start) / 1000);
      last = tick;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  return <canvas ref={canvas} className="spectacle-stage" width={MOMENT_W * MOMENT_SHARP} height={MOMENT_H * MOMENT_SHARP} aria-hidden />;
}
