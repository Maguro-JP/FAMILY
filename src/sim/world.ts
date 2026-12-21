import { isChild, isPet, isWorker } from "./family";
import type { Rng } from "./random";
import type { ActionId, LogEntry, Member, Needs, RoomId, World } from "./types";

/**
 * Rule based life simulation.
 * Behaviour is decided by needs and personality, not by the language model.
 * The model only writes words (lines and diaries), so the world keeps living
 * even when the model is not running.
 */

interface ActionDef {
  label: string;
  room: (m: Member) => RoomId;
  minutes: [number, number];
  /** Change of each need per simulated minute while doing the action. */
  effect: Partial<Needs>;
}

export const ACTIONS: Record<ActionId, ActionDef> = {
  sleep: { label: "眠っている", room: (m) => (isChild(m) ? "kids" : m.role === "ロボット" ? "living" : "bedroom"), minutes: [60, 120], effect: { energy: 0.35, hunger: 0.05 } },
  eat: { label: "ごはんを食べている", room: () => "kitchen", minutes: [20, 30], effect: { hunger: 2.5, social: 0.3 } },
  cook: { label: "料理をしている", room: () => "kitchen", minutes: [30, 45], effect: { fun: 0.3 } },
  talk: { label: "おしゃべりしている", room: () => "living", minutes: [10, 25], effect: { social: 2.0, fun: 0.4 } },
  hobby: { label: "趣味に夢中", room: (m) => (isChild(m) ? "kids" : "living"), minutes: [30, 60], effect: { fun: 1.2 } },
  tv: { label: "テレビを見ている", room: () => "living", minutes: [20, 40], effect: { fun: 0.8 } },
  clean: { label: "掃除をしている", room: () => "living", minutes: [20, 30], effect: { fun: -0.1 } },
  garden: { label: "庭の手入れ中", room: () => "garden", minutes: [20, 40], effect: { fun: 0.7 } },
  work: { label: "仕事に出かけている", room: () => "outside", minutes: [240, 300], effect: { social: 0.15, fun: -0.05 } },
  school: { label: "学校に行っている", room: () => "outside", minutes: [240, 300], effect: { social: 0.3, fun: 0.1 } },
  walk: { label: "散歩している", room: () => "garden", minutes: [15, 30], effect: { fun: 1.5, energy: -0.05 } },
  idle: { label: "ぼんやりしている", room: () => "living", minutes: [10, 20], effect: { energy: 0.05 } },
};

/** Base decay per simulated minute while awake. */
const DECAY: Needs = { hunger: 0.12, energy: 0.08, fun: 0.1, social: 0.07 };

const MAX_LOG = 300;

export type WorldEvent =
  | { type: "talk"; speakerId: string; listenerId: string }
  | { type: "diary"; memberId: string };

export function hourOf(minutes: number): number {
  return Math.floor((minutes % 1440) / 60);
}

export function dayOf(minutes: number): number {
  return Math.floor(minutes / 1440) + 1;
}

export function isWeekend(minutes: number): boolean {
  const weekday = (dayOf(minutes) - 1) % 7; // day 1 is Monday
  return weekday >= 5;
}

