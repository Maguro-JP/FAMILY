import { describe, expect, it } from "vitest";
import { generateWorld, isHuman, isPet } from "./family";
import { createRng } from "./random";
import { cleanLine, fallbackLine, speak, writeDiary } from "./voice";
import { chooseAction, scoreActions, tick } from "./world";
import type { World } from "./types";

describe("generateWorld", () => {
  it("is reproducible from the seed", () => {
    expect(generateWorld(42)).toEqual(generateWorld(42));
  });

  it("always has an adult and unique ids and names over many seeds", () => {
    for (let seed = 0; seed < 300; seed++) {
      const w = generateWorld(seed);
      expect(w.members.some((m) => m.role === "父" || m.role === "母")).toBe(true);
      expect(new Set(w.members.map((m) => m.id)).size).toBe(w.members.length);
      expect(new Set(w.members.map((m) => m.name)).size).toBe(w.members.length);
    }
  });
});

describe("tick", () => {
  it("keeps needs within 0..100 and advances time over a simulated week", () => {
    let world: World = generateWorld(7);
    const rng = createRng(1);
    for (let i = 0; i < (7 * 1440) / 5; i++) {
      world = tick(world, rng).world;
      for (const m of world.members) {
        for (const v of Object.values(m.needs)) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
    }
    expect(world.minutes).toBe(7 * 60 + 7 * 1440);
    expect(world.log.length).toBeLessThanOrEqual(300);
  });

  it("does not mutate the given world", () => {
    const world = generateWorld(3);
    const copy = structuredClone(world);
    tick(world, createRng(2));
    expect(world).toEqual(copy);
  });

  it("emits one diary event per day at 22:00", () => {
    let world = generateWorld(11);
    const rng = createRng(5);
    let diaries = 0;
    for (let i = 0; i < (3 * 1440) / 5; i++) {
      const r = tick(world, rng);
      world = r.world;
      diaries += r.events.filter((e) => e.type === "diary").length;
    }
    expect(diaries).toBe(3);
  });

  it("pairs talkers with each other", () => {
    let world = generateWorld(21);
    const rng = createRng(9);
    for (let i = 0; i < 500; i++) {
      const r = tick(world, rng);
      world = r.world;
      for (const e of r.events) {
        if (e.type !== "talk") continue;
        const a = world.members.find((m) => m.id === e.speakerId)!;
        const b = world.members.find((m) => m.id === e.listenerId)!;
        expect(a.partnerId).toBe(b.id);
        expect(b.partnerId).toBe(a.id);
      }
    }
  });
});

describe("chooseAction", () => {
  it("sleeps at night", () => {
    const world = generateWorld(5, 23 * 60);
    const member = world.members[0];
    expect(chooseAction(world, member, createRng(1))).toBe("sleep");
  });

  it("eats when very hungry in the daytime", () => {
    const world = generateWorld(5, 14 * 60);
    const member = world.members[0];
    member.needs = { hunger: 0, energy: 90, fun: 90, social: 90 };
    expect(chooseAction(world, member, createRng(1))).toBe("eat");
  });
});

describe("voice", () => {
  const world = generateWorld(8);
  const [a, b] = world.members;

  it("falls back to a template when the model fails", async () => {
    const failing = async () => {
      throw new Error("offline");
    };
    const line = await speak(failing, world, a, b ?? a, createRng(1));
    expect(line.length).toBeGreaterThan(0);
    expect(await writeDiary(failing, world, a)).toContain(world.familyName);
  });

  it("uses the model output when it works", async () => {
    const line = await speak(async () => "健太：「おはよう、今日も元気？」", world, a, b ?? a, createRng(1));
    if (!isPet(a)) expect(line).toBe("おはよう、今日も元気？");
  });

  it("cleans quotes, names, think blocks and long text", () => {
    expect(cleanLine("<think>x</think>「やあ」", 40)).toBe("やあ");
    expect(cleanLine("母：ただいま", 40)).toBe("ただいま");
    expect(cleanLine("あ".repeat(50), 40)).toHaveLength(41);
  });

  it("template lines never keep placeholders", () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) expect(fallbackLine(rng, a, b ?? a)).not.toMatch(/\{/);
  });
});

