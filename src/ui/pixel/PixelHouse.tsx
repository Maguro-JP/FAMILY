import { useEffect, useRef } from "react";
import { AREA_INFO, homeLabel } from "../../sim/economy";
import { areasFor, layout } from "../layout";
import { toPx, VIEW_H, VIEW_W } from "./scenery";

const AREA_NAME: Record<string, string> = { bedroom: "寝室", kids: "子ども部屋", study: "書斎", living: "リビング", kitchen: "キッチン", garden: "庭", school: "学校", office: "職場", shop: "商店街", cafe: "友だちの家", away: "遠出" };
import { seasonOf } from "../../sim/lifecycle";
import type { World } from "../../sim/types";
import { FamilyScene } from "./scene";

/** React wrapper around the PixiJS scene. The scene is created once and fed each new world. */
export function PixelHouse({ world, selectedId, onSelect }: { world: World; selectedId: string | null; onSelect: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<FamilyScene | null>(null);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    const s = new FamilyScene(host.current!, (id) => select.current(id));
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
    <section className="pixel-house" aria-label="家と町の見取り図">
      <div className="pixel-host" ref={host} />
      {Object.entries(areasFor(world)).map(([id, a]) => {
        const r = toPx(a!);
        return (
          <span key={id} className={`area-label ${["school", "office", "shop", "park", "cafe", "away"].includes(id) ? "town" : ""}`} style={{ left: `${(r.x / VIEW_W) * 100}%`, top: `${(r.y / VIEW_H) * 100}%` }}>
            {AREA_NAME[id] ?? (id === "park" ? AREA_INFO[world.home.area].park : id)}
            {counts.get(id) ? <b>{counts.get(id)}</b> : null}
          </span>
        );
      })}
      <span className="pixel-tag home">{homeLabel(world.home)}</span>
      <span className="pixel-tag season">{seasonOf(world.minutes)}</span>
    </section>
  );
}
