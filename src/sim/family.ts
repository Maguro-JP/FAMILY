import { createRng, intBetween, pick, type Rng } from "./random";
import type { Member, Role, World } from "./types";

const FAMILY_NAMES = ["佐藤", "鈴木", "高橋", "田中", "伊藤", "渡辺", "山本", "中村", "小林", "加藤", "星野", "桜井"];
const MALE_NAMES = ["健太", "翔", "大輝", "蓮", "悠真", "誠", "浩二", "勇", "陽太", "湊"];
const FEMALE_NAMES = ["結衣", "美咲", "陽菜", "さくら", "葵", "恵子", "裕子", "凛", "芽衣", "千尋"];
const ROBOT_NAMES = ["ギア", "ボルト", "ネジ丸", "アトム号", "ラジオ"];
const PET_NAMES = ["ポチ", "コタロウ", "ミケ", "タマ", "モカ", "きなこ"];
const HOBBIES = ["料理", "読書", "ゲーム", "絵を描くこと", "ギター", "プラモデル", "園芸", "天体観測", "昼寝", "ラジオ修理"];

/** Family composition is random but always has at least one adult. */
export function generateWorld(seed: number, startMinutes = 7 * 60): World {
  const rng = createRng(seed);
  const familyName = pick(rng, FAMILY_NAMES);
  const roles: Role[] = [];

  const adultCount = rng() < 0.75 ? 2 : 1;
  if (adultCount === 2) roles.push("父", "母");
  else roles.push(pick(rng, ["父", "母"] as const));
  if (rng() < 0.35) roles.push("祖父");
  if (rng() < 0.35) roles.push("祖母");
  const kids = intBetween(rng, 0, 3);
  for (let i = 0; i < kids; i++) roles.push(pick(rng, ["息子", "娘"] as const));
  if (rng() < 0.3) roles.push("ロボット");
  if (rng() < 0.5) roles.push(pick(rng, ["犬", "猫"] as const));

  const usedNames = new Set<string>();
  const members = roles.map((role, index) => createMember(rng, role, index, usedNames));
  return {
    version: 1,
    seed,
    familyName,
    members,
    minutes: startMinutes,
    log: [{ at: startMinutes, text: `${familyName}家の暮らしが始まりました。`, kind: "system" }],
  };
}

function createMember(rng: Rng, role: Role, index: number, usedNames: Set<string>): Member {
  const name = uniqueName(rng, namePool(role), usedNames);
  return {
    id: `m${index}`,
    name,
    role,
    age: ageFor(rng, role),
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
  };
}

function namePool(role: Role): readonly string[] {
  switch (role) {
    case "父":
    case "祖父":
    case "息子":
      return MALE_NAMES;
    case "母":
    case "祖母":
    case "娘":
      return FEMALE_NAMES;
    case "ロボット":
      return ROBOT_NAMES;
    default:
      return PET_NAMES;
  }
}

function uniqueName(rng: Rng, pool: readonly string[], used: Set<string>): string {
  const free = pool.filter((n) => !used.has(n));
  const name = free.length > 0 ? pick(rng, free) : `${pick(rng, pool)}${used.size}`;
  used.add(name);
  return name;
}

function ageFor(rng: Rng, role: Role): number {
  switch (role) {
    case "父":
    case "母":
      return intBetween(rng, 30, 50);
    case "祖父":
    case "祖母":
      return intBetween(rng, 65, 85);
    case "息子":
    case "娘":
      return intBetween(rng, 3, 17);
    case "ロボット":
      return intBetween(rng, 1, 10);
    default:
      return intBetween(rng, 1, 14);
  }
}

export function isPet(member: Member): boolean {
  return member.role === "犬" || member.role === "猫";
}

export function isChild(member: Member): boolean {
  return (member.role === "息子" || member.role === "娘") && member.age >= 6;
}

export function isWorker(member: Member): boolean {
  return member.role === "父" || member.role === "母";
}