describe("one minute steps", () => {
  it("runs a day at 1-minute steps with one diary and sane needs", () => {
    let world = generateWorld(13);
    const rng = createRng(4);
    let diaries = 0;
    for (let i = 0; i < 1440; i++) {
      const r = tick(world, rng, 1);
      world = r.world;
      diaries += r.events.filter((e) => e.type === "diary").length;
    }
    expect(diaries).toBe(1);
    expect(world.minutes).toBe(7 * 60 + 1440);
  });
});

import { deathChance, passYear, updateRoles, yearOf } from "./lifecycle";
import { migrateWorld } from "./family";
import { advance, MAX_CATCH_UP_MINUTES } from "./world";

describe("generations", () => {
  it("keeps the family going for 300 years with consistent records", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const world = generateWorld(seed);
      const rng = createRng(seed * 7);
      let births = 0;
      for (let year = 0; year < 300; year++) {
        const before = world.members.length + world.ancestors.length;
        world.minutes += 4 * 1440;
        passYear(world, rng);
        births += world.log.filter((e) => e.text.includes("が生まれました")).length > 0 ? 1 : 0;
        expect(world.members.some((m) => m.role !== "犬" && m.role !== "猫" && m.role !== "ロボット")).toBe(true);
        const ids = [...world.members, ...world.ancestors].map((m) => m.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(new Set(world.members.map((m) => m.name)).size).toBe(world.members.length);
        for (const m of world.members) {
          if (m.spouseId && world.members.some((o) => o.id === m.spouseId)) {
            expect(world.members.find((o) => o.id === m.spouseId)!.spouseId).toBe(m.id);
          }
        }
        expect(world.members.length).toBeLessThan(25);
        void before;
      }
      expect(births).toBeGreaterThan(0);
      expect(world.ancestors.length).toBeGreaterThan(5);
      expect(Math.max(...world.members.map((m) => m.generation))).toBeGreaterThan(5);
    }
  });

  it("children inherit skin from a parent", () => {
    const world = generateWorld(99);
    const rng = createRng(3);
    for (let i = 0; i < 80; i++) {
      world.minutes += 4 * 1440;
      passYear(world, rng);
    }
    const all = world.members;
    for (const child of all) {
      const parents = all.filter((p) => child.parentIds.includes(p.id) && p.sex !== "none");
      if (parents.length === 0) continue;
      expect(parents.map((p) => p.look.skin)).toContain(child.look.skin);
    }
  });

  it("death becomes likely only in old age", () => {
    const base = generateWorld(1).members[0];
    expect(deathChance({ ...base, age: 30 })).toBeLessThan(0.01);
    expect(deathChance({ ...base, age: 90 })).toBeGreaterThan(0.5);
  });

  it("names roles from relations", () => {
    const world = generateWorld(4);
    updateRoles(world);
    for (const m of world.members) {
      const kids = world.members.filter((k) => k.parentIds.includes(m.id));
      if (kids.length > 0 && m.role !== "祖父" && m.role !== "祖母") expect(["父", "母"]).toContain(m.role);
    }
  });

  it("migrates a first-version save", () => {
    const old = { ...generateWorld(6), version: 1 } as unknown as Record<string, unknown>;
    delete old.ancestors;
    const migrated = migrateWorld(old)!;
    expect(migrated.version).toBe(3);
    expect(migrated.members.every((m) => m.feelings && Array.isArray(m.knowledge))).toBe(true);
    expect(migrated.newsQueue).toEqual([]);
    expect(migrated.ancestors).toEqual([]);
  });
});

