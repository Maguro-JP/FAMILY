/**
 * The watcher can act as the god of this world: start an event, or judge a
 * member's big choice. Every action here is a plain rule on the world, so the
 * same code can later run on a server.
 */
import { applyChoice, newJob } from "./economy";
import { isHuman, isPet } from "./family";
import { feel, learn } from "./mind";
import { remember } from "./persona";
import { pick, type Rng } from "./random";
import type { Choice, GodPolicy, Member, World } from "./types";
import { pushLog } from "./world";

export interface GodEvent {
  id: string;
  label: string;
  icon: string;
  /** Short note for the button tooltip. */
  note: string;
}

export const GOD_EVENTS: GodEvent[] = [
  { id: "lottery", label: "宝くじ", icon: "🎫", note: "家計に300万円" },
  { id: "bonus", label: "ボーナス", icon: "💴", note: "働く人の年収が少し上がる" },
  { id: "expense", label: "急な出費", icon: "🧾", note: "家計から150万円" },
  { id: "typhoon", label: "台風", icon: "🌀", note: "天気が台風になり、みんな不安に" },
  { id: "snow", label: "大雪", icon: "❄", note: "天気が雪になる" },
  { id: "quake", label: "地震", icon: "⚠️", note: "家族がおびえる。修理代がかかる" },
  { id: "cold", label: "風邪の流行", icon: "🤧", note: "誰かが寝込む" },
  { id: "heal", label: "病気が治る", icon: "💊", note: "寝込んでいる人が元気になる" },
  { id: "visitor", label: "来客", icon: "🚪", note: "家にいる人がうれしくなる" },
  { id: "offer", label: "仕事の誘い", icon: "📨", note: "働く人に転職の選択が来る" },
  { id: "rumor", label: "うわさ話", icon: "🗞", note: "家族に新しい知識が広まる" },
];

const RUMORS = ["駅前に新しいパン屋ができた", "来月お祭りがある", "川の向こうに星がよく見える丘がある", "商店街で福引きをやっている"];

function say(world: World, text: string, memberId?: string): void {
  pushLog(world, { at: world.minutes, memberId, text, kind: "event" });
}

function humansOf(world: World): Member[] {
  return world.members.filter(isHuman);
}

/** The watcher starts an event. Works on a copy and returns the new world. */
export function runGodEvent(world: World, rng: Rng, id: string): World {
  const next: World = structuredClone(world);
  const event = GOD_EVENTS.find((e) => e.id === id);
  if (event) pushLog(next, { at: next.minutes, text: `神さま（あなた）が「${event.label}」を起こしました。`, kind: "system" });
  applyGodEvent(next, rng, id);
  const outcome = next.log.at(-1)?.text ?? "";
  if (event) next.godChat = [...(next.godChat ?? []), { from: "god" as const, text: `「${event.label}」を起こした。${outcome}`, at: next.minutes }].slice(-40);
  return next;
}

/**
 * The AI god looks at the family once a day and sometimes stirs things up,
 * so life keeps changing even when nobody is watching.
 */
export function aiGodTurn(world: World, rng: Rng): void {
  const policy = world.godPolicy ?? "normal";
  if (rng() >= POLICY_CHANCE[policy]) return;
  if (policy !== "normal") {
    applyGodEvent(world, rng, pick(rng, POLICY_POOL[policy]));
    return;
  }
  const members = world.members.filter(isHuman);
  if (members.length === 0) return;
  const avg = (f: (m: Member) => number) => members.reduce((s, m) => s + f(m), 0) / members.length;
  const season = Math.floor(world.minutes / 1440) % 4;
  const pool: string[] = ["visitor", "rumor", "cold", "offer"];
  if (avg((m) => m.needs.fun) < 45 || avg((m) => m.feelings.sorrow) > 40) pool.push("visitor", "lottery");
  if (world.money.savings > 1000) pool.push("expense", "expense");
  if (world.money.savings < 0) pool.push("bonus", "bonus");
  if (season === 1) pool.push("typhoon");
  if (season === 3) pool.push("snow", "cold");
  if (rng() < 0.05) pool.push("quake");
  applyGodEvent(world, rng, pick(rng, pool));
}

