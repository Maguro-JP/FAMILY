/**
 * Money and the home. Income comes from jobs and pensions, spending from living
 * costs and the house. Once a year a member may face a big choice (a job offer,
 * moving, renovating, tightening the belt). The member answers in character:
 * the language model may pick from the options, otherwise the persona decides.
 */
import { isElder, isHuman, isPet, isWorker } from "./family";
import { remember } from "./persona";
import { feel } from "./mind";
import { pick, type Rng } from "./random";
import type { AreaKind, Choice, ChoiceOption, Comfort, Home, HomeKind, Member, Money, RoomId, World } from "./types";

export const AREA_INFO: Record<AreaKind, { cost: number; pay: number; park: string }> = {
  都会: { cost: 1.4, pay: 1.2, park: "広場" },
  郊外: { cost: 1.0, pay: 1.0, park: "公園" },
  下町: { cost: 0.9, pay: 0.95, park: "河川敷" },
  海辺の町: { cost: 0.8, pay: 0.85, park: "浜辺" },
  山あいの村: { cost: 0.6, pay: 0.75, park: "川原" },
};

const LAYOUT: Record<HomeKind, { rooms: RoomId[]; cost: number }> = {
  アパート: { rooms: ["bedroom", "kitchen", "living"], cost: 80 },
  マンション: { rooms: ["bedroom", "kids", "kitchen", "living"], cost: 130 },
  一戸建て: { rooms: ["bedroom", "kids", "kitchen", "living", "garden"], cost: 150 },
  二世帯住宅: { rooms: ["bedroom", "kids", "study", "kitchen", "living", "garden"], cost: 200 },
  古民家: { rooms: ["bedroom", "kids", "kitchen", "living", "garden"], cost: 60 },
};

const JOBS = ["会社員", "看板職人", "パン屋", "看護師", "エンジニア", "郵便配達", "農家", "大工", "保育士", "研究員", "市役所勤め", "漁師"];

export function makeHome(kind: HomeKind, area: AreaKind, at: number, extra: RoomId[] = []): Home {
  const base = LAYOUT[kind];
  const rooms = [...new Set([...base.rooms, ...extra])];
  return { kind, area, rooms, housingCost: Math.round(base.cost * AREA_INFO[area].cost), since: at };
}

export function randomHome(rng: Rng, at: number): Home {
  const kind = pick(rng, ["アパート", "マンション", "一戸建て", "一戸建て", "古民家"] as HomeKind[]);
  const area = pick(rng, Object.keys(AREA_INFO) as AreaKind[]);
  return makeHome(kind, area, at);
}

export function freshMoney(rng: Rng): Money {
  const savings = 100 + Math.floor(rng() * 400);
  return { savings, income: 0, expense: 0, history: [savings] };
}

export function newJob(rng: Rng, area: AreaKind): { title: string; income: number } {
  return { title: pick(rng, JOBS), income: Math.round((250 + rng() * 300) * AREA_INFO[area].pay) };
}

/** Every member of working age gets a job, retirees lose theirs. */
export function updateJobs(world: World, rng: Rng): void {
  for (const m of world.members) {
    if (!isHuman(m)) continue;
    if (isWorker(m) && !m.job) m.job = newJob(rng, world.home.area);
    if (!isWorker(m) && m.job) delete m.job;
  }
}

export function yearlyIncome(world: World): number {
  return world.members.reduce((sum, m) => sum + (m.job?.income ?? 0) + (isElder(m) ? 150 : 0), 0);
}

/** What the family needs in a year before any extras. */
function plainExpense(world: World): number {
  const living = world.members.reduce((sum, m) => sum + (isPet(m) ? 20 : m.role === "ロボット" ? 15 : m.age < 18 ? 100 : 160), 0);
  return Math.round(living * AREA_INFO[world.home.area].cost) + world.home.housingCost;
}

/**
 * How the family lives, from its savings against a plain year's expenses. The way back from
 * saving hard, and from plenty, is a little longer than the way in, so it does not flicker.
 */
export function comfortOf(world: World): Comfort {
  const years = world.money.savings / plainExpense(world);
  const now = world.money.comfort;
  if (years < (now === "節約" ? 0.4 : 0.1)) return "節約";
  if (years >= (now === "ゆとり" ? 1.9 : 2.4)) return "ゆとり";
  return "ふつう";
}

/** Families spend more when they have more, and cut back when money runs out. */
export function yearlyExpense(world: World): number {
  const plain = plainExpense(world);
  if (comfortOf(world) === "節約") return Math.round(plain * 0.85);
  const spare = Math.max(0, world.money.savings - plain * 1.2);
  return Math.round(plain + spare * 0.4);
}

const TURNS: Record<Comfort, string> = {
  節約: "家計が苦しくなり、節約の暮らしになりました。",
  ふつう: "家計が落ち着きました。",
  ゆとり: "家計にゆとりができました。",
};

