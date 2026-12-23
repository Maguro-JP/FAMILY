/** Canvases as PixiJS textures, one per canvas, sized in scene pixels and scaled smoothly. */
import { CanvasSource, Texture } from "pixi.js";
import { densityOf, refined } from "./art";

/** Doublings for small sprites, and for paintings as large as the whole scene. */
const SPRITE_FINE = 3;
export const SCENE_FINE = 2;

const smooth = (canvas: HTMLCanvasElement): Texture =>
  new Texture({ source: new CanvasSource({ resource: canvas, resolution: densityOf(canvas), scaleMode: "linear", autoGenerateMipmaps: true, mipmapFilter: "linear" }) });

const textures = new WeakMap<HTMLCanvasElement, Texture>();
export function tex(canvas: HTMLCanvasElement): Texture {
  let t = textures.get(canvas);
  if (!t) {
    // sprites painted pixel by pixel get smooth contours; illustrations are fine already
    t = smooth(densityOf(canvas) > 1 ? canvas : refined(canvas, SPRITE_FINE, true));
    textures.set(canvas, t);
  }
  return t;
}

/** A painting of the whole scene; the caller destroys it when it paints a new one. */
export const sceneTexture = (canvas: HTMLCanvasElement): Texture => smooth(densityOf(canvas) > 1 ? canvas : refined(canvas, SCENE_FINE, false));