describe("advance (catching up)", () => {
  it("moves time forward and reports yearly happenings", () => {
    const world = generateWorld(12);
    const { world: after, digest } = advance(world, createRng(1), 3 * 4 * 1440);
    expect(after.minutes).toBe(world.minutes + 3 * 4 * 1440);
    expect(digest.filter((e) => e.text.includes("春が来ました")).length).toBe(3);
    expect(digest.some((e) => e.text.startsWith("季節は"))).toBe(false);
  });

  it("caps the catch-up length", () => {
    const world = generateWorld(12);
    const start = performance.now();
    const { world: after } = advance(world, createRng(1), MAX_CATCH_UP_MINUTES * 10);
    expect(after.minutes - world.minutes).toBe(MAX_CATCH_UP_MINUTES);
    expect(performance.now() - start).toBeLessThan(60_000);
  }, 60_000); // the bound above is 60 s; the default 5 s per-test limit would cut in first on a busy machine
});

import { onHour } from "./events";
import { feel, learn, moodLabel, settle, share } from "./mind";

describe("outside happenings and inner life", () => {
  it("airs queued real news first, then made-up news, and watchers learn it", () => {
    const world = generateWorld(31, 19 * 60);
    for (const m of world.members) {
      m.room = "living";
      m.action = "tv";
      m.age = Math.max(m.age, 10);
    }
    world.newsQueue = ["実際の見出し"];
    const thoughts: string[] = [];
    onHour(world, createRng(1), 19, (e) => thoughts.push(e.memberId));
    onHour(world, createRng(2), 19, () => {});
    expect(world.news.map((n) => n.kind)).toEqual(["実際", "世界"]);
    expect(world.newsQueue).toEqual([]);
    const human = world.members.find((m) => m.role !== "犬" && m.role !== "猫" && m.role !== "ロボット")!;
    expect(human.knowledge.some((k) => k.text === "実際の見出し")).toBe(true);
    expect(thoughts.length).toBe(1);
  });

  it("feelings stay in range and calm down over time", () => {
    const m = generateWorld(2).members[0];
    feel(m, { sorrow: 500, joy: -500 });
    expect(m.feelings.sorrow).toBe(100);
    expect(m.feelings.joy).toBe(0);
    expect(moodLabel(m.feelings)).toBe("悲しい");
    settle(m, 3000);
    expect(m.feelings.sorrow).toBeLessThan(30);
  });

  it("knowledge is shared once and capped", () => {
    const [a, b] = generateWorld(3).members;
    learn(a, "富士山は日本一高い", "学校", 0);
    expect(share(a, b, 1, 0)?.text).toBe("富士山は日本一高い");
    expect(b.knowledge[0]).toMatchObject({ source: "家族", from: a.name });
    expect(share(a, b, 2, 0)).toBeUndefined();
    for (let i = 0; i < 40; i++) learn(a, `ニュース${i}`, "ニュース", i);
    expect(a.knowledge.length).toBe(24);
    expect(a.knowledge.some((k) => k.text === "富士山は日本一高い")).toBe(true); // older school fact outlives news
  });

  it("a long run produces events, news, thoughts and passed-on knowledge", () => {
    const { world, digest } = advance(generateWorld(77), createRng(8), 2 * 4 * 1440);
    const kinds = new Set(world.log.map((e) => e.kind));
    expect(world.news.length).toBeGreaterThan(0);
    expect(world.members.some((m) => m.thoughts.length > 0)).toBe(true);
    expect(world.members.some((m) => m.knowledge.length > 0)).toBe(true);
    expect(digest.some((e) => e.kind === "event")).toBe(true);
    for (const m of world.members) for (const v of Object.values(m.feelings)) expect(v).toBeGreaterThanOrEqual(0);
    void kinds;
  });

  it("sick members rest in the daytime", () => {
    const world = generateWorld(5, 14 * 60);
    const m = world.members.find((x) => x.role !== "犬" && x.role !== "猫" && x.role !== "ロボット")!;
    m.sickDays = 1;
    expect(chooseAction(world, m, createRng(1))).toBe("rest");
  });
});

import { createPersona, defaultIntent, parseIntent, personaPrompt } from "./persona";
import { systemFor } from "./voice";

