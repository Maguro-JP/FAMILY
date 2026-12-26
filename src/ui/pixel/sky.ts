/** The colours of the sky, for the town, the windows and the garden alike. */
import type { World } from "../../sim/types";
import type { dayPhase } from "../layout";

type Phase = ReturnType<typeof dayPhase>;

const OVERCAST = ["雨", "台風", "くもり", "雪"];
const BANDS: Record<Phase, string[]> = {
  dawn: ["#8fb4dc", "#d9b9c4", "#f9c9a0", "#fde6cc"],
  day: ["#5fb0e2", "#86c6ec", "#aedcf4", "#dcf0fa"],
  dusk: ["#6a4a80", "#c9553f", "#ef8a4e", "#fbc878"],
  night: ["#0f1430", "#141a3a", "#1a2146", "#202852"],
};
/** What the light does to the land seen under that sky: a colour, and how strongly it covers. */
const VEIL: Record<Phase, [string, number]> = { dawn: ["#f9c9a0", 0.2], day: ["#ffffff", 0], dusk: ["#c9553f", 0.3], night: ["#141a3a", 0.75] };

export function overcast(weather: World["weather"]): boolean {
  return OVERCAST.includes(weather);
}

/** Four colours from the top of the sky to the horizon. */
export function skyColors(phase: Phase, weather: World["weather"]): string[] {
  if (weather === "台風") return BANDS[phase].map((c) => mix(c, phase === "night" ? "#1c2130" : "#5f6b78", 0.82));
  if (weather === "猛暑" && phase === "day") return ["#4fa6e0", "#8ccbe6", "#e2ecc8", "#fff0b0"];
  return BANDS[phase].map((c) => (overcast(weather) ? mix(c, phase === "night" ? "#2a2f45" : "#9fabb6", 0.65) : c));
}

/** The colour of land, hedges and sea seen under that sky. */
export function underSky(color: string, phase: Phase, weather: World["weather"]): string {
  const [veil, strength] = VEIL[phase];
  const lit = mix(color, veil, strength);
  return overcast(weather) && phase !== "night" ? mix(lit, "#7f8b96", 0.35) : lit;
}

/** The light on the town's buildings and hills, multiplied over their daytime colours. */
export function townLight(phase: Phase, weather: World["weather"]): string {
  const light = { dawn: "#ffdfd2", day: "#ffffff", dusk: "#d99a94", night: "#5f6aa0" }[phase];
  if (weather === "台風") return mix(light, "#59677a", phase === "night" ? 0.4 : 0.6);
  if (weather === "猛暑" && phase === "day") return "#fff4d2";
  return overcast(weather) && phase !== "night" ? mix(light, "#a9b6c4", 0.5) : light;
}

/** Somewhere from `a` (t = 0) to `b` (t = 1). */
export function mix(a: string, b: string, t: number): string {
  const p = (c: string, s: number) => (parseInt(c.slice(1), 16) >> s) & 255;
  const ch = (s: number) => Math.round(p(a, s) + (p(b, s) - p(a, s)) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
}
