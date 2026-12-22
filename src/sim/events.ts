import { aiGodTurn, runDueOrders } from "./god";
import { applyChoice } from "./economy";
import { isElder, isHuman, isPet, isRobot, YEAR_DAYS } from "./family";
import { feel, learn, moodLabel } from "./mind";
import { defaultIntent, remember } from "./persona";
import { pick, type Rng } from "./random";
import type { LogEntry, Member, NewsItem, Weather, World } from "./types";

/**
 * Things that happen to the family from outside: weather, seasonal outings,
 * illness, visitors, small luck and trouble, earthquakes, birthdays, and the
 * 19:00 TV news. Each one moves feelings and may leave knowledge or a thought.
 *
 * Thoughts are requested as events so the window can ask Qwen to put them in
 * words; `fallback` is used when Qwen is not running or while catching up.
 */

export interface ThoughtRequest {
  type: "thought";
  memberId: string;
  /** What the thought is about, given to the model. */
  about: string;
  /** Ready-made thought used without the model. */
  fallback: string;
}

/** Ask one member (as their own agent) what they want to do today. */
export interface PlanRequest {
  type: "plan";
  memberId: string;
}

/** A member has a big choice to make; the model may answer before the deadline. */
export interface DecisionRequest {
  type: "decision";
  choiceId: string;
  memberId: string;
}

export type Emit = (request: ThoughtRequest | PlanRequest | DecisionRequest) => void;

const MAX_NEWS = 30;

const WEATHER_BY_SEASON: Weather[][] = [
  ["晴れ", "晴れ", "晴れ", "晴れ", "くもり", "くもり", "雨", "雨"],
  ["晴れ", "晴れ", "晴れ", "猛暑", "猛暑", "猛暑", "雨", "雨", "台風"],
  ["晴れ", "晴れ", "晴れ", "くもり", "くもり", "雨", "雨", "台風"],
  ["晴れ", "晴れ", "くもり", "くもり", "雪", "雪", "雪", "雨"],
];

const OUTINGS = ["お花見", "夏祭り", "紅葉狩り", "イルミネーション見物"];
const OUTING_MEMORIES = [
  "お花見で見た満開の桜がきれいだった",
  "夏祭りの花火が大きかった",
  "紅葉狩りで赤や黄色の山を見た",
  "冬の夜のイルミネーションがまぶしかった",
];

const LUCK = ["宝くじで300円当たった", "四つ葉のクローバーを見つけた", "商店街の福引でお米が当たった", "大きな虹を見た", "道で落とし物を届けてお礼を言われた"];
const TROUBLE = ["お皿を割ってしまった", "雨漏りが見つかった", "停電してしまった", "洗濯機が動かなくなった", "冷蔵庫の中身を腐らせてしまった"];
const VISITORS = ["親戚のおばさん", "近所の人", "昔の友達", "遠方のいとこ", "町内会の人"];

const SCHOOL_HAPPENINGS: [string, Parameters<typeof feel>[1]][] = [
  ["テストで満点をとった", { joy: 30 }],
  ["友達とけんかした", { sorrow: 25 }],
  ["新しい友達ができた", { joy: 25 }],
  ["先生にほめられた", { joy: 20 }],
  ["宿題を忘れて怒られた", { sorrow: 10, worry: 15 }],
];
const WORK_HAPPENINGS: [string, Parameters<typeof feel>[1]][] = [
  ["仕事でほめられた", { joy: 25 }],
  ["仕事で大きな失敗をした", { worry: 30, sorrow: 10 }],
  ["残業で疲れ切った", { worry: 10, sorrow: 10 }],
  ["同僚とおいしいお店を見つけた", { joy: 15 }],
];

/** Plain, well-known facts learned at school. */
const SCHOOL_FACTS = [
  "光は1秒で地球を7周半する",
  "水は100度で沸騰する",
  "月は地球のまわりを約27日で回っている",
  "植物は光を使って養分を作る",
  "日本でいちばん高い山は富士山",
  "地球は太陽のまわりを1年で回る",
  "虹は7色に見える",
  "クジラは魚ではなく哺乳類",
  "雷の光と音のずれで距離がわかる",
  "1キロメートルは1000メートル",
  "氷は水に浮く",
  "人の体のおよそ6割は水",
  "火星は赤く見える惑星",
  "音は空気より水の中を速く伝わる",
];

