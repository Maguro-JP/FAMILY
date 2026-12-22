import { describe, expect, it } from "vitest";
import { generateWorld } from "./family";
import { obeyGod, readOrder, runDueOrders } from "./god";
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
