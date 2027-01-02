import { diaryEntry, fallbackDiary } from "./diary";
import { onHour, type DecisionRequest, type PlanRequest, type ThoughtRequest } from "./events";
import { roomIn, settleSeason } from "./economy";
import { isBaby, isChild, isElder, isHuman, isPet, isWorker } from "./family";
import { passYear, seasonOf, yearOf, YEAR_DAYS } from "./lifecycle";
import { feel, learn, settle, share, think } from "./mind";
import type { Rng } from "./random";
import type { ActionId, LogEntry, Member, Needs, RoomId, World, PlaceId } from "./types";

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
  help: { label: "料理を手伝っている", room: () => "kitchen", minutes: [25, 40], effect: { fun: 1.0, social: 1.0 } },
  talk: { label: "おしゃべりしている", room: () => "living", minutes: [10, 25], effect: { social: 2.0, fun: 0.4 } },
  hobby: { label: "趣味に夢中", room: (m) => (isChild(m) ? "kids" : m.age >= 18 ? "study" : "living"), minutes: [30, 60], effect: { fun: 1.2 } },
  tv: { label: "テレビを見ている", room: () => "living", minutes: [20, 40], effect: { fun: 0.8 } },
  clean: { label: "掃除をしている", room: () => "living", minutes: [20, 30], effect: { fun: -0.1 } },
  garden: { label: "庭の手入れ中", room: () => "garden", minutes: [20, 40], effect: { fun: 0.7 } },
  work: { label: "仕事に出かけている", room: () => "outside", minutes: [480, 540], effect: { social: 0.15, fun: -0.05 } },
  school: { label: "学校に行っている", room: () => "outside", minutes: [400, 450], effect: { social: 0.3, fun: 0.1 } },
  rest: { label: "具合が悪くて休んでいる", room: () => "bedroom", minutes: [120, 240], effect: { energy: 0.2, fun: -0.05 } },
  outing: { label: "お出かけ中", room: () => "outside", minutes: [120, 180], effect: { fun: 1.0, social: 0.8 } },
  walk: { label: "散歩している", room: (m) => (isPet(m) ? "garden" : "outside"), minutes: [15, 30], effect: { fun: 1.5, energy: -0.05 } },
  shop: { label: "買い物に出かけている", room: () => "outside", minutes: [40, 70], effect: { fun: 0.3, social: 0.3 } },
  play: { label: "公園で遊んでいる", room: () => "outside", minutes: [50, 90], effect: { fun: 1.8, social: 1.0, energy: -0.1 } },
  splash: { label: "庭のプールで遊んでいる", room: () => "garden", minutes: [30, 60], effect: { fun: 1.8, social: 0.8, energy: -0.1 } },
  snowman: { label: "庭で雪だるまを作っている", room: () => "garden", minutes: [35, 55], effect: { fun: 1.8, social: 0.8, energy: -0.1 } },
  friends: { label: "友だちと会っている", room: () => "outside", minutes: [60, 120], effect: { social: 2.2, fun: 1.0 } },
  idle: { label: "ぼんやりしている", room: () => "living", minutes: [10, 20], effect: { energy: 0.05 } },
};

/** What a member is doing, in words that fit the season. */
export function actionLabel(action: ActionId, minutes: number): string {
  if (action === "garden" && seasonOf(minutes) === "秋") return "庭の落ち葉をはいている";
  return ACTIONS[action].label;
}

/** Base decay per simulated minute while awake. */
const DECAY: Needs = { hunger: 0.12, energy: 0.08, fun: 0.1, social: 0.07 };

const MAX_LOG = 300;

export type WorldEvent =
  | { type: "talk"; speakerId: string; listenerId: string }
  | { type: "diary"; memberId: string }
  | ThoughtRequest
  | PlanRequest
  | DecisionRequest;

export function hourOf(minutes: number): number {
  return Math.floor((minutes % 1440) / 60);
}

export function dayOf(minutes: number): number {
  return Math.floor(minutes / 1440) + 1;
}

/** Whoever in the family is cooking, for a child who would like to help. */
export function cookFor(world: Pick<World, "members">, child: Member): Member | undefined {
  return world.members.find((m) => m.id !== child.id && m.action === "cook");
}