/** Applies one event to the world in place. `targetId` picks who it happens to, when it matters. */
export function applyGodEvent(next: World, rng: Rng, id: string, targetId?: string): void {
  const target = next.members.find((m) => m.id === targetId && isHuman(m));
  const everyone = (change: Parameters<typeof feel>[1]) => next.members.forEach((m) => feel(m, change));
  switch (id) {
    case "lottery": {
      const people = humansOf(next);
      if (people.length === 0) {
        say(next, "宝くじに当たる人がいないので、何も起こりませんでした。");
        break;
      }
      const lucky = target ?? pick(rng, people);
      next.money.savings += 300;
      feel(lucky, { joy: 40 });
      remember(lucky, "宝くじが当たった", next.minutes);
      everyone({ joy: 15 });
      say(next, `${lucky.name}の宝くじが当たりました！300万円です。`, lucky.id);
      break;
    }
    case "bonus":
      for (const m of next.members) if (m.job && m.job.income > 0) m.job = { ...m.job, income: Math.round(m.job.income * 1.08) };
      next.money.savings += 50;
      everyone({ joy: 10 });
      say(next, "思いがけないボーナスが出ました。");
      break;
    case "expense":
      next.money.savings -= 150;
      everyone({ worry: 15 });
      say(next, `${pick(rng, ["給湯器が壊れ", "車の修理が必要になり", "屋根の修理が必要になり"])}、150万円かかりました。`);
      break;
    case "typhoon":
      next.weather = "台風";
      everyone({ worry: 20 });
      say(next, "大きな台風がやってきました。");
      break;
    case "snow":
      next.weather = "雪";
      everyone({ joy: 5 });
      say(next, "一面の大雪になりました。");
      break;
    case "quake":
      next.money.savings -= 60;
      everyone({ worry: 30, joy: -10 });
      for (const m of humansOf(next)) remember(m, "大きな地震があった", next.minutes);
      say(next, "大きな地震がありました。家族は無事ですが、修理代がかかりました。");
      break;
    case "cold": {
      const healthy = humansOf(next).filter((x) => x.sickDays === 0);
      if (!target && healthy.length === 0) {
        say(next, "風邪をひく元気な人がいないので、何も起こりませんでした。");
        break;
      }
      const m = target ?? pick(rng, healthy);
      m.sickDays = 2;
      m.action = "rest";
      m.room = "bedroom";
      m.remaining = 240;
      feel(m, { worry: 15, joy: -15 });
      say(next, `風邪がはやり、${m.name}が寝込みました。`, m.id);
      break;
    }
    case "heal": {
      const ill = humansOf(next).filter((m) => m.sickDays > 0 && (!target || m === target));
      if (ill.length === 0) {
        say(next, `${target ? `${target.name}は寝込んでいない` : "寝込んでいる人がいない"}ので、何も起こりませんでした。`);
        break;
      }
      for (const m of ill) {
        m.sickDays = 0;
        if (m.action === "rest") m.remaining = 0; // up at the next minute
        feel(m, { joy: 15, worry: -15 });
      }
      say(next, `${ill.map((m) => m.name).join("と")}の具合がよくなりました。`, ill[0].id);
      break;
    }
    case "visitor": {
      const home = next.members.filter((m) => m.room !== "outside");
      for (const m of home) {
        feel(m, { joy: 12 });
        m.needs.social = Math.min(100, m.needs.social + 30);
      }
      say(next, `${pick(rng, ["となりのおばあさん", "昔の同級生", "遠い親戚", "郵便屋さん"])}が訪ねてきました。`);
      break;
    }
    case "offer": {
      const worker = target?.job && target.job.income > 0 ? target : next.members.find((m) => m.job && m.job.income > 0);
      if (!worker || next.pendingChoice) {
        say(next, "仕事の誘いは届きませんでした。");
        break;
      }
      const offer = newJob(rng, next.home.area);
      next.pendingChoice = {
        id: `c${next.minutes}`,
        memberId: worker.id,
        topic: `${offer.title}の仕事に誘われた（年収${offer.income}万円）`,
        options: [
          { id: `job:${offer.title}:${offer.income}`, label: "転職する" },
          { id: "keep", label: "今の仕事を続ける" },
        ],
        fallback: worker.personality.curious > 0.6 ? `job:${offer.title}:${offer.income}` : "keep",
        deadline: next.minutes + 60,
      };
      say(next, `${worker.name}に${offer.title}の仕事の誘いが来ました。`, worker.id);
      break;
    }
    case "rumor": {
      const text = pick(rng, RUMORS);
      for (const m of next.members) if (!isPet(m)) learn(m, text, "家族", next.minutes, "近所の人", "ニュース");
      say(next, `近所で「${text}」といううわさが広まっています。`);
      break;
    }
  }
}

