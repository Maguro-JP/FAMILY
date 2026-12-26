import { generateWorld, migrateWorld } from "../sim/family";
import { randomSeed } from "../sim/random";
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

/** The browser's storage can be full, blocked or damaged. The files on the server are the main copy, so the world goes on without it. */
function inBrowser<T>(use: (storage: Storage) => T): T | null {
  try {
    return use(localStorage);
  } catch (error) {
    console.warn("browser storage not used:", error);
    return null;
  }
}

const read = (key: string) => inBrowser((storage) => migrateWorld(JSON.parse(storage.getItem(key) ?? "null")));
const keepInBrowser = (key: string, value: string) => inBrowser((storage) => storage.setItem(key, value));

export const loadWorld = () => read(CURRENT_KEY);

/** The browser holds a family that this version cannot read. */
export function browserCopyUnreadable(): boolean {
  return inBrowser((storage) => storage.getItem(CURRENT_KEY)) != null && loadWorld() === null;
}

/** Without the server the browser's copy is used; the reason goes to the console. */
const withoutServer =
  <T>(fallback: T) =>
  (error: unknown): T => {
    console.warn("local server not reached:", error);
    return fallback;
  };

/** What the server has under this path. Null without it (`npm run dev` answers with the page itself). */
async function ask(path: string): Promise<unknown> {
  const response = await fetch(path).catch(withoutServer(null));
  if (response?.status !== 200 || !response.headers.get("Content-Type")?.includes("json")) return null;
  return response.json();
}

function post(path: string, body: string): Promise<boolean> {
  return fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body })
    .then((r) => r.ok)
    .catch(withoutServer(false));
}

/** The world in the save file, or null when there is none. Throws when there is one that cannot be read. */
export async function loadSavedWorld(): Promise<World | null> {
  const saved = await ask("/api/save");
  if (saved === null) return null;
  const world = migrateWorld(saved);
  if (!world) throw new Error("保存された記録の形が分かりません（新しい版で作られた記録かもしれません）。");
  return world;
}

/** The newer of the server's copy and the browser's copy. */
export async function loadPreviousWorld(): Promise<World | null> {
  const local = read(PREVIOUS_KEY);
  const disk = await ask("/api/previous").then(migrateWorld).catch(withoutServer(null));
  if (!disk || !local) return disk ?? local;
  return (local.savedAt ?? 0) > (disk.savedAt ?? 0) ? local : disk;
}

export function saveWorld(world: World): void {
  keepInBrowser(CURRENT_KEY, JSON.stringify({ ...world, savedAt: Date.now() }));
}

/** Returns false when only the browser has the copy, which the next start may not see. */
export async function archiveWorld(world: World): Promise<boolean> {
  const body = JSON.stringify({ ...world, savedAt: Date.now() });
  keepInBrowser(PREVIOUS_KEY, body);
  return post("/api/previous", body);
}

/**
 * Swaps the family on screen with the previous one. The returning family is saved before
 * its file is overwritten; otherwise closing the app right after would lose it.
 * Returns false when only the browser has the copies.
 */
export async function swapWithPrevious(current: World, previous: World): Promise<boolean> {
  const saved = await post("/api/save", JSON.stringify({ ...previous, savedAt: Date.now() }));
  return (await archiveWorld(current)) && saved;
}

/** Names of the backup files, newest first. */
export async function listBackups(): Promise<string[]> {
  const answer = (await ask("/api/backups")) as { backups: string[] } | null;
  return answer?.backups ?? [];
}

/** "auto-20261222-180000.json" is shown as "12月22日 18:00（自動）". */
export function backupLabel(name: string): string {
  const [, kind, month, day, hour, minute] = name.match(/^(auto|manual)-\d{4}(\d\d)(\d\d)-(\d\d)(\d\d)/) ?? [];
  return kind ? `${Number(month)}月${Number(day)}日 ${hour}:${minute}（${kind === "auto" ? "自動" : "手動"}）` : name;
}

/** Makes a backup the current world. The server keeps the file it replaces. */
export async function restoreBackup(name: string): Promise<boolean> {
  if (!(await post("/api/restore", JSON.stringify({ name })))) return false;
  inBrowser((storage) => storage.removeItem(CURRENT_KEY)); // newer than the backup, so it would win at the next start
  return true;
}

/**
 * A new family for when the saved one cannot be shown. The saved one becomes the previous family, as it is.
 * Returns false, with nothing replaced, when the saved one could not be kept.
 */
export async function startOver(): Promise<boolean> {
  const saved = await ask("/api/save").catch(withoutServer(null));
  const kept = saved === null ? inBrowser((storage) => storage.getItem(CURRENT_KEY)) : JSON.stringify(saved);
  if (saved !== null && !(await post("/api/previous", JSON.stringify(saved)))) return false;
  if (kept !== null) keepInBrowser(PREVIOUS_KEY, kept);
  const fresh = generateWorld(randomSeed());
  saveWorld(fresh);
  await post("/api/save", JSON.stringify({ ...fresh, savedAt: Date.now() }));
  return true;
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