/** The paddling pool is out in the garden on summer days without rain. */
export function poolIsOut(world: Pick<World, "minutes" | "weather" | "home">): boolean {
  return world.home.rooms.includes("garden") && seasonOf(world.minutes) === "夏" && ["晴れ", "くもり", "猛暑"].includes(world.weather);
}

/** Snow lies in the garden, enough for a snowman. */
export function snowLies(world: Pick<World, "weather" | "home">): boolean {
  return world.home.rooms.includes("garden") && world.weather === "雪";
}

export function isWeekend(minutes: number): boolean {
  const weekday = (dayOf(minutes) - 1) % 7; // day 1 is Monday
  return weekday >= 5;
}

export function formatTime(minutes: number): string {
  return `${String(hourOf(minutes)).padStart(2, "0")}:${String(Math.floor(minutes % 60)).padStart(2, "0")}`;
}

export function formatClock(minutes: number): string {
  return `${yearOf(minutes)}年目 ${seasonOf(minutes)} ${formatTime(minutes)}`;
}

/** Advances the world by `step` simulated minutes. Returns a new world. */
export function tick(world: World, rng: Rng, step = 5): { world: World; events: WorldEvent[] } {
  const next: World = structuredClone(world);
  const events: WorldEvent[] = [];
  tickInPlace(next, rng, step, events);
  return { world: next, events };
}

/** Upper bound for catching up after the app was closed: 14 real days. */
export const MAX_CATCH_UP_MINUTES = 14 * 24 * 60 * 60;

/**
 * Fast-forwards `minutes` without the language model (thoughts and diaries take ready-made words; talk is dropped).
 * Returns the important happenings (births, marriages, deaths, new years) for a digest.
 * Steps are 10 minutes so two weeks away finish in a few seconds.
 */
export function advance(world: World, rng: Rng, minutes: number, step = 10): { world: World; digest: LogEntry[] } {
  const next: World = structuredClone(world);
  const digest: LogEntry[] = [];
  const total = Math.min(minutes, MAX_CATCH_UP_MINUTES);
  for (let done = 0; done < total; done += step) {
    const last = next.log[next.log.length - 1];
    const events: WorldEvent[] = [];
    tickInPlace(next, rng, Math.min(step, total - done), events);
    for (const e of events) {
      if (e.type === "thought") applyThought(next, e.memberId, e.fallback);
      if (e.type === "diary") {
        const writer = next.members.find((m) => m.id === e.memberId);
        if (writer) pushLog(next, diaryEntry(next, writer, fallbackDiary(next, writer)));
      }
    }
    const from = last ? next.log.lastIndexOf(last) + 1 : 0;
    for (const entry of next.log.slice(from)) {
      const important = entry.kind === "system" || entry.text.endsWith("と教わりました。") || (entry.kind === "event" && !entry.text.startsWith("今日の天気") && !entry.text.includes("学校で「"));
      if (important && !entry.text.startsWith("季節は")) digest.push(entry);
    }
  }
  return { world: next, digest };
}

