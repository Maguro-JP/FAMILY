import type { World } from "../sim/types";

/**
 * Saves the world in the browser.
 * Starting a new family moves the current one to PREVIOUS_KEY first,
 * so one mistaken click never loses a family.
 */
const CURRENT_KEY = "ai-family:world";
const PREVIOUS_KEY = "ai-family:previous";

function isWorld(value: unknown): value is World {
  const w = value as World;
  return !!w && w.version === 1 && Array.isArray(w.members) && typeof w.minutes === "number";
}

function read(key: string): World | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return isWorld(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const loadWorld = () => read(CURRENT_KEY);
export const loadPreviousWorld = () => read(PREVIOUS_KEY);

export function saveWorld(world: World): void {
  localStorage.setItem(CURRENT_KEY, JSON.stringify(world));
}

export function archiveWorld(world: World): void {
  localStorage.setItem(PREVIOUS_KEY, JSON.stringify(world));
}

export function downloadWorld(world: World): void {
  const blob = new Blob([JSON.stringify(world, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ai-family-${world.familyName}-${world.seed}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
