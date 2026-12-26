import { freshMoney, makeHome, randomHome, updateJobs } from "./economy";
import { createPersona } from "./persona";
import { createRng, intBetween, pick, type Rng } from "./random";
import { ROOM_LABEL, type Look, type Member, type Role, type Sex, type World } from "./types";

const FAMILY_NAMES = ["佐藤", "鈴木", "高橋", "田中", "伊藤", "渡辺", "山本", "中村", "小林", "加藤", "星野", "桜井"];
const MALE_NAMES = ["健太", "翔", "大輝", "蓮", "悠真", "誠", "浩二", "勇", "陽太", "湊", "颯", "樹", "陸", "朔", "岳"];
const FEMALE_NAMES = ["結衣", "美咲", "陽菜", "さくら", "葵", "恵子", "裕子", "凛", "芽衣", "千尋", "紬", "楓", "澪", "灯", "小春"];
const ROBOT_NAMES = ["ギア", "ボルト", "ネジ丸", "マメタ", "ラジオ"];
const PET_NAMES = ["ポチ", "コタロウ", "ミケ", "タマ", "モカ", "きなこ", "ムギ", "あずき"];
const HOBBIES = ["料理", "読書", "ゲーム", "絵を描くこと", "ギター", "プラモデル", "園芸", "天体観測", "昼寝", "ラジオ修理"];

const SKINS = ["#f6d7bc", "#f1c9a5", "#e9b98c", "#d9a273", "#b97f52"];
const HAIRS = ["#1f1f1f", "#3b2a1f", "#5a3b2e", "#8e3b46", "#2f4858", "#b5651d", "#6e5a3a"];
const OUTFITS = ["#2b3a67", "#d62b1f", "#f08a24", "#1f5f3b", "#6a3d9a", "#37474f", "#7a5230", "#111111"];
const ACCENTS = ["#d62b1f", "#f08a24", "#fdd663", "#8ab4f8", "#81c995", "#ffffff"];
const MALE_STYLES: Look["hairStyle"][] = ["short", "spiky"];
const FEMALE_STYLES: Look["hairStyle"][] = ["long", "bob", "bun"];

export const START_YEAR = 1;

/** Family composition is random but always has at least one adult. */
export function generateWorld(seed: number, startMinutes = 7 * 60): World {
  const rng = createRng(seed);
  const familyName = pick(rng, FAMILY_NAMES);
  const world: World = {
    version: 3,
    seed,
    familyName,
    members: [],
    minutes: startMinutes,
    log: [{ at: startMinutes, text: `${familyName}家の暮らしが始まりました。`, kind: "system" }],
    ancestors: [],
    nextId: 0,
    weather: "晴れ",
    news: [],
    newsQueue: [],
    home: randomHome(rng, startMinutes),
    money: freshMoney(rng),
  };
  const add = (role: Role, age: number, generation: number, parentIds: string[] = [], look?: Look) => {
    const member = createMember(world, rng, { role, sex: sexOf(role, rng), age, generation, parentIds, look });
    world.members.push(member);
    return member;
  };

  const grandpa = rng() < 0.35 ? add("祖父", intBetween(rng, 65, 85), 1) : undefined;
  const grandma = rng() < 0.35 ? add("祖母", intBetween(rng, 63, 83), 1) : undefined;
  if (grandpa && grandma) marry(grandpa, grandma);
  const elders = [grandpa, grandma].filter((m): m is Member => !!m);
  const elderIds = elders.map((m) => m.id);
  const parentGeneration = elders.length > 0 ? 2 : 1;

  const twoParents = rng() < 0.75;
  const parents: Member[] = [];
  if (twoParents || rng() < 0.5) {
    parents.push(add("父", intBetween(rng, 30, 50), parentGeneration, elderIds, elders.length ? inheritLook(rng, elders, "male") : undefined));
  }
  if (twoParents || parents.length === 0) parents.push(add("母", intBetween(rng, 30, 48), parentGeneration));
  if (parents.length === 2) marry(parents[0], parents[1]);

  const youngestParent = Math.min(...parents.map((p) => p.age));
  const kids = intBetween(rng, 0, 3);
  for (let i = 0; i < kids; i++) {
    const role = pick(rng, ["息子", "娘"] as const);
    const age = intBetween(rng, 0, Math.min(17, youngestParent - 20));
    add(role, age, parentGeneration + 1, parents.map((p) => p.id), inheritLook(rng, parents, role === "息子" ? "male" : "female"));
  }
  if (rng() < 0.3) add("ロボット", intBetween(rng, 1, 10), 0);
  if (rng() < 0.5) add(pick(rng, ["犬", "猫"] as const), intBetween(rng, 1, 10), 0);
  updateJobs(world, rng);
  return world;
}