export function formatClock(minutes: number): string {
  const h = hourOf(minutes);
  const m = Math.floor(minutes % 60);
  return `${dayOf(minutes)}日目 ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Advances the world by `step` simulated minutes. Returns a new world. */
export function tick(world: World, rng: Rng, step = 5): { world: World; events: WorldEvent[] } {
  const next: World = structuredClone(world);
  const events: WorldEvent[] = [];
  const before = next.minutes;
  next.minutes += step;

  for (const member of next.members) {
    applyNeeds(member, step);
    member.remaining -= step;
  }
  for (const member of next.members) {
    if (member.remaining <= 0) startNextAction(next, member, rng, events);
  }

  // One diary per day, written at 22:00 by a member chosen in turn.
  if (hourOf(before) < 22 && hourOf(next.minutes) >= 22) {
    const writers = next.members.filter((m) => !isPet(m));
    if (writers.length > 0) {
      const writer = writers[(dayOf(next.minutes) - 1) % writers.length];
      events.push({ type: "diary", memberId: writer.id });
    }
  }
  return { world: next, events };
}

function applyNeeds(member: Member, step: number): void {
  const effect = ACTIONS[member.action].effect;
  const asleep = member.action === "sleep";
  for (const key of Object.keys(DECAY) as (keyof Needs)[]) {
    const decay = asleep && key !== "hunger" ? 0 : DECAY[key];
    const robot = member.role === "ロボット" && key === "hunger" ? 0.3 : 1; // robots barely need food
    member.needs[key] = clamp(member.needs[key] + ((effect[key] ?? 0) - decay * robot) * step);
  }
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function startNextAction(world: World, member: Member, rng: Rng, events: WorldEvent[]): void {
  member.partnerId = undefined;
  member.says = undefined;
  const action = chooseAction(world, member, rng);
  if (action === "talk") {
    const partner = findTalkPartner(world, member, rng);
    if (partner) {
      const minutes = rangeIn(rng, ACTIONS.talk.minutes);
      begin(world, member, "talk", minutes);
      begin(world, partner, "talk", minutes);
      member.partnerId = partner.id;
      partner.partnerId = member.id;
      events.push({ type: "talk", speakerId: member.id, listenerId: partner.id });
      return;
    }
    begin(world, member, "idle", rangeIn(rng, ACTIONS.idle.minutes));
    return;
  }
  begin(world, member, action, rangeIn(rng, ACTIONS[action].minutes));
}

function begin(world: World, member: Member, action: ActionId, minutes: number): void {
  const changed = member.action !== action;
  member.action = action;
  member.room = ACTIONS[action].room(member);
  member.remaining = minutes;
  if (changed && action !== "talk") {
    pushLog(world, { at: world.minutes, memberId: member.id, text: `${member.name}は${ACTIONS[action].label}。`, kind: "action" });
  }
}

export function pushLog(world: World, entry: LogEntry): void {
  world.log.push(entry);
  if (world.log.length > MAX_LOG) world.log.splice(0, world.log.length - MAX_LOG);
}

function rangeIn(rng: Rng, [min, max]: [number, number]): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Picks the action with the highest score. Exported for tests. */
export function chooseAction(world: World, member: Member, rng: Rng): ActionId {
  const scores = scoreActions(world, member);
  let best: ActionId = "idle";
  let bestScore = -Infinity;
  for (const [action, score] of Object.entries(scores) as [ActionId, number][]) {
    const noisy = score + rng() * 15; // small randomness keeps days from repeating exactly
    if (noisy > bestScore) {
      bestScore = noisy;
      best = action;
    }
  }
  return best;
}

export function scoreActions(world: World, member: Member): Partial<Record<ActionId, number>> {
  const hour = hourOf(world.minutes);
  const night = hour >= 22 || hour < 6;
  const mealTime = hour === 7 || hour === 12 || hour === 19;
  const weekday = !isWeekend(world.minutes);
  const { hunger, energy, fun, social } = member.needs;
  const p = member.personality;

  const scores: Partial<Record<ActionId, number>> = {
    sleep: night ? 120 : (100 - energy) * 1.2 - 50,
    eat: (100 - hunger) * 1.3 + (mealTime ? 35 : 0),
    idle: 10,
  };
  if (isPet(member)) {
    scores.walk = (100 - fun) * 0.9;
    scores.talk = (100 - social) * 0.6; // playing with the family
    return scores;
  }
  scores.talk = (100 - social) * (0.5 + p.sociable);
  scores.hobby = (100 - fun) * (0.5 + p.curious);
  scores.tv = (100 - fun) * 0.6;
  scores.clean = p.tidy * 35 + (member.role === "ロボット" ? 30 : 0);
  if (member.role === "祖父" || member.role === "祖母" || p.curious > 0.7) scores.garden = (100 - fun) * 0.7 + 10;
  if ((isWorker(member) || member.role === "ロボット") && [6, 11, 18].includes(hour)) scores.cook = 70;
  if (isWorker(member) && weekday && hour >= 8 && hour < 10 && !didToday(world, member, "work")) scores.work = 110;
  if (isChild(member) && weekday && hour >= 7 && hour < 9 && !didToday(world, member, "school")) scores.school = 110;
  if (night) {
    for (const key of Object.keys(scores) as ActionId[]) if (key !== "sleep") scores[key] = (scores[key] ?? 0) - 60;
  }
  return scores;
}

function didToday(world: World, member: Member, action: ActionId): boolean {
  const dayStart = (dayOf(world.minutes) - 1) * 1440;
  const label = `${member.name}は${ACTIONS[action].label}。`;
  return world.log.some((e) => e.at >= dayStart && e.memberId === member.id && e.text === label);
}

function findTalkPartner(world: World, member: Member, rng: Rng): Member | undefined {
  const candidates = world.members.filter(
    (m) => m.id !== member.id && m.room !== "outside" && m.action !== "sleep" && m.action !== "talk" && !(isPet(m) && isPet(member)),
  );
  if (candidates.length === 0) return undefined;
  return candidates[Math.floor(rng() * candidates.length)];
}
