import { migrateWorld } from "../sim/family";
import type { World } from "../sim/types";

/**
 * Saves the world in the browser.
 * Starting a new family first keeps the current one as the previous family,
 * so one mistaken click never loses a family. The local server keeps it on disk,
 * because localStorage is tied to the port, which changes at every start.
 * The copy under PREVIOUS_KEY covers running without the server.
 */
const CURRENT_KEY = "ai-family:world";
const PREVIOUS_KEY = "ai-family:previous";

function read(key: string): World | null {
  try {
    return migrateWorld(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return null;
  }
}

export const loadWorld = () => read(CURRENT_KEY);

/** Without the server the browser's copy is used; the reason goes to the console. */
const withoutServer =
  <T>(fallback: T) =>
  (error: unknown): T => {
    console.warn("local server not reached:", error);
    return fallback;
  };

/** The newer of the server's copy and the browser's copy. */
export async function loadPreviousWorld(): Promise<World | null> {
  const local = read(PREVIOUS_KEY);
  const disk = await fetch("/api/previous")
    .then(async (r) => (r.status === 200 ? migrateWorld(await r.json()) : null))
    .catch(withoutServer(null));
  if (!disk || !local) return disk ?? local;
  return (local.savedAt ?? 0) > (disk.savedAt ?? 0) ? local : disk;
}

export function saveWorld(world: World): void {
  localStorage.setItem(CURRENT_KEY, JSON.stringify({ ...world, savedAt: Date.now() }));
}

/** Returns false when only the browser has the copy, which the next start may not see. */
export async function archiveWorld(world: World): Promise<boolean> {
  const body = JSON.stringify({ ...world, savedAt: Date.now() });
  localStorage.setItem(PREVIOUS_KEY, body);
  return fetch("/api/previous", { method: "POST", headers: { "Content-Type": "application/json" }, body })
    .then((r) => r.ok)
    .catch(withoutServer(false));
}

/**
 * Swaps the family on screen with the previous one. The returning family is saved before
 * its file is overwritten; otherwise closing the app right after would lose it.
 * Returns false when only the browser has the copies.
 */
export async function swapWithPrevious(current: World, previous: World): Promise<boolean> {
  const body = JSON.stringify({ ...previous, savedAt: Date.now() });
  const saved = await fetch("/api/save", { method: "POST", headers: { "Content-Type": "application/json" }, body })
    .then((r) => r.ok)
    .catch(withoutServer(false));
  return (await archiveWorld(current)) && saved;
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