/** Called once a sim day (a season): a quarter of the year's money moves. Returns a log line when the family starts to live differently. */
export function settleSeason(world: World): string | undefined {
  const delta = (yearlyIncome(world) - yearlyExpense(world)) / 4;
  world.money.savings = Math.round(world.money.savings + delta);
  const before = world.money.comfort;
  const now = comfortOf(world);
  world.money.comfort = now;
  for (const m of world.members) {
    if (!isHuman(m) || m.age < 13) continue;
    if (now === "節約") feel(m, { worry: 12 });
    if (now === "ゆとり") feel(m, { worry: -6, joy: 4 });
  }
  return before && before !== now ? TURNS[now] : undefined;
}

/** Raises shrink as pay goes up, and stop at the top. */
function raised(income: number, rate: number): number {
  return Math.round(income * (1 + rate * Math.max(0, 1 - income / TOP_INCOME)));
}
const TOP_INCOME = 1000;

type Say = (text: string, memberId?: string) => void;
type AskChoice = (choice: Choice) => void;

/** Once a year: raises, job changes, and maybe one big household choice. */
export function passYearMoney(world: World, rng: Rng, say: Say, ask: AskChoice): void {
  updateJobs(world, rng);
  const money = world.money;
  money.income = yearlyIncome(world);
  money.expense = yearlyExpense(world);
  money.history = [...money.history, money.savings].slice(-30);

  for (const m of world.members) {
    if (!m.job) continue;
    if (m.job.income === 0) {
      if (rng() < 0.6) {
        m.job = newJob(rng, world.home.area);
        say(`${m.name}は新しい仕事（${m.job.title}）が決まりました。`, m.id);
        feel(m, { joy: 20, worry: -20 });
      }
      continue;
    }
    const roll = rng();
    if (roll < 0.06) {
      m.job = { ...m.job, income: 0 };
      say(`${m.name}の勤め先がなくなり、仕事を探すことになりました。`, m.id);
      feel(m, { worry: 30, joy: -10 });
    } else if (roll < 0.2) {
      m.job = { ...m.job, income: raised(m.job.income, 0.15) };
      say(`${m.name}が昇進しました。年収は${m.job.income}万円に。`, m.id);
      feel(m, { joy: 25 });
      remember(m, "昇進した", world.minutes);
    } else {
      m.job = { ...m.job, income: raised(m.job.income, rng() * 0.03) };
    }
  }

  if (!world.pendingChoice) {
    const choice = pickYearlyChoice(world, rng);
    if (choice) {
      world.pendingChoice = choice;
      const who = world.members.find((m) => m.id === choice.memberId);
      say(`${who?.name ?? "家族"}は「${choice.topic}」について考えています。`, choice.memberId);
      ask(choice);
    }
  }
}

/** The member who makes household choices: the oldest working adult, else the oldest adult. */
export function decider(world: World): Member | undefined {
  const adults = world.members.filter((m) => isHuman(m) && m.age >= 18).sort((a, b) => b.age - a.age);
  return adults.find((m) => m.job && m.job.income > 0) ?? adults[0];
}

function crowded(world: World): boolean {
  const sleepers = world.members.filter((m) => isHuman(m)).length;
  const beds = world.home.rooms.filter((r) => r === "bedroom" || r === "kids" || r === "study").length;
  return sleepers > beds * 2;
}

/** The room a renovation or a study would add, or undefined when the home already has it. */
function roomToAdd(home: Home, id: "renovate" | "study"): RoomId | undefined {
  const wanted: RoomId[] = id === "study" ? ["study"] : ["kids", "study"];
  return wanted.find((r) => !home.rooms.includes(r));
}

/** What "a larger home" means from this one; undefined when nothing is larger. */
function largerHome(kind: HomeKind): HomeKind | undefined {
  if (kind === "二世帯住宅") return undefined;
  return kind === "一戸建て" || kind === "古民家" ? "二世帯住宅" : "一戸建て";
}

function pickYearlyChoice(world: World, rng: Rng): Choice | undefined {
  const who = decider(world);
  if (!who) return undefined;
  const { savings } = world.money;
  const home = world.home;
  const make = (topic: string, options: ChoiceOption[]): Choice => ({
    id: `c${world.minutes}`,
    memberId: who.id,
    topic,
    options,
    fallback: defaultOption(who, options),
    deadline: world.minutes + 60,
  });
  if (comfortOf(world) === "節約") {
    return make("家計が苦しい", [
      { id: "cheaper", label: "家賃の安い家に移る" },
      { id: "sidejob", label: "副業を始める" },
      { id: "thrift", label: "節約してがんばる" },
    ]);
  }
  const larger = largerHome(home.kind);
  if (larger && crowded(world) && savings > 300) {
    return make("家が手狭になってきた", [
      { id: "move", label: "広い家に引っ越す" },
      ...(roomToAdd(home, "renovate") ? [{ id: "renovate", label: "リフォームして部屋を増やす" }] : []),
      { id: "stay", label: "このまま暮らす" },
    ]);
  }
  if (who.job && who.job.income > 0 && rng() < 0.25) {
    const offer = newJob(rng, home.area);
    return make(`${offer.title}の仕事に誘われた（年収${offer.income}万円）`, [
      { id: `job:${offer.title}:${offer.income}`, label: "転職する" },
      { id: "keep", label: "今の仕事を続ける" },
    ]);
  }
  if (savings > 900 && rng() < 0.4) {
    const area = pick(rng, (Object.keys(AREA_INFO) as AreaKind[]).filter((a) => a !== home.area));
    return make(`${area}への引っ越しを考える`, [
      { id: `area:${area}`, label: `${area}に引っ越す` },
      ...(roomToAdd(home, "study") ? [{ id: "study", label: "家に書斎をつくる" }] : []),
      { id: "save", label: "貯金しておく" },
    ]);
  }
  return undefined;
}