/** Made-up headlines of the world itself. No real people or organizations. */
const NEWS_PARTS = {
  place: ["港町", "山あいの村", "北の町", "となり町", "湖のほとりの町", "海辺の市"],
  thing: ["新しい星", "古い土器", "めずらしい蝶", "温泉", "化石", "大きな桜の木"],
  planet: ["火星", "木星の衛星", "土星の環", "月の裏側"],
  sport: ["野球", "サッカー", "駅伝", "卓球", "相撲"],
  food: ["キャベツ", "お米", "卵", "サンマ", "みかん"],
  tech: ["家庭用ロボット", "空飛ぶ配達車", "しゃべる冷蔵庫", "自動で動くバス"],
};
const NEWS_TEMPLATES: ((r: Rng) => string)[] = [
  (r) => `${pick(r, NEWS_PARTS.place)}で${pick(r, NEWS_PARTS.thing)}が見つかる`,
  (r) => `探査機が${pick(r, NEWS_PARTS.planet)}の新しい写真を送ってくる`,
  (r) => `${pick(r, NEWS_PARTS.place)}の高校が${pick(r, NEWS_PARTS.sport)}の大会で初優勝`,
  (r) => `${pick(r, NEWS_PARTS.food)}の値段が${r() < 0.5 ? "上がる" : "下がる"}見込み`,
  (r) => `${pick(r, NEWS_PARTS.tech)}が${pick(r, NEWS_PARTS.place)}で試験運用を開始`,
  (r) => `${pick(r, NEWS_PARTS.place)}で100歳の誕生日を祝う会`,
  (r) => `${pick(r, NEWS_PARTS.place)}の動物園で赤ちゃんパンダが誕生`,
];
const WORRYING_WORDS = ["地震", "事故", "台風", "火事", "値上げ", "上がる", "大雨", "感染", "事件", "被害"];

function say(world: World, text: string, kind: LogEntry["kind"], memberId?: string): void {
  world.log.push({ at: world.minutes, memberId, text, kind });
  if (world.log.length > 300) world.log.splice(0, world.log.length - 300);
}

function season(world: World): number {
  return Math.floor(world.minutes / 1440) % YEAR_DAYS;
}

function atHome(m: Member): boolean {
  return m.room !== "outside" && m.action !== "sleep";
}

function humans(world: World): Member[] {
  return world.members.filter(isHuman);
}

function everyone(world: World, change: Parameters<typeof feel>[1]): void {
  for (const m of world.members) feel(m, change);
}

/** Called once for every simulated hour that begins. */
export function onHour(world: World, rng: Rng, hour: number, emit: Emit): void {
  runDueOrders(world, rng);
  if (hour === 13) aiGodTurn(world, rng);
  // A choice nobody answered in time is made by character alone.
  if (world.pendingChoice && world.minutes >= world.pendingChoice.deadline) {
    const text = applyChoice(world, rng, world.pendingChoice.fallback);
    if (text) say(world, text, "system");
  }
  switch (hour) {
    case 0:
      newDay(world, rng);
      break;
    case 3:
      if (rng() < 0.004) earthquake(world, rng, emit);
      break;
    case 7:
      illness(world, rng, emit);
      plans(world, rng, emit);
      break;
    case 10:
      if (rng() < 0.35) outing(world, rng, emit);
      break;
    case 15:
      afternoon(world, rng, emit);
      break;
    case 16:
      schoolAndWork(world, rng, emit);
      break;
    case 18:
      birthdays(world, rng, emit);
      break;
    case 19:
      news(world, rng, emit);
      break;
  }
}

function newDay(world: World, rng: Rng): void {
  world.weather = pick(rng, WEATHER_BY_SEASON[season(world)]);
  const effects: Partial<Record<Weather, Parameters<typeof feel>[1]>> = {
    晴れ: { joy: 4 },
    雨: { joy: -4 },
    台風: { worry: 20 },
    猛暑: { joy: -3, worry: 5 },
    雪: { joy: 3 },
  };
  everyone(world, effects[world.weather] ?? {});
  say(world, `今日の天気は${world.weather}。`, "event");
  for (const m of world.members) {
    if (m.sickDays > 0) {
      m.sickDays -= 1;
      if (m.sickDays === 0) {
        feel(m, { joy: 15, worry: -15 });
        say(world, `${m.name}の具合がよくなりました。`, "event", m.id);
      }
    }
  }
}

