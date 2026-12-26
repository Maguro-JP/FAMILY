import { passYearMoney } from "./economy";
import { createMember, inheritLook, isElder, isHuman, isPet, isRobot, marry, YEAR_DAYS, yearOfMinutes } from "./family";
import type { Emit } from "./events";
import { feel } from "./mind";
import { growUp, remember } from "./persona";
import { intBetween, pick, type Rng } from "./random";
import type { Member, Role, World } from "./types";

/**
 * Generations.
 * Time scale: one day is one season, four days are one year.
 * At 1 real second per simulated minute, a year is about 1.6 real hours
 * and a long life of 80 years is a little over 5 real days.
 *
 * Once a year (at the start of spring) everyone ages, and people may
 * pass away, marry, or be born. The house keeps one line: the first child
 * of a generation to marry stays with their spouse, later ones leave home.
 */

export { YEAR_DAYS };
export const SEASONS = ["春", "夏", "秋", "冬"] as const;

export function yearOf(minutes: number): number {
  return yearOfMinutes(minutes);
}

export function seasonOf(minutes: number): (typeof SEASONS)[number] {
  return SEASONS[Math.floor(minutes / 1440) % YEAR_DAYS];
}

/** Probability of passing away during one year. */
export function deathChance(member: Member): number {
  if (isRobot(member)) return 0;
  if (isPet(member)) return member.age < 10 ? 0.01 : Math.min(1, (member.age - 9) * 0.12);
  if (member.age < 60) return 0.002;
  return Math.min(1, 0.01 + (member.age - 60) ** 2 * 0.0008);
}

type Say = (text: string, memberId?: string) => void;

/** Runs the yearly events on `world` in place. */
export function passYear(world: World, rng: Rng, emit: Emit = () => {}): void {
  const year = yearOf(world.minutes);
  const say: Say = (text, memberId) => {
    world.log.push({ at: world.minutes, memberId, text, kind: "system" });
    if (world.log.length > 300) world.log.splice(0, world.log.length - 300);
  };
  say(`${year}年目の春が来ました。`);

  for (const m of world.members) {
    m.age += 1;
    if (isHuman(m) && growUp(m, rng)) say(`${m.name}は${m.age === 18 ? "大人" : "長老"}の仲間入りをしました。夢は「${m.persona.dream}」。`, m.id);
  }
  deaths(world, rng, year, say, emit);
  marriages(world, rng, say);
  births(world, rng, say);
  pets(world, rng, say);
  keepLineAlive(world, rng, say);
  updateRoles(world);
  passYearMoney(world, rng, say, (choice) => emit({ type: "decision", choiceId: choice.id, memberId: choice.memberId }));
}

function deaths(world: World, rng: Rng, year: number, say: Say, emit: Emit): void {
  for (const m of [...world.members]) {
    if (rng() >= deathChance(m)) continue;
    world.members = world.members.filter((x) => x.id !== m.id);
    world.ancestors.push({
      id: m.id,
      name: m.name,
      role: m.role,
      sex: m.sex,
      generation: m.generation,
      parentIds: m.parentIds,
      bornYear: m.bornYear,
      diedYear: year,
      ageAtDeath: m.age,
    });
    say(isPet(m) ? `${m.name}（${m.role}）が${m.age}歳で天国へ旅立ちました。` : `${m.name}が${m.age}歳で亡くなりました。`, m.id);
    for (const other of world.members) {
      if (other.partnerId === m.id) other.partnerId = undefined;
      // Grief is deepest for spouse, parents and children.
      const close = other.spouseId === m.id || other.parentIds.includes(m.id) || m.parentIds.includes(other.id);
      feel(other, { sorrow: close ? 70 : isPet(m) ? 30 : 45, joy: -20 });
      if (isHuman(other) && other.age >= 6) remember(other, `${m.name}との別れ`, world.minutes);
    }
    const mourner = world.members.find((o) => isHuman(o) && (o.spouseId === m.id || o.parentIds.includes(m.id))) ?? world.members.find(isHuman);
    if (mourner) {
      emit({ type: "thought", memberId: mourner.id, about: `${m.name}が亡くなった`, fallback: `${m.name}、いままでありがとう。` });
    }
  }
}

/** Married to someone living, or widowed so lately that it is too soon to marry again. */
function taken(world: World, m: Member): boolean {
  if (!m.spouseId) return false;
  const late = world.ancestors.find((a) => a.id === m.spouseId);
  return !late || late.diedYear >= yearOf(world.minutes) - 1;
}