export interface NewMember {
  role: Role;
  sex: Sex;
  age: number;
  generation: number;
  parentIds: string[];
  look?: Look;
}

/** Creates a member with a unique id and a name not used by anyone living. */
export function createMember(world: World, rng: Rng, spec: NewMember): Member {
  const used = new Set(world.members.map((m) => m.name));
  const year = yearOfMinutes(world.minutes);
  return {
    id: `m${world.nextId++}`,
    name: uniqueName(rng, namePool(spec.role, spec.sex), used),
    role: spec.role,
    sex: spec.sex,
    age: spec.age,
    parentIds: spec.parentIds,
    generation: spec.generation,
    bornYear: year - spec.age,
    look: spec.look ?? randomLook(rng, spec.sex),
    hobby: pick(rng, HOBBIES),
    personality: { sociable: rng(), tidy: rng(), curious: rng() },
    needs: {
      hunger: intBetween(rng, 40, 80),
      energy: intBetween(rng, 60, 95),
      fun: intBetween(rng, 40, 80),
      social: intBetween(rng, 40, 80),
    },
    action: "idle",
    room: "living",
    remaining: 0,
    ...freshMind(rng),
    persona: createPersona(rng, spec.role, spec.sex, spec.age, world.members.filter((m) => spec.parentIds.includes(m.id))),
  };
}

/** Fields added in version 3: feelings, thoughts, knowledge and small life details. */
export function freshMind(rng: Rng): Pick<Member, "feelings" | "thoughts" | "knowledge" | "skill" | "sickDays" | "birthSeason"> {
  return {
    feelings: { joy: intBetween(rng, 20, 50), sorrow: intBetween(rng, 0, 15), worry: intBetween(rng, 0, 20) },
    thoughts: [],
    knowledge: [],
    skill: intBetween(rng, 0, 20),
    sickDays: 0,
    birthSeason: intBetween(rng, 0, 3),
  };
}

export function marry(a: Member, b: Member): void {
  a.spouseId = b.id;
  b.spouseId = a.id;
}

export function randomLook(rng: Rng, sex: Sex): Look {
  return {
    skin: pick(rng, SKINS),
    hair: pick(rng, HAIRS),
    hairStyle: pick(rng, sex === "female" ? FEMALE_STYLES : MALE_STYLES),
    outfit: pick(rng, OUTFITS),
    accent: pick(rng, ACCENTS),
  };
}

/** Takes skin and hair from either parent; clothes are the child's own. */
export function inheritLook(rng: Rng, parents: Member[], sex: Sex): Look {
  const humans = parents.filter((p) => p.sex !== "none");
  if (humans.length === 0) return randomLook(rng, sex);
  const fresh = randomLook(rng, sex);
  return {
    ...fresh,
    skin: pick(rng, humans).look.skin,
    hair: rng() < 0.85 ? pick(rng, humans).look.hair : fresh.hair,
  };
}

function sexOf(role: Role, rng: Rng): Sex {
  if (["父", "祖父", "息子", "夫", "おじ"].includes(role)) return "male";
  if (["母", "祖母", "娘", "妻", "おば"].includes(role)) return "female";
  if (role === "ロボット") return "none";
  return rng() < 0.5 ? "male" : "female"; // pets
}

function namePool(role: Role, sex: Sex): readonly string[] {
  if (role === "ロボット") return ROBOT_NAMES;
  if (role === "犬" || role === "猫") return PET_NAMES;
  return sex === "female" ? FEMALE_NAMES : MALE_NAMES;
}

function uniqueName(rng: Rng, pool: readonly string[], used: Set<string>): string {
  const free = pool.filter((n) => !used.has(n));
  if (free.length > 0) return pick(rng, free);
  for (let i = 2; ; i++) {
    const name = `${pick(rng, pool)}${i}世`;
    if (!used.has(name)) return name;
  }
}

/** Kept here (not in lifecycle) to avoid a circular import. Must match lifecycle.YEAR_DAYS. */
export const YEAR_DAYS = 4;
export function yearOfMinutes(minutes: number): number {
  return Math.floor(Math.floor(minutes / 1440) / YEAR_DAYS) + START_YEAR;
}

export function isPet(member: Member): boolean {
  return member.role === "犬" || member.role === "猫";
}
export function isRobot(member: Member): boolean {
  return member.role === "ロボット";
}
export function isHuman(member: Member): boolean {
  return !isPet(member) && !isRobot(member);
}
export function isBaby(member: Member): boolean {
  return isHuman(member) && member.age < 3;
}
/** School age. */
export function isChild(member: Member): boolean {
  return isHuman(member) && member.age >= 6 && member.age < 18;
}
export function isWorker(member: Member): boolean {
  return isHuman(member) && member.age >= 22 && member.age < 65;
}
export function isElder(member: Member): boolean {
  return isHuman(member) && member.age >= 65;
}

