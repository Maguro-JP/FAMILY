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
import type { Choice, Member, World } from "./types";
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
  return next;
}

/**
 * The AI god looks at the family once a day and sometimes stirs things up,
 * so life keeps changing even when nobody is watching.
 */
export function aiGodTurn(world: World, rng: Rng): void {
  if (rng() >= 0.35) return;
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

/** Applies one event to the world in place. */
export function applyGodEvent(next: World, rng: Rng, id: string): void {
  const everyone = (change: Parameters<typeof feel>[1]) => next.members.forEach((m) => feel(m, change));
  switch (id) {
    case "lottery": {
      const lucky = pick(rng, humansOf(next));
      next.money.savings += 300;
      if (lucky) {
        feel(lucky, { joy: 40 });
        remember(lucky, "宝くじが当たった", next.minutes);
      }
      everyone({ joy: 15 });
      say(next, `${lucky?.name ?? "家族"}の宝くじが当たりました！300万円です。`, lucky?.id);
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
      const m = pick(rng, humansOf(next).filter((x) => x.sickDays === 0));
      if (m) {
        m.sickDays = 2;
        m.action = "rest";
        m.room = "bedroom";
        m.remaining = 240;
        feel(m, { worry: 15, joy: -15 });
        say(next, `風邪がはやり、${m.name}が寝込みました。`, m.id);
      }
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
      const worker = next.members.find((m) => m.job && m.job.income > 0);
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