function tickInPlace(next: World, rng: Rng, step: number, events: WorldEvent[]): void {
  const before = next.minutes;
  next.minutes += step;

  const emit = (e: ThoughtRequest | PlanRequest | DecisionRequest) => events.push(e);
  // A new day is a new season; every fourth day a new year begins.
  if (dayOf(before) !== dayOf(next.minutes)) {
    const turn = settleSeason(next);
    if (turn) pushLog(next, { at: next.minutes, text: turn, kind: "event" });
    if ((dayOf(next.minutes) - 1) % YEAR_DAYS === 0) passYear(next, rng, emit);
    else pushLog(next, { at: next.minutes, text: `季節は${seasonOf(next.minutes)}になりました。`, kind: "system" });
  }
  // Outside happenings run once at the start of each simulated hour.
  if (hourOf(before) !== hourOf(next.minutes)) onHour(next, rng, hourOf(next.minutes), emit);

  for (const member of next.members) {
    applyNeeds(member, step);
    settle(member, step);
    practice(next, member, step);
    member.remaining -= step;
  }
  for (const member of next.members) {
    if (member.remaining <= 0 || (member.action === "splash" && !poolIsOut(next)) || (member.action === "snowman" && !snowLies(next)) || (member.action === "help" && !cookFor(next, member))) startNextAction(next, member, rng, events);
  }

  // One diary per day, written at 22:00 by a member chosen in turn.
  if (hourOf(before) < 22 && hourOf(next.minutes) >= 22) {
    const writers = next.members.filter((m) => !isPet(m) && !isBaby(m));
    if (writers.length > 0) {
      const writer = writers[(dayOf(next.minutes) - 1) % writers.length];
      events.push({ type: "diary", memberId: writer.id });
    }
  }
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

/** Hobbies get better with practice; every 10 points is remembered as a small achievement. */
function practice(world: World, member: Member, step: number): void {
  if (member.action !== "hobby") return;
  const before = Math.floor(member.skill / 10);
  member.skill = Math.min(100, member.skill + step * 0.02);
  const after = Math.floor(member.skill / 10);
  if (after > before) {
    const text = `${member.hobby}の腕前が${after}段になった`;
    learn(member, text, "趣味", world.minutes);
    feel(member, { joy: 15 });
    pushLog(world, { at: world.minutes, memberId: member.id, text: `${member.name}は${text}。`, kind: "event" });
  }
}

/** Records a thought and shows it in the log. Used by the window and while catching up. */
export function applyThought(world: World, memberId: string, text: string): void {
  const member = world.members.find((m) => m.id === memberId);
  if (!member || !text) return;
  think(member, text, world.minutes);
  pushLog(world, { at: world.minutes, memberId, text: `${member.name}（心の声）${text}`, kind: "thought" });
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
      // Talking comforts, and passes on what one knows (this is how knowledge crosses generations).
      feel(member, { sorrow: -6, worry: -4 });
      feel(partner, { sorrow: -6, worry: -4 });
      if (isHuman(member) && isHuman(partner) && partner.age >= 4 && rng() < 0.3) {
        const told = share(member, partner, world.minutes, rng());
        if (told) pushLog(world, { at: world.minutes, memberId: partner.id, text: `${partner.name}は${member.name}から「${told.text}」と教わりました。`, kind: "talk" });
      }
      events.push({ type: "talk", speakerId: member.id, listenerId: partner.id });
      return;
    }
    begin(world, member, "idle", rangeIn(rng, ACTIONS.idle.minutes));
    return;
  }
  if (action === "work" || action === "school" || action === "shop" || action === "friends") member.attended = { ...member.attended, [action]: dayOf(world.minutes) };
  if (action === "snowman") member.snowman = dayOf(world.minutes);
  if (action === "help") {
    member.helped = dayOf(world.minutes);
    // Both enjoy it, and it takes the edge off a bad day.
    for (const m of [member, cookFor(world, member)]) if (m) feel(m, { joy: 8, worry: -3 });
  }
  if (action === "walk" && !isPet(member)) member.strolled = dayOf(world.minutes);
  if (action === "clean") {
    const day = dayOf(world.minutes);
    member.cleaned = { day, times: (member.cleaned?.day === day ? member.cleaned.times : 0) + 1 };
  }
  begin(world, member, action, rangeIn(rng, ACTIONS[action].minutes));
}

function begin(world: World, member: Member, action: ActionId, minutes: number): void {
  const changed = member.action !== action;
  member.action = action;
  member.room = roomIn(world.home, ACTIONS[action].room(member));
  member.remaining = minutes;
  if (member.intent?.action === action) member.intent.done = true;
  if (changed && action !== "talk") {
    pushLog(world, { at: world.minutes, memberId: member.id, text: `${member.name}は${actionLabel(action, world.minutes)}。`, kind: "action" });
  }
}