describe("personas (one agent per member on a shared model)", () => {
  it("every member gets a persona; people have a voice, pets do not", () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const m of generateWorld(seed).members) {
        expect(m.persona.values.length).toBeGreaterThan(0);
        if (m.role === "犬" || m.role === "猫") expect(m.persona.tone).toBe("鳴き声");
        else expect(m.persona.firstPerson.length).toBeGreaterThan(0);
      }
    }
  });

  it("each call carries the speaker's own persona", () => {
    const world = generateWorld(9);
    const [a, b] = world.members;
    expect(systemFor(a, "task")).toContain(`あなたは${a.name}です`);
    expect(systemFor(a, "task")).not.toContain(`あなたは${b.name}です`);
    expect(personaPrompt(a)).toContain(a.persona.values[0]);
  });

  it("children take a value from a parent", () => {
    const rng = createRng(4);
    let inherited = 0;
    for (let i = 0; i < 100; i++) {
      const parent = generateWorld(i).members[0];
      const child = createPersona(rng, "娘", "female", 0, [parent]);
      if (child.values.some((v) => parent.persona.values.includes(v))) inherited++;
    }
    expect(inherited).toBe(100);
  });

  it("the morning wish follows the persona and the model's answer is parsed", () => {
    const m = generateWorld(1).members[0];
    m.persona.values = ["家族", "自由"];
    expect(defaultIntent(m, createRng(1)).action).toBe("talk");
    expect(parseIntent("今日は庭仕事がしたいです")?.action).toBe("garden");
    expect(parseIntent("わかりません")).toBeUndefined();
  });

  it("a long life gathers memories and keeps them bounded", () => {
    const world = generateWorld(15);
    const rng = createRng(2);
    for (let y = 0; y < 120; y++) {
      world.minutes += 4 * 1440;
      passYear(world, rng);
    }
    expect(world.members.some((m) => m.persona.memories.length > 0)).toBe(true);
    for (const m of world.members) expect(m.persona.memories.length).toBeLessThanOrEqual(12);
  });
});

import { looksBroken, relationTo } from "./voice";

describe("speaking quality guards", () => {
  it("detects looping or empty answers", () => {
    expect(looksBroken("お母さん、お母さん。")).toBe(true);
    expect(looksBroken("あ")).toBe(true);
    expect(looksBroken("雪がきれいだね、散歩に行こうか。")).toBe(false);
  });

  it("knows family relations from the speaker's side", () => {
    const world = generateWorld(1);
    for (let seed = 0; seed < 40; seed++) {
      const w = generateWorld(seed);
      for (const kid of w.members.filter((m) => m.parentIds.length > 0)) {
        const parent = w.members.find((m) => m.id === kid.parentIds[0]);
        if (!parent) continue;
        expect(["父親", "母親"]).toContain(relationTo(kid, parent));
        expect(["息子", "娘"]).toContain(relationTo(parent, kid));
      }
    }
    void world;
  });
});

import { spectacleOf } from "./spectacle";
describe("spectacle", () => {
  it("picks scenes only for big moments", () => {
    expect(spectacleOf({ at: 0, text: "AとBに女の子が生まれました。名前はCです。", kind: "system" })?.kind).toBe("birth");
    expect(spectacleOf({ at: 0, text: "Aが80歳で亡くなりました。", kind: "system" })?.kind).toBe("death");
    expect(spectacleOf({ at: 0, text: "夜中に大きな地震がありました。", kind: "event" })?.kind).toBe("quake");
    expect(spectacleOf({ at: 0, text: "季節は夏になりました。", kind: "system" })).toBeUndefined();
    expect(spectacleOf({ at: 0, text: "誕生日だね", kind: "talk" })).toBeUndefined();
  });
});

