import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateWorld } from "../sim/family";
import { archiveWorld, backupLabel, browserCopyUnreadable, loadPreviousWorld, loadSavedWorld, loadWorld, saveWorld, startOver, swapWithPrevious } from "./storage";

/** localStorage belongs to one origin, and the port is part of it: a restart opens an empty one. */
function openOnNewPort() {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
}

const json = (body: string) => new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });

describe("家族の保存と読み込み", () => {
  let disk: string | null; // previous.json
  let save: string | null; // current.json
  let writes: string[]; // "path seed", in the order the server got them
  let serverUp: boolean;

  beforeEach(() => {
    disk = null;
    save = null;
    writes = [];
    serverUp = true;
    openOnNewPort();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (!serverUp) throw new TypeError("Failed to fetch");
      if (init?.method === "POST") writes.push(`${path} ${JSON.parse(String(init.body)).seed}`);
      if (path === "/api/save" && init) save = String(init.body);
      if (path === "/api/save") return save ? json(save) : new Response(null, { status: 204 });
      if (path !== "/api/previous") return new Response(null, { status: 404 });
      if (init?.method === "POST") {
        disk = String(init.body);
        return json("{}");
      }
      return disk ? json(disk) : new Response(null, { status: 204 });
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

  it("ブラウザの保存が書けなくても、サーバーには残せる", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    saveWorld(generateWorld(1));
    expect(await archiveWorld(generateWorld(1))).toBe(true);
    expect((await loadPreviousWorld())?.seed).toBe(1);
  });

  it("読めない保存を、保存が無いこととは区別する", async () => {
    expect(await loadSavedWorld()).toBeNull();
    save = JSON.stringify({ ...generateWorld(1), version: 99 });
    await expect(loadSavedWorld()).rejects.toThrow("保存された記録の形が分かりません");
  });

  it("開発用のサーバーが画面そのものを返しても、保存が無いとして始められる", async () => {
    vi.stubGlobal("fetch", async () => new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html" } }));
    expect(await loadSavedWorld()).toBeNull();
  });

  it("新しい家族で始めても、読めなかった保存はそのままの形で「ひとつ前」に残る", async () => {
    const unreadable = { ...generateWorld(1), version: 99 };
    save = JSON.stringify(unreadable);
    await startOver();
    expect(JSON.parse(disk!)).toEqual(JSON.parse(JSON.stringify(unreadable)));
    expect((await loadSavedWorld())?.seed).toBe(loadWorld()?.seed);
  });

  it("いまの保存を「ひとつ前」に残せなければ、新しい家族で上書きしない", async () => {
    save = JSON.stringify(generateWorld(1));
    const serverStub = fetch;
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
      path === "/api/previous" && init ? new Response("{}", { status: 500 }) : serverStub(path, init),
    );
    expect(await startOver()).toBe(false);
    expect((await loadSavedWorld())?.seed).toBe(1);
  });

  it("ブラウザに残る読めない記録を、記録が無いこととは区別する", () => {
    expect(browserCopyUnreadable()).toBe(false);
    localStorage.setItem("ai-family:world", JSON.stringify({ ...generateWorld(1), version: 99 }));
    expect(browserCopyUnreadable()).toBe(true);
    saveWorld(generateWorld(1));
    expect(browserCopyUnreadable()).toBe(false);
  });

  it("バックアップの名前を、日付と時刻で見せる", () => {
    expect(backupLabel("auto-20261222-180305.json")).toBe("12月22日 18:03（自動）");
    expect(backupLabel("manual-20260105-070000.json")).toBe("1月5日 07:00（手動）");
    expect(backupLabel("copy.json")).toBe("copy.json");
  });
});
