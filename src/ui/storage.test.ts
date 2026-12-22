import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateWorld } from "../sim/family";
import { archiveWorld, loadPreviousWorld, swapWithPrevious } from "./storage";

/** localStorage belongs to one origin, and the port is part of it: a restart opens an empty one. */
function openOnNewPort() {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
}

describe("ひとつ前の家族", () => {
  let disk: string | null;
  let writes: string[]; // "path seed", in the order the server got them
  let serverUp: boolean;

  beforeEach(() => {
    disk = null;
    writes = [];
    serverUp = true;
    openOnNewPort();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (!serverUp) throw new TypeError("Failed to fetch");
      if (init?.method === "POST") writes.push(`${path} ${JSON.parse(String(init.body)).seed}`);
      if (path === "/api/save") return new Response("{}", { status: 200 });
      if (path !== "/api/previous") return new Response(null, { status: 404 });
      if (init?.method === "POST") {
        disk = String(init.body);
        return new Response("{}", { status: 200 });
      }
      return disk ? new Response(disk, { status: 200 }) : new Response(null, { status: 204 });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("別のポートで起動し直しても読める", async () => {
    await archiveWorld(generateWorld(1));
    openOnNewPort();
    expect((await loadPreviousWorld())?.seed).toBe(1);
  });

  it("サーバーが無いときは localStorage から読める", async () => {
    serverUp = false;
    await archiveWorld(generateWorld(2));
    expect((await loadPreviousWorld())?.seed).toBe(2);
  });

  it("入れ替えでは、戻す家族を保存してから、ひとつ前のファイルを上書きする", async () => {
    await archiveWorld(generateWorld(1));
    const previous = (await loadPreviousWorld())!;
    expect(await swapWithPrevious(generateWorld(2), previous)).toBe(true);
    expect(writes).toEqual(["/api/previous 1", "/api/save 1", "/api/previous 2"]);
    expect((await loadPreviousWorld())?.seed).toBe(2);
  });

  it("サーバーに書けなかった家族が、サーバーに残る古い家族より優先される", async () => {
    vi.spyOn(Date, "now").mockReturnValueOnce(1000).mockReturnValueOnce(2000);
    await archiveWorld(generateWorld(1));
    serverUp = false;
    await archiveWorld(generateWorld(2));
    serverUp = true;
    expect((await loadPreviousWorld())?.seed).toBe(2);
    vi.restoreAllMocks();
  });
});