function marriages(world: World, rng: Rng, say: Say): void {
  for (const m of [...world.members]) {
    if (!isHuman(m) || taken(world, m) || m.age < 24 || m.age > 40 || rng() >= 0.25) continue;
    // Someone of the same generation already married and living here holds the house.
    const heirTaken = world.members.some(
      (o) => o.id !== m.id && isHuman(o) && o.generation === m.generation && o.spouseId && o.parentIds.length > 0,
    );
    const hasParentsHere = m.parentIds.some((id) => world.members.some((o) => o.id === id));
    const hasChildrenHere = world.members.some((o) => o.parentIds.includes(m.id));
    if (heirTaken && hasChildrenHere) continue; // nobody marries away from their own children
    if (heirTaken && hasParentsHere) {
      world.members = world.members.filter((x) => x.id !== m.id);
      say(`${m.name}は結婚して家を出ました。`, m.id);
      continue;
    }
    const sex = m.sex === "male" ? "female" : "male";
    const spouse = createMember(world, rng, {
      role: sex === "male" ? "夫" : "妻",
      sex,
      age: Math.max(20, m.age + intBetween(rng, -4, 4)),
      generation: m.generation,
      parentIds: [],
    });
    world.members.push(spouse);
    marry(m, spouse);
    for (const o of world.members) feel(o, { joy: 25 });
    remember(m, `${spouse.name}と結婚した`, world.minutes);
    remember(spouse, `${m.name}と結婚して${world.familyName}家に来た`, world.minutes);
    say(`${m.name}と${spouse.name}が結婚しました。${spouse.name}が家族に加わりました。`, m.id);
  }
}

function births(world: World, rng: Rng, say: Say): void {
  for (const mother of [...world.members]) {
    if (!isHuman(mother) || mother.sex !== "female" || mother.age < 20 || mother.age > 42) continue;
    const father = world.members.find((m) => m.id === mother.spouseId);
    if (!father) continue;
    const children = world.members.filter((m) => m.parentIds.includes(mother.id)).length;
    if (children >= 3 || rng() >= (children >= 2 ? 0.12 : 0.3)) continue;
    const sex = rng() < 0.5 ? "male" : "female";
    const baby = createMember(world, rng, {
      role: sex === "male" ? "息子" : "娘",
      sex,
      age: 0,
      generation: Math.max(father.generation, mother.generation) + 1,
      parentIds: [father.id, mother.id],
      look: inheritLook(rng, [father, mother], sex),
    });
    world.members.push(baby);
    for (const o of world.members) feel(o, { joy: 35 });
    remember(mother, `${baby.name}が生まれた`, world.minutes);
    remember(father, `${baby.name}が生まれた`, world.minutes);
    say(`${mother.name}と${father.name}に${sex === "male" ? "男の子" : "女の子"}が生まれました。名前は${baby.name}です。`, baby.id);
  }
}

function pets(world: World, rng: Rng, say: Say): void {
  if (world.members.some(isPet) || rng() >= 0.2) return;
  const role: Role = pick(rng, ["犬", "猫"] as const);
  const pet = createMember(world, rng, { role, sex: rng() < 0.5 ? "male" : "female", age: 0, generation: 0, parentIds: [] });
  world.members.push(pet);
  say(`新しい${role}の${pet.name}がやってきました。`, pet.id);
}

/** If no one could carry the family on, a distant relative moves in. */
function keepLineAlive(world: World, rng: Rng, say: Say): void {
  const humans = world.members.filter(isHuman);
  const canContinue = humans.some((m) => m.age < 45);
  if (canContinue) return;
  const generation = Math.max(1, ...humans.map((m) => m.generation), ...world.ancestors.map((a) => a.generation)) + 1;
  const sex = rng() < 0.5 ? "male" : "female";
  const relative = createMember(world, rng, { role: sex === "male" ? "おじ" : "おば", sex, age: intBetween(rng, 22, 30), generation, parentIds: [] });
  world.members.push(relative);
  say(`遠い親戚の${relative.name}が家を継ぐために引っ越してきました。`, relative.id);
}

/** Roles are names for relations, so they are recomputed from the family tree. */
export function updateRoles(world: World): void {
  const here = new Set(world.members.map((m) => m.id));
  const childrenOf = (id: string) => world.members.filter((m) => m.parentIds.includes(id));
  for (const m of world.members) {
    if (!isHuman(m)) continue;
    const male = m.sex === "male";
    const kids = childrenOf(m.id);
    const hasGrandchild = kids.some((k) => childrenOf(k.id).length > 0) || hasGrandchildViaAncestors(world, m.id);
    if (hasGrandchild || (isElder(m) && kids.length > 0 && kids.every((k) => k.age >= 18))) m.role = male ? "祖父" : "祖母";
    else if (kids.length > 0) m.role = male ? "父" : "母";
    else if (m.spouseId && here.has(m.spouseId)) m.role = male ? "夫" : "妻";
    else if (m.age < 18 || m.parentIds.some((id) => here.has(id))) m.role = male ? "息子" : "娘";
    else if (m.spouseId) m.role = male ? "夫" : "妻"; // widowed
    else m.role = male ? "おじ" : "おば";
  }
}

/** A grandchild may live here while their parent has already passed away. */
function hasGrandchildViaAncestors(world: World, id: string): boolean {
  const deadKids = world.ancestors.filter((a) => a.parentIds.includes(id)).map((a) => a.id);
  return world.members.some((m) => m.parentIds.some((p) => deadKids.includes(p)));
}
