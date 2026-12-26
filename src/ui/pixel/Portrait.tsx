import { useEffect, useRef } from "react";
import type { Member } from "../../sim/types";
import { densityOf, heightOf, widthOf } from "./art";
import { framesFor } from "./characters";

/** Tile colours behind a portrait, by what the person is doing. */
function backdropFor(m: Member): [string, string] {
  if (m.action === "sleep" || m.action === "rest") return ["#3a4270", "#2c3358"];
  if (m.room === "outside") return ["#9fd3f0", "#a9bf78"];
  if (m.room === "garden") return ["#bfe0f2", "#8fbf6a"];
  if (m.room === "kitchen") return ["#f7f3ea", "#c9dcd8"];
  return ["#f6ecd8", "#c99d6b"];
}

/**
 * A family member as a tile: the same picture that walks around the house, drawn at twice the size it
 * takes on the page so it stays sharp on dense screens. `head` shows the face only, for lists.
 */
export function Portrait({ member: m, crop, scale }: { member: Member; crop: "head" | "body"; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pet = m.role === "犬" || m.role === "猫";
  const w = crop === "head" ? 20 : 26;
  const h = crop === "head" ? 18 : 32;
  const sharp = scale * 2;
  const latest = useRef(m);
  latest.current = m;

  useEffect(() => {
    const draw = (blink: boolean, tick: number) => {
      const member = latest.current;
      const ctx = canvas.current!.getContext("2d")!;
      const frames = framesFor(member);
      const asleep = member.action === "sleep";
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      ctx.imageSmoothingQuality = "high";
      const [wall, floor] = backdropFor(member);
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, w, h);
      const talking = member.action === "talk" && member.says;
      const img = asleep && crop === "body" ? frames.sleep[tick % 2] : talking ? frames.talk[tick % 2] : frames.front[blink || asleep ? 1 : 0];
      // Lists show the top of a person, but the whole of a small pet or robot head.
      const y = crop === "head" ? (pet ? h - heightOf(img) - 1 : Math.min(0, h - heightOf(img))) : h - heightOf(img) - 3;
      if (crop === "body") {
        ctx.fillStyle = floor;
        ctx.fillRect(0, h - 9, w, 9);
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        if (!asleep) ctx.fillRect(Math.round(w / 2) - 7, h - 4, 14, 2);
      }
      const top = crop === "head" && !pet ? headTop(img) : 0;
      ctx.drawImage(img, (w - widthOf(img)) / 2, crop === "head" && !pet ? 2 - top : y, widthOf(img), heightOf(img));
    };
    draw(false, 0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let tick = 0;
    const id = setInterval(() => draw(++tick % 9 === 0, tick), 330);
    return () => clearInterval(id);
  }, [crop, pet, w, h, sharp, m.id]);

  return <canvas ref={canvas} className={`portrait portrait-${crop}`} width={w * sharp} height={h * sharp} style={{ width: w * scale, height: h * scale }} aria-hidden />;
}

const tops = new WeakMap<HTMLCanvasElement, number>();
/** How far down, in scene pixels, is the first row with a visible pixel, so tall and flat hair both sit neatly in the tile. */
function headTop(img: HTMLCanvasElement): number {
  const known = tops.get(img);
  if (known !== undefined) return known;
  const { data } = img.getContext("2d")!.getImageData(0, 0, img.width, img.height);
  const first = data.findIndex((v, i) => i % 4 === 3 && v > 0);
  const top = first < 0 ? 0 : Math.floor(first / 4 / img.width) / densityOf(img);
  tops.set(img, top);
  return top;
}