/** Applies the member's answer to their pending choice. */
export function judgeChoice(world: World, rng: Rng, optionId: string): World {
  if (!world.pendingChoice) return world;
  const next: World = structuredClone(world);
  const choice = next.pendingChoice as Choice;
  const text = applyChoice(next, rng, optionId);
  if (text) pushLog(next, { at: next.minutes, memberId: choice.memberId, text, kind: "system" });
  return next;
}

const POLICY_CHANCE: Record<GodPolicy, number> = { normal: 0.35, calm: 0.12, harsh: 0.6, lucky: 0.5 };
const POLICY_POOL: Record<Exclude<GodPolicy, "normal">, string[]> = {
  calm: ["visitor", "rumor", "bonus"],
  harsh: ["expense", "cold", "typhoon", "quake", "offer", "expense"],
  lucky: ["lottery", "bonus", "visitor", "rumor", "bonus"],
};
export const POLICY_LABEL: Record<GodPolicy, string> = { normal: "おまかせ", calm: "穏やかに", harsh: "試練を多めに", lucky: "幸運を多めに" };

/** Words in the watcher's message that point to an event. */
const EVENT_WORDS: Record<string, string[]> = {
  lottery: ["宝くじ", "当て", "大金", "お金をあげ", "お金を授け"],
  bonus: ["ボーナス", "昇給", "給料を上げ", "給料をあげ"],
  expense: ["出費", "散財", "壊し", "壊れ", "お金を減ら"],
  typhoon: ["台風", "嵐"],
  snow: ["雪"],
  quake: ["地震"],
  cold: ["風邪", "病気", "熱を", "寝込"],
  visitor: ["来客", "お客", "訪ね", "遊びに来"],
  offer: ["転職", "仕事の誘い", "スカウト", "引き抜"],
  rumor: ["うわさ", "噂", "お祭り"],
  heal: ["治し", "直し", "治る", "治り", "治っ", "治せ", "治す", "元気にし", "元気にな", "元気に戻", "回復"],
};
const POLICY_WORDS: Record<GodPolicy, string[]> = {
  harsh: ["試練", "厳しく", "困らせ", "苦労", "鍛え"],
  calm: ["穏やか", "平和", "静か", "そっと", "何も起こさ"],
  lucky: ["幸せに", "幸運", "良いこと", "いいこと", "恵み"],
  normal: ["ふつう", "普通", "元に戻", "おまかせ", "任せる"],
};

export type GodPlan =
  /** `refused`: events the same message asks not to happen. */
  | { kind: "event"; eventId: string; memberId?: string; dueAt: number; refused?: string[] }
  | { kind: "policy"; policy: GodPolicy }
  | { kind: "refrain"; eventIds: string[] }
  | { kind: "unknown" };

