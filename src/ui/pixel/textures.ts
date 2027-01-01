/** Canvases as PixiJS textures, one per canvas, sized in scene pixels and scaled smoothly. */
import { ImageSource, Texture } from "pixi.js";
import { densityOf, refined } from "./art";

/** Doublings for the small sprites that are still painted pixel by pixel. */
const SPRITE_FINE = 3;
/** Canvas pixels to one scene pixel in the paintings of the town and the home. */
export const SCENE_SHARP = 5;

// Not a CanvasSource: that one sizes the canvas anew, and so empties it, when its width does not divide evenly by the density.
const smooth = (canvas: HTMLCanvasElement): Texture =>
  new Texture({ source: new ImageSource({ resource: canvas, resolution: densityOf(canvas), scaleMode: "linear", autoGenerateMipmaps: true, mipmapFilter: "linear" }) });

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

/** Frees the texture of a sprite that is no longer shown; `tex` makes a new one should it come back. */
export function forgetTexture(t: Texture): void {
  textures.delete(t.source.resource as HTMLCanvasElement);
  t.destroy(true);
}

/** A painting of the whole scene; the caller destroys it when it paints a new one. */
export const sceneTexture = (canvas: HTMLCanvasElement): Texture => smooth(densityOf(canvas) > 1 ? canvas : refined(canvas, 2, false));
