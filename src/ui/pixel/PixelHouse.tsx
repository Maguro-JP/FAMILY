import { useEffect, useRef, useState } from "react";
import { AREA_INFO } from "../../sim/economy";
import type { World } from "../../sim/types";
import { areasFor, layout, VIEW_H, VIEW_W } from "../layout";
import { FamilyScene } from "./scene";

const AREA_NAME: Record<string, string> = { bedroom: "寝室", kids: "子ども部屋", study: "書斎", living: "リビング", kitchen: "キッチン", garden: "庭", school: "学校", office: "職場", shop: "商店街", cafe: "友だちの家", away: "遠出" };

const across = (x: number) => `${(x / VIEW_W) * 100}%`;
const down = (y: number) => `${(y / VIEW_H) * 100}%`;

/** React wrapper around the PixiJS scene. The scene is created once and fed each new world. */
export function PixelHouse({ world, selectedId, onSelect }: { world: World; selectedId: string | null; onSelect: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<FamilyScene | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  /** How high each place in town reaches; empty until the first picture is there. */
  const [tops, setTops] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    const s = new FamilyScene(host.current!, (id) => select.current(id), setTops);
    scene.current = s;
    let cancelled = false;
    s.start().then(() => {
      if (cancelled) s.destroy();
    });
    return () => {
      cancelled = true;
      s.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.update(world, selectedId);
  }, [world, selectedId]);

  const counts = new Map<string, number>();
  for (const spot of layout(world).values()) counts.set(spot.area, (counts.get(spot.area) ?? 0) + 1);
  return (
    <section className={`pixel-house ${tops ? "painted" : ""}`} aria-label="家と町">
      <div className="pixel-host" ref={host} />
      {!tops && <p className="painting">家の明かりをつけています…</p>}
      {tops &&
        Object.entries(areasFor(world)).map(([id, a]) => {
          const r = a!;
          const inTown = id in tops;
          const here = counts.get(id) ?? 0;
          // In town the name stands over the roof, at home in the corner of the room.
          const at = inTown ? { left: across(r.x + r.w / 2), top: down(tops[id] - 2) } : { left: across(r.x), top: down(r.y) };
          return (
            <span key={id} className={`place ${inTown ? "in-town" : ""} ${here ? "busy" : ""}`} style={at}>
              {id === "park" ? AREA_INFO[world.home.area].park : AREA_NAME[id]}
              {here > 0 && <b>{here}</b>}
            </span>
          );
        })}
    </section>
  );
}