/**
 * Reads a save of any version into the current shape and fills in what a damaged one lacks,
 * so the world can always be drawn and go on. Null when there is no family in it.
 */
export function migrateWorld(raw: unknown): World | null {
  const w = raw as World & { version: number };
  if (!w || !Array.isArray(w.members) || typeof w.minutes !== "number") return null;
  const members = w.members.filter((m) => typeof m?.role === "string");
  if (members.length === 0) return null;
  const world = upgrade({ ...w, members });
  return world && repair(world);
}

function upgrade(w: World & { version: number }): World | null {
  if (w.version === 3) return withHome(w);
  if (w.version === 2) return withHome(toV3(w));
  if (w.version !== 1) return null;
  const rng = createRng(w.seed ?? 1);
  const year = yearOfMinutes(w.minutes);
  const members = w.members.map((m) => {
    const sex = m.sex ?? sexOf(m.role, rng);
    return {
      ...m,
      sex,
      parentIds: m.parentIds ?? [],
      generation: m.generation ?? (["祖父", "祖母"].includes(m.role) ? 1 : ["息子", "娘"].includes(m.role) ? 3 : 2),
      bornYear: year - m.age,
      look: m.look ?? randomLook(rng, sex),
    };
  });
  const father = members.find((m) => m.role === "父");
  const mother = members.find((m) => m.role === "母");
  if (father && mother) marry(father, mother);
  for (const kid of members.filter((m) => m.role === "息子" || m.role === "娘")) {
    kid.parentIds = [father, mother].filter((p): p is Member => !!p).map((p) => p.id);
  }
  return withHome(toV3({ ...w, version: 2, members, ancestors: [], nextId: members.length + 1 } as unknown as World));
}

function toV3(w: World): World {
  const rng = createRng((w.seed ?? 1) + 3);
  return {
    ...w,
    version: 3,
    members: w.members.map((m) => ({ ...freshMind(rng), ...m, persona: m.persona ?? createPersona(rng, m.role, m.sex, m.age) })),
    weather: w.weather ?? "晴れ",
    news: w.news ?? [],
    newsQueue: w.newsQueue ?? [],
  };
}

function repair(w: World): World {
  const seed = typeof w.seed === "number" ? w.seed : 1;
  const rng = createRng(seed + 7);
  const home = makeHome(w.home.kind ?? "一戸建て", w.home.area ?? "郊外", w.minutes);
  const blank: World = { ...generateWorld(seed), members: [], log: [], home };
  const world = fill(w, blank);
  const idsUpTo = (members: Member[]) => Math.max(world.nextId, ...members.map((m) => Number(String(m.id).slice(1)) + 1).filter(Number.isFinite));
  const spare = { ...world, nextId: idsUpTo(world.members) };
  world.members = world.members.map((m) => {
    const age = typeof m.age === "number" ? m.age : 30;
    return fill(m, createMember(spare, rng, { role: m.role, sex: m.sex ?? sexOf(m.role, rng), age, generation: 1, parentIds: [] }));
  });
  world.nextId = idsUpTo(world.members);
  // Every home has at least the rooms of its kind: without a living room nobody could be placed.
  const rooms = world.home.rooms.filter((r) => r in ROOM_LABEL && r !== "outside");
  if (!home.rooms.every((r) => rooms.includes(r))) world.home.rooms = [...new Set([...home.rooms, ...rooms])];
  return world;
}

/** The saved value, with whatever is missing or of the wrong type taken from a fresh one. Empty list entries are dropped. */
function fill<T>(saved: unknown, fresh: T): T {
  if (Array.isArray(fresh)) return (Array.isArray(saved) ? saved.filter((x) => x !== null) : fresh) as T;
  if (fresh === null || typeof fresh !== "object") return typeof saved === typeof fresh ? (saved as T) : fresh;
  if (saved === null || typeof saved !== "object" || Array.isArray(saved)) return fresh;
  const out: Record<string, unknown> = { ...saved };
  for (const [key, value] of Object.entries(fresh)) out[key] = fill(out[key], value);
  return out as T;
}

/** Worlds saved before homes and money existed get a plain suburban house. */
function withHome(w: World): World {
  if (w.home && w.money) return w;
  const rng = createRng((w.seed ?? 1) + 5);
  const next = { ...w, home: makeHome("一戸建て", "郊外", w.minutes), money: freshMoney(rng) };
  updateJobs(next, rng);
  return next;
}