/** "Do not ...": 〜しないで, 〜はやめて, 〜を止めて, 〜は困る. Not 〜してくれないで(しょうか), which asks for it. */
const REFUSAL =
  /(?<!てくれ|てもらえ|ていただけ|遠慮し|心配し|気にし)ないで|ないよう|ませんよう|なくて(いい|よい|大丈夫)|ない(ほう|方)が|たくない|[ほ欲]しくない|さずに|[すむるくうつ]な(?=$|[。、！!よ\s])|やめ|止め|とめて|[はがもと]困[るり]|いらない|要らない|不要|勘弁|だめ|ダメ|禁止|いけない|避け|防い/;
/** "Please do": what an event needs next to it to be wanted when the same message also refuses something. */
const REQUEST = /(?<![くい来])て(?!困|い[るた])|ほしい|欲しい|お願い|頼む|がいい|[をに]$/;
/** The request is complete here; what follows is about something else. */
const REQUEST_END = /(?<![く来])(て|ください|ほしい|欲しい|お願い|お願いします|頼む)[、。！!？?\s]/;

/** True when the message asks for something not to happen. */
export function asksNotTo(text: string): boolean {
  return REFUSAL.test(text);
}

/** Every event word in the message, with the words that follow it up to the next event word. */
function eventMentions(text: string): { id: string; rest: string }[] {
  const found = Object.entries(EVENT_WORDS)
    .flatMap(([id, words]) => words.flatMap((w) => [...text.matchAll(new RegExp(w, "g"))].map((m) => ({ id, start: m.index, end: m.index + w.length }))))
    .sort((a, b) => a.start - b.start);
  return found.map(({ id, end }) => {
    const rest = text.slice(end, found.find((f) => f.start >= end)?.start);
    const stop = rest.match(REQUEST_END);
    return { id, rest: stop ? rest.slice(0, stop.index! + stop[0].length) : rest };
  });
}

/** The way of acting the message asks for. Refusing trials means calm; refusing the others means no special way. */
function policyFrom(text: string): GodPolicy | undefined {
  const found = (Object.entries(POLICY_WORDS) as [GodPolicy, string[]][])
    .flatMap(([policy, words]) => words.flatMap((w) => [...text.matchAll(new RegExp(w, "g"))].map((m) => ({ policy, word: w, start: m.index, end: m.index + w.length }))))
    .sort((a, b) => a.start - b.start);
  const read = found.map(({ policy, word, end }, i) => {
    const rest = text.slice(end, found[i + 1]?.start);
    return { policy, refused: policy !== "normal" && word !== "何も起こさ" && asksNotTo(rest) };
  });
  const wanted = read.find((r) => !r.refused);
  if (wanted) return wanted.policy;
  if (read.length === 0) return undefined;
  return read.some((r) => r.policy === "harsh") ? "calm" : "normal";
}

/** When the watcher wants it: now, tonight, tomorrow, next season, next year, or N days later. */
export function whenFrom(text: string, now: number): number {
  const dayStart = Math.floor(now / 1440) * 1440;
  const days = text.match(/(\d+)\s*日後/);
  if (days) return dayStart + Number(days[1]) * 1440 + 9 * 60;
  if (/来年/.test(text)) return (Math.floor(now / (4 * 1440)) + 1) * 4 * 1440 + 9 * 60;
  if (/来季|次の季節|明日/.test(text)) return dayStart + 1440 + 9 * 60;
  if (/今夜|今晩|夜に/.test(text)) return Math.max(now, dayStart + 20 * 60);
  return now;
}