/** Something from outside ends what a member is doing. Whoever was talking with them turns to something else. */
export function interrupt(world: World, member: Member, action: ActionId, room: RoomId, minutes: number): void {
  for (const m of world.members) {
    if (m.partnerId !== member.id) continue;
    m.partnerId = undefined;
    m.remaining = 0;
  }
  member.partnerId = undefined;
  member.says = undefined;
  member.action = action;
  member.room = room;
  member.remaining = minutes;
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
    eat: (100 - hunger) * 1.3 + (mealTime ? 35 : hunger > 45 ? -35 : 0), // no eating all day between meals
    idle: 10 + member.feelings.sorrow * 0.4, // sad people sit still
  };
  if (member.sickDays > 0 && !night) return { rest: 200, eat: scores.eat, sleep: scores.sleep };
  if (isBaby(member)) {
    scores.sleep = (scores.sleep ?? 0) + 20; // babies sleep a lot
    scores.talk = (100 - social) * 0.8; // being held counts as talking
    return scores;
  }
  // Grown-ups and school kids rarely nap in the daytime unless exhausted.
  if (!night && energy > 20 && !isElder(member)) scores.sleep = (scores.sleep ?? 0) - 45;
  if (isPet(member)) {
    scores.eat = (100 - hunger) * 1.3 + (mealTime ? 35 : 0);
    scores.walk = (100 - fun) * 0.9 - (["雨", "雪", "台風"].includes(world.weather) ? 70 : 0);
    scores.talk = (100 - social) * 0.6; // playing with the family
    return scores;
  }
  // Character shows even when nothing is lacking: some like company, some like quiet.
  scores.talk = (100 - social) * (0.5 + p.sociable) + (p.sociable - 0.5) * 20 + member.feelings.joy * 0.15 + member.feelings.worry * 0.2;
  scores.hobby = (100 - fun) * (0.5 + p.curious) + (p.curious - 0.5) * 16 + 5;
  scores.tv = (100 - fun) * 0.6 + 1;
  const cleanings = member.cleaned?.day === dayOf(world.minutes) ? member.cleaned.times : 0;
  if (cleanings < (member.role === "ロボット" ? 3 : 1)) scores.clean = p.tidy * 35 + (member.role === "ロボット" ? 30 : 0);
  if ((isElder(member) || p.curious > 0.7) && world.home.rooms.includes("garden")) scores.garden = (100 - fun) * 0.7 + 10;
  if (hour === 19) scores.tv = (scores.tv ?? 0) + 40; // the evening news
  const badWeather = ["雨", "雪", "台風"].includes(world.weather);
  const season = seasonOf(world.minutes);
  if (season === "冬" && scores.garden !== undefined) scores.garden -= 25;
  if (season === "冬" || badWeather) scores.tv += 5;
  if (season === "秋") scores.hobby += 4;
  if (badWeather && scores.garden !== undefined) scores.garden -= 80;
  if (world.weather === "猛暑" && scores.garden !== undefined) scores.garden -= 30;
  if ((isWorker(member) || member.role === "ロボット") && [6, 11, 18].includes(hour)) scores.cook = 70;
  if (isWorker(member) && member.job?.income !== 0 && weekday && hour >= 8 && hour < 10 && member.attended?.work !== dayOf(world.minutes)) scores.work = 110;
  if (isChild(member) && weekday && hour >= 7 && hour < 9 && member.attended?.school !== dayOf(world.minutes)) scores.school = 110;
  // A child helps whoever is cooking, once a day, and sociable ones more readily.
  if (isHuman(member) && member.age >= 5 && member.age <= 12 && member.helped !== dayOf(world.minutes) && cookFor(world, member)) scores.help = (100 - fun) * 0.5 + p.sociable * 20 + 40;
  // Life outside the house: shopping, the park, friends, walks.
  const today = dayOf(world.minutes);
  const daytime = hour >= 9 && hour < 18;
  if (world.weather !== "台風") {
    // Rain and snow keep people in, but not all of them; the midday sun of a heat wave does too.
    const heat = world.weather === "猛暑" && hour >= 11 && hour < 16;
    const wet = world.weather === "雨" || world.weather === "雪";
    if ((isWorker(member) || isElder(member) || member.role === "ロボット") && hour >= 10 && hour < 20 && member.attended?.shop !== today)
      scores.shop = 30 + (100 - fun) * 0.2 + (member.role === "ロボット" ? 15 : 0) - (wet ? 12 : 0) - (heat ? 10 : 0);
    // Children play in the snow, but not in the rain.
    if (isChild(member) && member.age <= 12 && world.weather !== "雨" && ((weekday && hour >= 15 && hour < 18) || (!weekday && daytime)))
      scores.play = (100 - fun) * 0.8 + (world.weather === "雪" ? 32 : 25) - (heat ? 45 : 0);
    if (member.age >= 13 && member.age < 70 && member.role !== "ロボット" && member.attended?.friends !== today && (!weekday ? daytime : hour >= 17 && hour < 21))
      scores.friends = (100 - social) * 0.6 + p.sociable * 60 - 8 - (wet ? 10 : 0);
    // Walks: morning and late afternoon, any time in the cool seasons, and in the evening breeze in summer.
    const strollHour = (hour >= 6 && hour < 8) || (hour >= 16 && hour < (season === "夏" ? 20 : 18)) || ((season === "春" || season === "秋") && daytime);
    if (strollHour && !wet && !heat && member.strolled !== today)
      scores.walk = (100 - fun) * 0.4 + (isElder(member) ? 30 : 10) + { 春: 18, 夏: 6, 秋: 16, 冬: -8 }[season];
  }
  // Play in the garden. School children get there after school.
  // A paddling pool: the hotter it is, the better.
  const free = !isChild(member) || !weekday || hour >= 15;
  if (isHuman(member) && member.age >= 3 && member.age <= 12 && daytime && hour >= 10 && free) {
    if (poolIsOut(world)) scores.splash = (100 - fun) * 0.8 + (world.weather === "猛暑" ? 40 : 28);
    // One snowman a day.
    if (snowLies(world) && member.snowman !== today) scores.snowman = (100 - fun) * 0.8 + 38;
  }
  // Money shows in how the day is spent: free pleasures when it is short, shops and visits when there is plenty.
  const comfort = world.money.comfort;
  if (comfort === "節約") {
    for (const a of ["shop", "friends"] as const) if (scores[a] !== undefined) scores[a] -= 18;
    for (const a of ["walk", "garden"] as const) if (scores[a] !== undefined) scores[a] += 10;
  } else if (comfort === "ゆとり") {
    for (const a of ["shop", "friends"] as const) if (scores[a] !== undefined) scores[a] += 8;
  }
  // Something else for a change: the thing just done pulls less.
  if (!night && ["talk", "hobby", "tv", "garden", "play", "splash"].includes(member.action)) scores[member.action] = (scores[member.action] ?? 0) - 14;
  // The member's own wish for today.
  if (member.intent && member.intent.day === dayOf(world.minutes) && !member.intent.done && !night) {
    const wish = member.intent.action;
    const gardenOpen = wish === "garden" && world.home.rooms.includes("garden") && !badWeather;
    // A wish adds to what can be done now; it does not make a garden, or a second round of cleaning.
    if (scores[wish] !== undefined || gardenOpen) scores[wish] = (scores[wish] ?? 0) + 35;
  }
  if (night) {
    for (const key of Object.keys(scores) as ActionId[]) if (key !== "sleep") scores[key] = (scores[key] ?? 0) - 60;
  }
  return scores;
}

/** Talking would cut these short. */
const NOT_NOW: ActionId[] = ["sleep", "talk", "eat", "cook", "help", "rest"];

function findTalkPartner(world: World, member: Member, rng: Rng): Member | undefined {
  const candidates = world.members.filter(
    (m) => m.id !== member.id && m.room !== "outside" && !NOT_NOW.includes(m.action) && !(isPet(m) && isPet(member)) && !(isBaby(m) && isBaby(member)),
  );
  if (candidates.length === 0) return undefined;
  return candidates[Math.floor(rng() * candidates.length)];
}

/** Where in town a member is, or undefined while at home. Pure, so a server can use it too. */
export function placeOf(member: Member): PlaceId | undefined {
  if (member.room !== "outside") return undefined;
  switch (member.action) {
    case "school": return "school";
    case "work": return "office";
    case "shop": return "shop";
    case "play":
    case "walk": return "park";
    case "friends": return "cafe";
    default: return "away";
  }
}