function illness(world: World, rng: Rng, emit: Emit): void {
  const winter = season(world) === 3;
  for (const m of humans(world)) {
    if (m.sickDays > 0) continue;
    const chance = (isElder(m) ? 0.04 : 0.015) * (winter ? 2 : 1);
    if (rng() >= chance) continue;
    m.sickDays = 1 + Math.floor(rng() * 2);
    m.action = "rest";
    m.room = "bedroom";
    m.remaining = 240;
    feel(m, { worry: 15, joy: -15 });
    say(world, `${m.name}が熱を出して寝込みました。`, "event", m.id);
    const carer = pick(rng, world.members.filter((o) => o.id !== m.id && isHuman(o) && o.age >= 10).concat(m));
    for (const o of world.members) if (o.id !== m.id) feel(o, { worry: 10 });
    emit({ type: "thought", memberId: carer.id, about: `${m.name}が熱を出して寝込んだ`, fallback: carer.id === m.id ? "早く元気になりたい。" : `${m.name}、早くよくなるといいな。` });
  }
}

/**
 * Every morning each member sets a wish for the day from their persona.
 * One member a day (in turn) is also asked through the model, as their own agent.
 */
function plans(world: World, rng: Rng, emit: Emit): void {
  const day = Math.floor(world.minutes / 1440) + 1;
  const people = humans(world).filter((m) => m.age >= 4 && m.sickDays === 0);
  for (const m of people) {
    const choice = defaultIntent(m, rng);
    m.intent = { day, action: choice.action, label: choice.label };
  }
  if (people.length > 0) emit({ type: "plan", memberId: people[day % people.length].id });
}

function outing(world: World, rng: Rng, emit: Emit): void {
  const s = season(world);
  const name = OUTINGS[s];
  if (["雨", "雪", "台風"].includes(world.weather)) {
    if (rng() < 0.5) {
      everyone(world, { joy: -8 });
      say(world, `${world.weather}で${name}は中止になりました。`, "event");
    }
    return;
  }
  const going = world.members.filter((m) => m.room !== "outside" && m.action !== "sleep" && m.sickDays === 0 && !isRobot(m));
  if (going.length < 2) return;
  for (const m of going) {
    m.action = "outing";
    m.room = "outside";
    m.remaining = 150;
    feel(m, { joy: 25, worry: -10 });
    if (!isPet(m)) remember(m, OUTING_MEMORIES[s], world.minutes);
  }
  say(world, `${going.map((m) => m.name).join("、")}で${name}に出かけました。`, "event");
  const who = pick(rng, going.filter((m) => !isPet(m)).length ? going.filter((m) => !isPet(m)) : going);
  if (!isPet(who)) emit({ type: "thought", memberId: who.id, about: `家族で${name}に出かけた`, fallback: `みんなで${name}に来られてよかった。` });
}

function afternoon(world: World, rng: Rng, emit: Emit): void {
  const home = world.members.filter(atHome);
  const r = rng();
  if (r < 0.07 && home.length > 0) {
    const visitor = pick(rng, VISITORS);
    for (const m of home) feel(m, { joy: 10 });
    for (const m of home) m.needs.social = Math.min(100, m.needs.social + 30);
    say(world, `${visitor}が遊びに来ました。`, "event");
    const host = home.find((m) => !isPet(m));
    if (host) emit({ type: "thought", memberId: host.id, about: `${visitor}が家に遊びに来た`, fallback: `${visitor}と話せて楽しかった。` });
  } else if (r < 0.12) {
    if (humans(world).length === 0) return;
    const lucky = pick(rng, humans(world));
    const what = pick(rng, LUCK);
    feel(lucky, { joy: 25 });
    say(world, `${lucky.name}は${what}。`, "event", lucky.id);
    emit({ type: "thought", memberId: lucky.id, about: `${what}`, fallback: "今日はついてるな。" });
  } else if (r < 0.18) {
    const what = pick(rng, TROUBLE);
    everyone(world, { worry: 10 });
    say(world, `${what}。`, "event");
    const robot = world.members.find(isRobot);
    if (robot) {
      everyone(world, { worry: -10 });
      feel(robot, { joy: 20 });
      say(world, `${robot.name}がすぐに直しました。`, "event", robot.id);
    } else if (humans(world).length > 0) {
      const someone = pick(rng, humans(world));
      emit({ type: "thought", memberId: someone.id, about: `家で「${what}」というトラブルがあった`, fallback: "困ったな…どうしよう。" });
    }
  }
}

