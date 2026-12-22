/**
 * Light over the home and the road, painted once per change into a transparent canvas:
 * sun patches by day, warm tint at dawn and dusk, dark rooms and lamplight at night.
 */
import { VIEW_H, VIEW_W, wallHeight, WINDOW_AT, type Rect } from "./scenery";

export interface LightInput {
  phase: "dawn" | "day" | "dusk" | "night";
  overcast: boolean;
  rooms: { id: string; rect: Rect; lit: boolean }[];
  road: Rect;
  lampXs: number[];
}

export function paintLighting({ phase, overcast, rooms, road, lampXs }: LightInput): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext("2d")!;
  const indoor = rooms.filter((r) => r.id !== "garden");
  if (phase !== "night") {
    if (overcast) {
      ctx.fillStyle = "rgba(42,51,64,0.16)";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else {
      const color = phase === "day" ? "255,246,205" : phase === "dusk" ? "255,150,80" : "255,205,150";
      for (const { rect: r } of indoor) {
        // The window's light falls on the floor as a slanted patch.
        const wx = r.x + Math.round(r.w * WINDOW_AT);
        const top = r.y + wallHeight(r);
        for (let i = 0; i < 20; i++) {
          ctx.fillStyle = `rgba(${color},${(0.3 * (1 - i / 24)).toFixed(3)})`;
          const x = wx + (phase === "dusk" ? -i * 0.6 : i * 0.6);
          ctx.fillRect(Math.round(x), top + i, 7, 1);
          ctx.fillRect(Math.round(x) + 9, top + i, 7, 1);
        }
      }
    }
    if (phase !== "day") {
      ctx.fillStyle = phase === "dusk" ? "rgba(232,96,44,0.13)" : "rgba(244,160,112,0.12)";
      ctx.fillRect(0, road.y - 10, VIEW_W, VIEW_H);
    }
    return canvas;
  }
  for (const { rect: r, lit, id } of rooms) {
    // The sky outside has gone dark: window panes indoors, the open sky in the garden.
    ctx.fillStyle = "rgba(14,20,54,0.82)";
    if (id === "garden") ctx.fillRect(r.x, r.y, r.w, 12);
    else {
      const wx = r.x + Math.round(r.w * WINDOW_AT);
      ctx.fillRect(wx, r.y + 6, 7, 12);
      ctx.fillRect(wx + 9, r.y + 6, 7, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(wx + 3, r.y + 8, 1, 1);
      ctx.fillRect(wx + 12, r.y + 10, 1, 1);
    }
    if (!lit || id === "garden") {
      ctx.fillStyle = id === "garden" ? "rgba(11,16,48,0.5)" : "rgba(9,14,52,0.66)";
      ctx.fillRect(r.x, r.y, r.w, r.h);
      continue;
    }
    // Lamplight: bright under the lamp, fading to dim corners. Kept inside the room.
    const cx = r.x + r.w / 2;
    const glow = ctx.createRadialGradient(cx, r.y + 10, 4, cx, r.y + 10, r.w * 0.62);
    glow.addColorStop(0, "rgba(255,214,140,0.24)");
    glow.addColorStop(0.45, "rgba(255,190,110,0.08)");
    glow.addColorStop(1, "rgba(26,20,48,0.34)");
    ctx.fillStyle = glow;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  ctx.fillStyle = "rgba(11,16,48,0.5)";
  ctx.fillRect(0, road.y, VIEW_W, road.h);
  for (const x of lampXs) {
    const glow = ctx.createRadialGradient(x, road.y - 28, 1, x, road.y - 24, 26);
    glow.addColorStop(0, "rgba(255,226,150,0.7)");
    glow.addColorStop(0.25, "rgba(255,212,138,0.25)");
    glow.addColorStop(1, "rgba(255,212,138,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 28, road.y - 54, 56, 54 + road.h);
  }
  return canvas;
}