/** Reads the watcher's message with plain rules. The model may refine it, but this always works. */
export function readOrder(world: World, text: string): GodPlan {
  // 「風邪を治して」 names the illness only to say what to heal; 「治ったら」 and 「元気にしてる？」 do not ask for healing.
  const mentions = eventMentions(text)
    .filter((m) => m.id !== "heal" || !/^(た|てい?る)/.test(m.rest))
    .filter((m, i, all) => m.id !== "cold" || all[i + 1]?.id !== "heal" || asksNotTo(m.rest));
  // A wish about the god's way of acting, not about one event.
  const policy = mentions.length === 0 ? policyFrom(text) : undefined;
  if (policy) return { kind: "policy", policy };
  const refused = new Set(mentions.filter((m) => asksNotTo(m.rest)).map((m) => m.id));
  const eventId = Object.keys(EVENT_WORDS).find((id) => !refused.has(id) && mentions.some((m) => m.id === id && (refused.size === 0 || REQUEST.test(m.rest))));
  if (!eventId && refused.size > 0) {
    // 「台風と地震は起こさないで」 refuses both, though only the last one touches the refusal.
    const listed = mentions.filter((m) => refused.has(m.id) || /^(と|や|も|、|・|とか)+$/.test(m.rest));
    return { kind: "refrain", eventIds: [...new Set(listed.map((m) => m.id))] };
  }
  if (!eventId) return { kind: "unknown" };
  const member = [...world.members].sort((a, b) => b.name.length - a.name.length).find((m) => text.includes(m.name));
  return { kind: "event", eventId, memberId: member?.id, dueAt: whenFrom(text, world.minutes), ...(refused.size > 0 && { refused: [...refused] }) };
}

/** Applies a plan from the god chat. Works on a copy; returns the new world. */
export function obeyGod(world: World, text: string, plan: GodPlan, reply: string): World {
  const next: World = structuredClone(world);
  const chat = next.godChat ?? [];
  chat.push({ from: "you", text, at: next.minutes }, { from: "god", text: reply, at: next.minutes });
  next.godChat = chat.slice(-40);
  const refused = plan.kind === "refrain" ? plan.eventIds : plan.kind === "event" ? (plan.refused ?? []) : [];
  if (refused.length > 0) next.godOrders = next.godOrders?.filter((o) => !refused.includes(o.eventId));
  if (plan.kind === "policy") {
    next.godPolicy = plan.policy;
    pushLog(next, { at: next.minutes, text: `神さまの方針が「${POLICY_LABEL[plan.policy]}」になりました。`, kind: "system" });
  } else if (plan.kind === "event") {
    next.godOrders = [...(next.godOrders ?? []), { id: `o${next.minutes}-${chat.length}`, eventId: plan.eventId, memberId: plan.memberId, dueAt: plan.dueAt, text }];
  }
  return next;
}

/** Called every sim hour (and right after a chat): carries out orders whose time has come. */
export function runDueOrders(world: World, rng: Rng): void {
  const due = (world.godOrders ?? []).filter((o) => o.dueAt <= world.minutes);
  if (due.length === 0) return;
  world.godOrders = (world.godOrders ?? []).filter((o) => o.dueAt > world.minutes);
  for (const order of due) {
    const label = GOD_EVENTS.find((e) => e.id === order.eventId)?.label ?? order.eventId;
    pushLog(world, { at: world.minutes, text: `お告げのとおり、神さまが「${label}」を起こしました。`, kind: "system" });
    applyGodEvent(world, rng, order.eventId, order.memberId);
  }
}

/** The god's answer when the model is not available. */
export function godReplyFallback(world: World, plan: GodPlan): string {
  if (plan.kind === "unknown") return "ふむ…その願いはよく分からぬ。宝くじ、台風、来客など、起こしてほしいことを言うがよい。";
  if (plan.kind === "policy") return `よかろう。これからは「${POLICY_LABEL[plan.policy]}」この家を見守ろう。`;
  if (plan.kind === "refrain") {
    const ordered = world.godOrders?.some((o) => plan.eventIds.includes(o.eventId));
    return `承知した。${GOD_EVENTS.filter((e) => plan.eventIds.includes(e.id)).map((e) => `「${e.label}」`).join("")}は${ordered ? "取りやめよう" : "起こさずにおこう"}。`;
  }
  const label = GOD_EVENTS.find((e) => e.id === plan.eventId)?.label ?? "それ";
  const who = world.members.find((m) => m.id === plan.memberId)?.name;
  const when = plan.dueAt - world.minutes <= 60 ? "いますぐ" : plan.dueAt - world.minutes < 1440 ? "今夜" : "時が来たら";
  return `承知した。${when}${who ? `${who}に` : ""}「${label}」を授けよう。`;
}