import { placeOf, tick as tickWorld } from "./world";
describe("life outside the house", () => {
  it("members go out to town places over a week, not only to work or school", () => {
    const rng = createRng(7);
    let world = generateWorld(7);
    const seen = new Set<string>();
    for (let i = 0; i < (7 * 1440) / 5; i++) {
      world = tickWorld(world, rng).world;
      for (const m of world.members) {
        const place = placeOf(m);
        if (place) seen.add(place);
      }
    }
    const leisure = ["shop", "park", "cafe"].filter((p) => seen.has(p));
    expect(leisure.length).toBeGreaterThanOrEqual(2);
  });

  it("nobody is out in town at 3 a.m.", () => {
    const rng = createRng(11);
    let world = generateWorld(11);
    for (let i = 0; i < (1440 + 180) / 5; i++) world = tickWorld(world, rng).world;
    const out = world.members.filter((m) => ["shop", "park", "cafe"].includes(placeOf(m) ?? ""));
    expect(out).toEqual([]);
  });
});

import { applyChoice, defaultOption, makeHome, roomIn, settleSeason } from "./economy";
import { aiGodTurn, applyGodEvent, runGodEvent } from "./god";
describe("home and money", () => {
  it("every new world has a home, savings and jobs for working adults", () => {
    for (let seed = 1; seed < 30; seed++) {
      const w = generateWorld(seed);
      expect(w.home.rooms.length).toBeGreaterThanOrEqual(3);
      for (const m of w.members) if (m.age >= 22 && m.age <= 64 && !isPet(m) && m.role !== "ロボット") expect(m.job).toBeDefined();
    }
  });

  it("missing rooms fall back to rooms the home has", () => {
    const home = makeHome("アパート", "下町", 0);
    expect(roomIn(home, "kids")).toBe("bedroom");
    expect(roomIn(home, "garden")).toBe("living");
    expect(roomIn(home, "outside")).toBe("outside");
  });

  it("a season moves a quarter of the year's balance", () => {
    const w = generateWorld(3);
    const before = w.money.savings;
    settleSeason(w);
    expect(w.money.savings).not.toBe(before);
  });

  it("a choice changes the home, and the member's character picks the default", () => {
    const w = generateWorld(5);
    const who = w.members.find((m) => m.age >= 18 && !isPet(m))!;
    w.pendingChoice = { id: "c1", memberId: who.id, topic: "家が手狭", options: [{ id: "move", label: "広い家に引っ越す" }, { id: "stay", label: "このまま暮らす" }], fallback: "stay", deadline: 0 };
    const kind = w.home.kind;
    applyChoice(w, createRng(1), "move");
    expect(w.pendingChoice).toBeUndefined();
    expect(w.home.kind === kind && kind !== "一戸建て" && kind !== "古民家").toBe(false);
    expect(["move", "stay"]).toContain(defaultOption(who, [{ id: "move", label: "a" }, { id: "stay", label: "b" }]));
  });

  it("homes and incomes change over decades without anyone touching it", () => {
    let world = generateWorld(21);
    const rng = createRng(21);
    const homes = new Set<string>([`${world.home.area}${world.home.kind}${world.home.rooms.length}`]);
    const incomes = new Set<number>();
    for (let year = 0; year < 40; year++) {
      world = advance(world, rng, 4 * 1440).world;
      homes.add(`${world.home.area}${world.home.kind}${world.home.rooms.length}`);
      incomes.add(world.money.income);
    }
    expect(homes.size).toBeGreaterThan(1);
    expect(incomes.size).toBeGreaterThan(5);
  });

  it("the watcher's events and the AI god both change the world", () => {
    const w = generateWorld(9);
    const after = runGodEvent(w, createRng(2), "lottery");
    expect(after.money.savings).toBe(w.money.savings + 300);
    expect(after.log.some((e) => e.text.includes("神さま（あなた）"))).toBe(true);
    const copy = structuredClone(w);
    const rng = createRng(4);
    for (let i = 0; i < 30; i++) aiGodTurn(copy, rng);
    expect(copy.log.length).toBeGreaterThan(w.log.length);
  });
});