/** What the member would pick by character alone. */
export function defaultOption(member: Member, options: ChoiceOption[]): string {
  const values = member.persona.values.join(" ");
  const bold = member.personality.curious > 0.6 || /自由|好奇心|挑戦/.test(values);
  const homely = /家族|のんびり|やさしさ/.test(values) || member.personality.tidy > 0.6;
  const prefer = (ids: string[]) => options.find((o) => ids.some((id) => o.id.startsWith(id)))?.id;
  if (bold) return prefer(["job:", "area:", "move", "sidejob", "renovate"]) ?? options[0].id;
  if (homely) return prefer(["renovate", "stay", "keep", "thrift", "study", "save"]) ?? options[0].id;
  return prefer(["keep", "save", "renovate", "thrift"]) ?? options[0].id;
}

/** Applies an answered (or timed-out) choice. Returns the log line. */
export function applyChoice(world: World, rng: Rng, optionId: string): string | undefined {
  const choice = world.pendingChoice;
  if (!choice) return undefined;
  const option = choice.options.find((o) => o.id === optionId) ?? choice.options.find((o) => o.id === choice.fallback)!;
  world.pendingChoice = undefined;
  const who = world.members.find((m) => m.id === choice.memberId);
  const name = who?.name ?? "家族";
  const home = world.home;
  const at = world.minutes;
  const id = option.id;
  let text = `${name}は「${option.label}」ことにしました。`;
  if (id === "cheaper") {
    const added = home.rooms.filter((r) => !LAYOUT[home.kind].rooms.includes(r));
    world.home = makeHome("アパート", cheaperArea(home.area), at, added);
    text = `${world.familyName}家は${world.home.area}のアパートに引っ越しました。`;
  } else if (id === "sidejob" && who) {
    if (who.job) who.job = { ...who.job, income: Math.round(who.job.income + 60) };
    text = `${name}は副業を始めました。`;
  } else if (id === "thrift") {
    world.money.savings += 40;
    text = `${world.familyName}家は節約生活を始めました。`;
  } else if (id === "move") {
    const kind = largerHome(home.kind);
    if (kind) {
      world.money.savings -= 300;
      world.home = makeHome(kind, home.area, at, home.rooms); // rooms added by renovation come along
      text = `${world.familyName}家は${home.area}の${kind}に引っ越しました。`;
    } else {
      text = "いまの家がいちばん広いので、引っ越しは見送りました。";
    }
  } else if (id === "renovate" || id === "study") {
    const add = roomToAdd(home, id);
    if (add) {
      world.money.savings -= 200;
      world.home = { ...home, rooms: [...home.rooms, add], since: at };
      text = `家をリフォームして${add === "study" ? "書斎" : "子ども部屋"}ができました。`;
    } else {
      // A saved world can still hold an option its home has no room for.
      text = id === "study" ? "書斎はもうあるので、リフォームは見送りました。" : "これ以上部屋を増やせないので、リフォームは見送りました。";
    }
  } else if (id.startsWith("job:") && who) {
    const [, title, income] = id.split(":");
    who.job = { title, income: Number(income) };
    text = `${name}は${title}に転職しました。`;
  } else if (id.startsWith("area:")) {
    const area = id.slice(5) as AreaKind;
    world.money.savings -= 150;
    world.home = makeHome(home.kind, area, at, home.rooms);
    for (const m of world.members) if (m.job && m.job.income > 0) m.job = { ...m.job, income: Math.round(m.job.income * AREA_INFO[area].pay / AREA_INFO[home.area].pay) };
    text = `${world.familyName}家は${area}に引っ越しました。`;
  }
  if (world.home !== home) {
    for (const m of world.members) if (isHuman(m)) remember(m, text.replace(/。$/, ""), at);
  }
  if (who) feel(who, { worry: -10 });
  void rng;
  return text;
}

function cheaperArea(area: AreaKind): AreaKind {
  const order: AreaKind[] = ["都会", "郊外", "下町", "海辺の町", "山あいの村"];
  return order[Math.min(order.length - 1, order.indexOf(area) + 1)];
}

/** Rooms that are missing in this home are replaced by one that exists. */
export function roomIn(home: Home, room: RoomId): RoomId {
  if (room === "outside" || home.rooms.includes(room)) return room;
  if (room === "kids" || room === "study") return home.rooms.includes("bedroom") ? "bedroom" : "living";
  return "living";
}

export function homeLabel(home: Home): string {
  return `${home.area}の${home.kind}`;
}
