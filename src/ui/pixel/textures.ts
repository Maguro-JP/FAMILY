/** Canvases as PixiJS textures, one per canvas: crisp scaling for pixel sprites, smooth for fine ones. */
import { CanvasSource, Texture } from "pixi.js";
import { densityOf } from "./art";

const textures = new WeakMap<HTMLCanvasElement, Texture>();
export function tex(canvas: HTMLCanvasElement): Texture {
  let t = textures.get(canvas);
  if (!t) {
    const fine = densityOf(canvas);
    if (fine > 1) {
      // drawn at several times the scene resolution: sized in scene pixels and scaled smoothly
      t = new Texture({ source: new CanvasSource({ resource: canvas, resolution: fine, scaleMode: "linear", autoGenerateMipmaps: true, mipmapFilter: "linear" }) });
    } else {
      t = Texture.from(canvas, true); // kept here, not in the global cache, which never lets go
      t.source.scaleMode = "nearest"; // crisp pixels; text keeps smooth scaling
    }
    textures.set(canvas, t);
  }
  return t;
}
