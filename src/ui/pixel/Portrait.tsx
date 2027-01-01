import { useEffect, useRef } from "react";
import type { Member } from "../../sim/types";
import { densityOf, heightOf, widthOf } from "./art";
import { framesFor } from "./characters";

/** Each person keeps one soft colour behind the face, so they are easy to pick out in the lists. */
const TINTS = ["#f3b183", "#8fc1c9", "#e99a93", "#b3c17c", "#b9a3d6", "#f0cf7f", "#93b4e0", "#dba9c0"];
export function tintOf(id: string): string {
  return TINTS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
}

/** The part of the picture a face tile shows, in scene pixels: from the top of the hair down to the chest. */
interface Crop {
  x: number;
  y: number;
  side: number;
}
const crops = new WeakMap<HTMLCanvasElement, Crop>();
function faceCrop(img: HTMLCanvasElement, pet: boolean): Crop {
  const known = crops.get(img);
  if (known) return known;
  const top = headTop(img);
  const tall = heightOf(img) - top;
  // Small children have a large head for their height, so a little less is left out.
  const side = pet ? Math.max(tall, widthOf(img)) + 2 : Math.max(14, Math.min(19.5, 8 + tall * 0.37));
  const crop = { x: (widthOf(img) - side) / 2, y: pet ? heightOf(img) + 1 - side : top - 1.2, side };
  crops.set(img, crop);
  return crop;
}

function paintFace(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, pet: boolean, px: number): void {
  const { x, y, side } = faceCrop(img, pet);
  const k = px / side;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, px, px);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, -x * k, -y * k, widthOf(img) * k, heightOf(img) * k);
}

const isPet = (m: Member) => m.role === "犬" || m.role === "猫";

/**
 * A family member as a picture of their own, the same one that walks around the house, blinking and talking.
 * `head` is a tile for lists, `body` the whole person standing. Drawn at twice its size so it stays sharp.
 */
export function Portrait({ member: m, crop, size }: { member: Member; crop: "head" | "body"; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(m);
  latest.current = m;
  const px = size * 2;
  const wide = crop === "head" ? px : Math.round(px * 0.8);

  useEffect(() => {
    const draw = (blink: boolean, tick: number) => {
      const member = latest.current;
      const ctx = canvas.current!.getContext("2d")!;
      const frames = framesFor(member);
      const asleep = member.action === "sleep";
      const talking = member.action === "talk" && member.says;
      const img = talking ? frames.talk[tick % 2] : frames.front[blink || asleep ? 1 : 0];
      if (crop === "head") return paintFace(ctx, img, isPet(member), px);
      const k = Math.min(px / 34, (px * 0.94) / heightOf(img), (wide * 0.96) / widthOf(img));
      const [w, h] = [widthOf(img) * k, heightOf(img) * k];
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, wide, px);
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "rgba(20, 14, 10, 0.24)";
      ctx.beginPath();
      ctx.ellipse(wide / 2, px * 0.965, w * 0.36, px * 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, (wide - w) / 2, px * 0.97 - h, w, h);
    };
    draw(false, 0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let tick = 0;
    const id = setInterval(() => draw(++tick % 9 === 0, tick), 330);
    return () => clearInterval(id);
  }, [crop, px, wide, m.id]);

  return <canvas ref={canvas} className={`portrait portrait-${crop}`} width={wide} height={px} style={{ width: wide / 2, height: size, backgroundColor: tintOf(m.id) }} aria-hidden />;
}

const FACE_PX = 72;
const faces = new WeakMap<HTMLCanvasElement, string>();
/** A still face for places with many of them, such as the log: one shared picture for each look. */
export function Face({ member, size }: { member: Member; size: number }) {
  const img = framesFor(member).front[0];
  let src = faces.get(img);
  if (!src) {
    const c = document.createElement("canvas");
    c.width = c.height = FACE_PX;
    paintFace(c.getContext("2d")!, img, isPet(member), FACE_PX);
    src = c.toDataURL();
    faces.set(img, src);
  }
  return <img className="face" src={src} alt="" width={size} height={size} style={{ backgroundColor: tintOf(member.id) }} />;
}

/** How far down, in scene pixels, is the first row with a visible pixel: tall and flat hair then both sit neatly in the tile. */
function headTop(img: HTMLCanvasElement): number {
  const { data } = img.getContext("2d")!.getImageData(0, 0, img.width, img.height);
  const first = data.findIndex((v, i) => i % 4 === 3 && v > 24);
  return first < 0 ? 0 : Math.floor(first / 4 / img.width) / densityOf(img);
}