import { obeyGod, readOrder, runDueOrders, whenFrom } from "./god";
describe("god chat", () => {
  it("reads events, people, times and policies from plain words", () => {
    const w = generateWorld(9);
    const someone = w.members.find((m) => !isPet(m) && m.role !== "ロボット")!;
    const plan = readOrder(w, `明日、${someone.name}に宝くじを当ててあげて`);
    expect(plan).toMatchObject({ kind: "event", eventId: "lottery", memberId: someone.id });
    if (plan.kind === "event") expect(plan.dueAt).toBe(whenFrom("明日", w.minutes));
    expect(readOrder(w, "しばらく試練を多めに")).toEqual({ kind: "policy", policy: "harsh" });
    expect(readOrder(w, "穏やかに見守ってほしい")).toMatchObject({ kind: "policy" });
    expect(readOrder(w, "こんにちは")).toEqual({ kind: "unknown" });
  });

  it("an order waits for its time, then happens to the named member", () => {
    const w = generateWorld(9);
    const someone = w.members.find((m) => !isPet(m) && m.role !== "ロボット")!;
    const text = `明日、${someone.name}に宝くじを当てて`;
    let next = obeyGod(w, text, readOrder(w, text), "承知した。");
    expect(next.godChat).toHaveLength(2);
    runDueOrders(next, createRng(1));
    expect(next.money.savings).toBe(w.money.savings);
    next = advance(next, createRng(2), 1440 + 3 * 60).world;
    expect(next.godOrders).toEqual([]);
    expect(next.log.some((e) => e.text.includes(`${someone.name}の宝くじが当たりました`))).toBe(true);
  });
});

describe("god chat timing", () => {
  it("an order for now happens right away", () => {
    const w = generateWorld(9);
    const text = "今すぐ宝くじを当てて";
    const next = obeyGod(w, text, readOrder(w, text), "よかろう。");
    runDueOrders(next, createRng(1));
    expect(next.money.savings).toBe(w.money.savings + 300);
  });
});

describe("things that go on after a change", () => {
  /** A couple of 30 without children. */
  function couple() {
    const world = generateWorld(1);
    const [a, b] = world.members.filter(isHuman);
    Object.assign(a, { age: 30, sex: "male", spouseId: b.id, parentIds: [] });
    Object.assign(b, { age: 30, sex: "female", spouseId: a.id, parentIds: [] });
    world.members = [a, b];
    return { world, a, b };
  }

  it("a widowed person stays a husband or wife, and may marry again after a year", () => {
    const { world, a, b } = couple();
    world.members = [a];
    const diedYear = yearOf(world.minutes);
    world.ancestors.push({ id: b.id, name: b.name, role: "妻", sex: "female", generation: 2, parentIds: [], bornYear: 0, diedYear, ageAtDeath: 30 });
    updateRoles(world);
    expect(a.role).toBe("夫");
    const weddings: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const copy = structuredClone(world);
      const rng = createRng(seed);
      for (let year = 1; year <= 6; year++) {
        copy.minutes += 4 * 1440;
        passYear(copy, rng);
        if (copy.members.find((m) => m.id === a.id)?.spouseId !== b.id) {
          weddings.push(year);
          break;
        }
      }
    }
    expect(weddings.length).toBeGreaterThan(0);
    expect(Math.min(...weddings)).toBeGreaterThan(1);
  });

  it("whoever talks with a person who falls ill does not go on talking to nobody", () => {
    const { world, a, b } = couple();
    Object.assign(a, { action: "talk", partnerId: b.id, remaining: 20 });
    Object.assign(b, { action: "talk", partnerId: a.id, remaining: 20 });
    applyGodEvent(world, createRng(1), "cold", a.id);
    expect(a).toMatchObject({ action: "rest", partnerId: undefined });
    expect(b).toMatchObject({ remaining: 0, partnerId: undefined });
  });

  it("a wish for gardening needs a garden", () => {
    const { world, a } = couple();
    world.minutes = 10 * 60;
    world.weather = "晴れ";
    a.intent = { day: 1, action: "garden", label: "庭仕事" };
    world.home = makeHome("アパート", "郊外", 0);
    expect(scoreActions(world, a).garden).toBeUndefined();
    world.home = makeHome("一戸建て", "郊外", 0);
    expect(scoreActions(world, a).garden).toBeGreaterThan(0);
  });
});
