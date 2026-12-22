/** Pixel canvases as PixiJS textures, one per canvas, with crisp scaling. */
import { Texture } from "pixi.js";

const textures = new WeakMap<HTMLCanvasElement, Texture>();
export function tex(canvas: HTMLCanvasElement): Texture {
  let t = textures.get(canvas);
  if (!t) {
    t = Texture.from(canvas, true); // kept here, not in the global cache, which never lets go
    t.source.scaleMode = "nearest"; // crisp pixels; text keeps smooth scaling
    textures.set(canvas, t);
  }
  return t;
}
