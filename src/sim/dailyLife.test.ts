import { describe, expect, it } from "vitest";
import { generateWorld, isPet } from "./family";
import { createRng } from "./random";
import { actionLabel, chooseAction, dayOf, isWeekend, scoreActions, tick } from "./world";
import type { World } from "./types";

/** Runs a few families and hands over the world before and after every 5 minutes. */
function watch(days: number, look: (before: World, after: World, talkedTo: string[]) => void): void {
  for (let seed = 1; seed <= 4; seed++) {
    const rng = createRng(seed);
    let world = generateWorld(seed);
    for (let i = 0; i < (days * 1440) / 5; i++) {
      const { world: next, events } = tick(world, rng, 5);
      look(world, next, events.flatMap((e) => (e.type === "talk" ? [e.listenerId] : [])));
      world = next;
    }
  }
}

describe("毎日の暮らし", () => {
  it("今日したいことは、1 回始めたら、もう強く引かれない", () => {
    const world = generateWorld(1);
    world.minutes = 14 * 60;
    const member = world.members.find((m) => m.job)!;
    member.intent = { day: dayOf(world.minutes), action: "hobby", label: "趣味" };
    const wished = scoreActions(world, member).hobby!;
    member.intent.done = true;
    expect(wished - scoreActions(world, member).hobby!).toBe(35);

    let begun = 0;
    watch(3, (_, after) => {
      for (const m of after.members) {
        if (m.intent?.day !== dayOf(after.minutes) || m.action !== m.intent.action) continue;
        begun++;
        expect(m.intent.done).toBe(true);
      }
    });
    expect(begun).toBeGreaterThan(0);
  });

  it("食事・料理・休養の途中の人には、話しかけない", () => {
    let talks = 0;
    watch(6, (before, _, talkedTo) => {
      for (const id of talkedTo) {
        const listener = before.members.find((m) => m.id === id);
        if (!listener || listener.remaining <= 5) continue; // finished by itself within this step
        talks++;
        expect(["eat", "cook", "rest"]).not.toContain(listener.action);
      }
    });
    expect(talks).toBeGreaterThan(0);
  });

  it("学校と会社のできごとは、その日に行った人にだけ起きる", () => {
    const school = /は(学校で「|テストで満点|友達とけんか|新しい友達|先生に|宿題を)/;
    const office = /は(仕事で|昇進が決まった|残業で|同僚と)/;
    let seen = 0;
    watch(14, (before, after) => {
      for (const entry of after.log.filter((e) => e.at > before.minutes && e.kind === "event")) {
        const m = after.members.find((x) => x.id === entry.memberId);
        const place = school.test(entry.text) ? "school" : office.test(entry.text) ? "work" : null;
        if (!m || !place) continue;
        seen++;
        expect(isWeekend(after.minutes)).toBe(false);
        expect(m.attended?.[place]).toBe(dayOf(after.minutes));
      }
    });
    expect(seen).toBeGreaterThan(0);
  }, 20_000);

  it("天気で外出が変わる", () => {
    const world = generateWorld(1);
    world.minutes = 5 * 1440 + 13 * 60; // a Saturday afternoon
    const parent = world.members.find((m) => m.job && !isPet(m))!;
    const child = { ...structuredClone(parent), role: "息子" as const, age: 8, job: undefined };
    const at = (weather: World["weather"], who = parent) => scoreActions({ ...world, weather }, who);
    expect(at("台風").shop).toBeUndefined(); // nobody goes out in a typhoon
    expect(at("雨").shop!).toBeLessThan(at("晴れ").shop!); // in the rain some still do
    expect(at("雨", child).play).toBeUndefined();
    expect(at("雪", child).play!).toBeGreaterThan(at("晴れ", child).play!);
    expect(at("猛暑", child).play!).toBeLessThan(at("晴れ", child).play!);
  });

  it("仕事を探している人は、出勤しない", () => {
    const world = generateWorld(1);
    world.minutes = 8 * 60;
    const member = world.members.find((m) => m.job && !isPet(m))!;
    member.attended = undefined;
    expect(chooseAction(world, member, createRng(1))).toBe("work");
    member.job = { ...member.job!, income: 0 };
    expect(chooseAction(world, member, createRng(1))).not.toBe("work");
  });

  it("プールで遊ぶのは、夏の雨でない昼の、庭のある家の子どもだけで、雨が降ったらやめる", () => {
    const world = generateWorld(1);
    const child = world.members.find((m) => !isPet(m) && m.role !== "ロボット")!;
    Object.assign(child, { age: 4, sickDays: 0, job: undefined });
    world.home = { ...world.home, rooms: ["bedroom", "kitchen", "living", "garden"] };
    world.minutes = 1440 + 14 * 60;
    const score = (more: Partial<World>) => scoreActions({ ...world, weather: "晴れ", ...more }, child).splash;
    expect(score({})).toBeGreaterThan(0);
    expect(score({ weather: "猛暑" })!).toBeGreaterThan(score({})!);
    expect(score({ weather: "雨" })).toBeUndefined();
    expect(score({ minutes: 14 * 60 })).toBeUndefined();
    expect(score({ home: { ...world.home, rooms: ["bedroom", "kitchen", "living"] } })).toBeUndefined();
    child.age = 30;
    expect(score({})).toBeUndefined();

    Object.assign(child, { age: 4, action: "splash", room: "garden", remaining: 40 });
    const after = tick({ ...world, weather: "雨" }, createRng(1), 1).world;
    expect(after.members.find((m) => m.id === child.id)!.action).not.toBe("splash");
  });

  it("庭の手入れは、秋だけ、落ち葉をはくという言葉になる", () => {
    const noon = 12 * 60;
    const words = [0, 1, 2, 3].map((day) => actionLabel("garden", day * 1440 + noon));
    expect(words.filter((w) => w.includes("落ち葉"))).toEqual([words[2]]);
  });

  it("雪だるまは、雪の日に、庭のある家の子どもが 1 日に 1 回だけ作る", () => {
    const world = generateWorld(1);
    const child = world.members.find((m) => !isPet(m) && m.role !== "ロボット")!;
    Object.assign(child, { age: 4, sickDays: 0, job: undefined, snowman: undefined });
    world.home = { ...world.home, rooms: ["bedroom", "kitchen", "living", "garden"] };
    world.minutes = 3 * 1440 + 14 * 60;
    const score = (more: Partial<World>) => scoreActions({ ...world, weather: "雪", ...more }, child).snowman;
    expect(score({})).toBeGreaterThan(0);
    expect(score({ weather: "晴れ" })).toBeUndefined();
    expect(score({ home: { ...world.home, rooms: ["bedroom", "kitchen", "living"] } })).toBeUndefined();
    child.snowman = dayOf(world.minutes);
    expect(score({})).toBeUndefined();
    expect(score({ minutes: world.minutes + 1440 })).toBeGreaterThan(0);
  });

  it("料理を手伝うのは、だれかが料理をしているあいだだけで、1 日に 1 回", () => {
    const world = generateWorld(1);
    const [cook, child] = world.members.filter((m) => !isPet(m) && m.role !== "ロボット");
    Object.assign(child, { age: 8, sickDays: 0, job: undefined, helped: undefined });
    world.minutes = 18 * 60 + 10;
    for (const m of world.members) Object.assign(m, { action: "idle", remaining: 60, partnerId: undefined });
    expect(scoreActions(world, child).help).toBeUndefined();
    Object.assign(cook, { action: "cook", room: "kitchen" });
    expect(scoreActions(world, child).help).toBeGreaterThan(0);
    expect(scoreActions({ ...world }, { ...child, helped: dayOf(world.minutes) }).help).toBeUndefined();
    Object.assign(child, { action: "help", room: "kitchen" });
    const helper = () => tick(world, createRng(1), 1).world.members.find((m) => m.id === child.id)!;
    expect(helper().action).toBe("help");
    cook.action = "tv";
    expect(helper().action).not.toBe("help");
  });
});
