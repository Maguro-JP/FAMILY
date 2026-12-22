import { describe, expect, it } from "vitest";
import { generateWorld, isHuman } from "./family";
import { applyGodEvent, obeyGod, readOrder, runDueOrders } from "./god";
import { createRng } from "./random";
import { talkToGod } from "./voice";

const world = generateWorld(1);

describe("a wish that something should not happen", () => {
  it.each([
    "台風は起こさないで",
    "地震はやめて",
    "風邪をひかせないで",
    "台風を止めて",
    "地震は困る",
    "台風が来ると困ります",
    "地震を起こすな",
    "家族が病気になりませんように",
    "明日、台風を起こさないでください",
    "台風と地震は起こさないで",
    "台風！やめて",
    "台風は怖くて、やめてほしい",
    "病気の人がいるから、台風はやめて",
    "台風はやめて、家が壊れるから",
  ])("%s: no event is planned", (text) => {
    expect(readOrder(world, text).kind).not.toBe("event");
  });

  it("changes nothing in the world, and the set reply says so without asking the model", async () => {
    let asked = 0;
    const model = async () => {
      asked++;
      return "台風を授けよう。";
    };
    const { plan, reply } = await talkToGod(model, world, "台風と地震は起こさないで");
    expect(asked).toBe(0);
    expect(reply).toBe("承知した。「台風」「地震」は起こさずにおこう。");
    const next = obeyGod(world, "台風と地震は起こさないで", plan, reply);
    runDueOrders(next, createRng(1));
    expect({ ...next, godChat: undefined }).toEqual({ ...world, godChat: undefined });
  });

  it("does not let the model pick an event for a refusal the rules have no event word for", async () => {
    const { plan } = await talkToGod(async () => "台風", world, "天気を荒らさないで");
    expect(plan.kind).toBe("unknown");
  });
});

describe("taking a wish back", () => {
  const ask = async (w: typeof world, text: string) => {
    const { plan, reply } = await talkToGod(undefined, w, text);
    return { next: obeyGod(w, text, plan, reply), reply };
  };

  it("drops the order that was waiting, and only that one", async () => {
    let w = (await ask(world, "3日後に台風を起こして")).next;
    w = (await ask(w, "3日後に雪を降らせて")).next;
    const { next, reply } = await ask(w, "台風はやめて");
    expect(next.godOrders?.map((o) => o.eventId)).toEqual(["snow"]);
    expect(reply).toBe("承知した。「台風」は取りやめよう。");
  });

  it("also when the same message asks for something else", async () => {
    const w = (await ask(world, "3日後に台風を起こして")).next;
    const { next } = await ask(w, "台風はやめて、宝くじを当てて");
    expect(next.godOrders?.map((o) => o.eventId)).toEqual(["lottery"]);
  });
});

describe("a wish about the god's way of acting", () => {
  it.each([
    ["試練を与えて", "harsh"],
    ["試練はやめて", "calm"],
    ["厳しくしないで", "calm"],
    ["試練はやめて、幸運をあげて", "lucky"],
    ["穏やかに見守って", "calm"],
    ["何も起こさないで", "calm"],
    ["穏やかじゃなくていい", "normal"],
    ["幸運はもういらない", "normal"],
    ["元に戻して", "normal"],
  ])("%s: %s", (text, policy) => {
    expect(readOrder(world, text)).toEqual({ kind: "policy", policy });
  });
});

describe("a wish to heal", () => {
  it.each(["風邪を治して", "病気が早く治りますように", "早く元気にして", "台風はやめて、風邪を治して"])("%s: no one falls ill", (text) => {
    expect(readOrder(world, text)).toMatchObject({ kind: "event", eventId: "heal" });
  });

  it.each([["風邪が治ったら宝くじを当てて", "lottery"], ["風邪をひかせて", "cold"]])("%s: %s", (text, eventId) => {
    expect(readOrder(world, text)).toMatchObject({ kind: "event", eventId });
  });

  it("heals the ill, and does nothing when nobody is", () => {
    const ill = structuredClone(world);
    const [first, second] = ill.members.filter(isHuman);
    for (const m of [first, second]) Object.assign(m, { sickDays: 2, action: "rest", remaining: 200 });
    applyGodEvent(ill, createRng(1), "heal", first.id);
    expect([first.sickDays, second.sickDays]).toEqual([0, 2]);
    applyGodEvent(ill, createRng(1), "heal");
    expect(second.sickDays).toBe(0);
    const members = structuredClone(ill.members);
    applyGodEvent(ill, createRng(1), "heal");
    expect(ill.members).toEqual(members);
  });
});

describe("a wish that something should happen still works", () => {
  it.each([
    ["台風を起こして", "typhoon"],
    ["台風を起こしてくれないでしょうか", "typhoon"],
    ["雪を降らせてくれない？", "snow"],
    ["遠慮しないで地震を起こして", "quake"],
    ["宝くじを当てて。お金がなくて困る", "lottery"],
    ["宝くじを当てて、無駄遣いはやめて", "lottery"],
    ["台風", "typhoon"],
    ["台風はやめて、宝くじを当てて", "lottery"],
    ["宝くじを当てて、台風は起こさないで", "lottery"],
    ["台風はやめて雪にして", "snow"],
  ])("%s: %s", (text, eventId) => {
    expect(readOrder(world, text)).toMatchObject({ kind: "event", eventId, dueAt: world.minutes });
  });
});