function schoolAndWork(world: World, rng: Rng, emit: Emit): void {
  const today = Math.floor(world.minutes / 1440) + 1;
  for (const m of humans(world)) {
    if (m.sickDays > 0) continue;
    if (m.attended?.school === today) {
      if (rng() < 0.5) {
        const fact = pick(rng, SCHOOL_FACTS);
        if (learn(m, fact, "学校", world.minutes)) say(world, `${m.name}は学校で「${fact}」と習いました。`, "event", m.id);
      }
      if (rng() < 0.12) happening(world, m, pick(rng, SCHOOL_HAPPENINGS), emit);
    } else if (m.attended?.work === today && rng() < 0.08) {
      happening(world, m, pick(rng, WORK_HAPPENINGS), emit);
    }
  }
}

function happening(world: World, m: Member, [text, change]: [string, Parameters<typeof feel>[1]], emit: Emit): void {
  feel(m, change);
  say(world, `${m.name}は${text}。`, "event", m.id);
  emit({ type: "thought", memberId: m.id, about: text, fallback: (change.joy ?? 0) > 0 ? "うれしい一日だった。" : "今日はちょっとつらかった。" });
}

function birthdays(world: World, rng: Rng, emit: Emit): void {
  const s = season(world);
  const stars = world.members.filter((m) => m.birthSeason === s && !isRobot(m) && m.age > 0);
  // One celebration per season day, so birthdays of the same season are celebrated together.
  if (stars.length === 0 || rng() < 0.5) return;
  everyone(world, { joy: 15 });
  for (const m of stars) feel(m, { joy: 25 });
  say(world, `今日は${stars.map((m) => m.name).join("と")}の誕生日。みんなでお祝いしました。`, "event");
  const star = stars.find((m) => !isPet(m));
  if (star) emit({ type: "thought", memberId: star.id, about: `家族が誕生日を祝ってくれた（${star.age}歳）`, fallback: "みんなに祝ってもらえてうれしい。" });
}

export function makeWorldNews(rng: Rng): string {
  return pick(rng, NEWS_TEMPLATES)(rng);
}

function news(world: World, rng: Rng, emit: Emit): void {
  const real = world.newsQueue.shift();
  const item: NewsItem = { at: world.minutes, title: real ?? makeWorldNews(rng), kind: real ? "実際" : "世界" };
  world.news.push(item);
  if (world.news.length > MAX_NEWS) world.news.shift();
  say(world, `ニュース: ${item.title}`, "news");
  const watchers = world.members.filter((m) => isHuman(m) && atHome(m) && m.age >= 6);
  const worrying = WORRYING_WORDS.some((w) => item.title.includes(w));
  for (const m of watchers) {
    learn(m, item.title, "ニュース", world.minutes);
    if (worrying) feel(m, { worry: 8 });
  }
  if (watchers.length > 0) {
    const viewer = pick(rng, watchers);
    emit({
      type: "thought",
      memberId: viewer.id,
      about: `テレビのニュース「${item.title}」を見た`,
      fallback: worrying ? "物騒なニュースだな。気をつけよう。" : "へえ、そんなことがあるんだ。",
    });
  }
}

function earthquake(world: World, rng: Rng, emit: Emit): void {
  everyone(world, { worry: 40 });
  say(world, "夜中に大きな地震がありました。家族はみんな無事です。", "event");
  if (humans(world).length === 0) return;
  const m = pick(rng, humans(world));
  emit({ type: "thought", memberId: m.id, about: "夜中に大きな地震があった", fallback: "怖かった。みんな無事でよかった。" });
}

/** Short description of someone's inner state for prompts. */
export function innerState(m: Member): string {
  const knows = m.knowledge.slice(-3).map((k) => k.text).join("、");
  const lastThought = m.thoughts[m.thoughts.length - 1]?.text;
  return [`気持ちは${moodLabel(m.feelings)}`, m.intent ? `今日は${m.intent.label}をしたい気分` : "", knows ? `最近知ったこと: ${knows}` : "", lastThought ? `最近考えたこと: ${lastThought}` : ""]
    .filter(Boolean)
    .join("。");
}
