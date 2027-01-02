/**
 * Data shapes of the world.
 * Everything here is plain JSON so the world can be saved, exported,
 * and later sent over the network to meet other families.
 */

/** Role is derived from family relations each year (see lifecycle.ts updateRoles). */
export type Role =
  | "父" | "母" | "祖父" | "祖母" | "息子" | "娘" | "夫" | "妻" | "おじ" | "おば"
  | "ロボット" | "犬" | "猫";

export type Sex = "male" | "female" | "none";

/** Appearance. Children inherit it from their parents with small changes. */
export interface Look {
  skin: string;
  hair: string;
  hairStyle: "short" | "spiky" | "long" | "bob" | "bun";
  outfit: string;
  accent: string;
}

export type RoomId = "living" | "kitchen" | "bedroom" | "kids" | "study" | "garden" | "outside";

export const ROOM_LABEL: Record<RoomId, string> = {
  living: "リビング",
  kitchen: "キッチン",
  bedroom: "寝室",
  kids: "子ども部屋",
  study: "書斎",
  garden: "庭",
  outside: "外出中",
};

/** Needs range from 0 (empty) to 100 (full). They decay over time. */
export interface Needs {
  hunger: number; // 満腹
  energy: number; // 体力
  fun: number; // 楽しさ
  social: number; // 人恋しさが満たされている度合い
}

/** Feelings range from 0 to 100 and drift back toward calm over time. */
export interface Feelings {
  joy: number; // 喜び
  sorrow: number; // 悲しみ
  worry: number; // 不安
}

export type KnowledgeSource = "ニュース" | "学校" | "趣味" | "家族" | "経験";

/** Something a member knows. It can be passed on to others by talking. */
export interface Knowledge {
  text: string;
  source: KnowledgeSource;
  /** Who it came from when told by family. */
  from?: string;
  /** Where it first came from, kept when passed on (e.g. news told by a parent). */
  origin?: KnowledgeSource;
  at: number;
}

export interface Thought {
  at: number;
  text: string;
}

export type Weather = "晴れ" | "くもり" | "雨" | "雪" | "台風" | "猛暑";

export interface NewsItem {
  at: number;
  title: string;
  /** "実際" = a real headline fetched by the local server; "世界" = made up inside the world. */
  kind: "実際" | "世界";
}

/**
 * A member's lasting character. It is given to the language model as that
 * member's own instructions every time they speak, think or write, so one
 * shared model plays each person consistently, as a separate agent.
 */
export interface Persona {
  firstPerson: string; // 一人称
  tone: string; // 口調
  values: string[]; // 大切にしていること
  dream: string; // 夢・目標
  /** Important life memories, newest last. */
  memories: { at: number; text: string }[];
}

/** What a member decided to do today (chosen by the member each morning). */
export interface Intent {
  day: number;
  action: ActionId;
  label: string;
  /** Set once the action has begun; the wish then stops pulling. */
  done?: boolean;
}

/** Personality traits range from 0 to 1. */
export interface Personality {
  sociable: number; // 社交的
  tidy: number; // 几帳面
  curious: number; // 好奇心
}

export type ActionId =
  | "sleep"
  | "eat"
  | "cook"
  | "help"
  | "talk"
  | "hobby"
  | "tv"
  | "clean"
  | "garden"
  | "work"
  | "school"
  | "walk"
  | "rest"
  | "outing"
  | "shop"
  | "play"
  | "splash"
  | "snowman"
  | "friends"
  | "idle";

/** Where in town a member is while outside the house. */
export type PlaceId = "school" | "office" | "shop" | "park" | "cafe" | "away";

export interface Member {
  id: string;
  name: string;
  role: Role;
  sex: Sex;
  age: number;
  /** Ids of parents. A parent may already be an ancestor or have left the house. */
  parentIds: string[];
  spouseId?: string;
  /** 1 for the founding couple's generation; children are +1. */
  generation: number;
  bornYear: number;
  look: Look;
  hobby: string;
  personality: Personality;
  needs: Needs;
  action: ActionId;
  room: RoomId;
  /** Simulated minutes until the current action ends. */
  remaining: number;
  /** Partner id while talking. */
  partnerId?: string;
  persona: Persona;
  intent?: Intent;
  feelings: Feelings;
  thoughts: Thought[];
  knowledge: Knowledge[];
  /** Hobby practice, grows while doing the hobby. */
  skill: number;
  /** Days left being ill. */
  sickDays: number;
  /** Season index (0 spring .. 3 winter) of the birthday. */
  birthSeason: number;
  /** Day number on which work / school was last attended. */
  job?: Job;
  attended?: { work?: number; school?: number; shop?: number; friends?: number };
  /** The day of the last walk: one a day is enough. */
  strolled?: number;
  /** The day this member last made a snowman. */
  snowman?: number;
  /** The day this member last helped with the cooking. */
  helped?: number;
  /** How often the member has cleaned on that day. */
  cleaned?: { day: number; times: number };
  /** Latest short line shown in a speech bubble. */
  says?: string;
}

export interface LogEntry {
  /** Simulated time in minutes from the world start. */
  at: number;
  memberId?: string;
  text: string;
  kind: "action" | "talk" | "diary" | "system" | "event" | "news" | "thought";
}

/** A member who has passed away. Kept so the family line can be traced. */
export interface Ancestor {
  id: string;
  name: string;
  role: Role;
  sex: Sex;
  generation: number;
  parentIds: string[];
  bornYear: number;
  diedYear: number;
  ageAtDeath: number;
}

export interface World {
  version: 3;
  seed: number;
  familyName: string;
  members: Member[];
  /** Simulated minutes since day 1, 00:00. */
  minutes: number;
  log: LogEntry[];
  ancestors: Ancestor[];
  /** Next number for member ids, so ids are never reused across generations. */
  nextId: number;
  weather: Weather;
  /** Latest news first-in at the end. */
  news: NewsItem[];
  /** Real headlines waiting to be broadcast at 19:00. */
  newsQueue: string[];
  /** Real time (ms since epoch) of the last save, used to catch up after a break. */
  savedAt?: number;
  /** Where and how the family lives. Changes with the family's choices. */
  home: Home;
  /** Household money in 万円. */
  money: Money;
  /** A big choice waiting for a member's answer (job, move, renovation...). */
  pendingChoice?: Choice;
  /** How the AI god tends to act, set by the watcher's words. */
  godPolicy?: GodPolicy;
  /** Events the watcher asked the god for, waiting for their time. */
  godOrders?: GodOrder[];
  /** The chat between the watcher and the god. */
  godChat?: GodMessage[];
}

export type GodPolicy = "normal" | "calm" | "harsh" | "lucky";

export interface GodOrder {
  id: string;
  eventId: string;
  memberId?: string;
  /** Sim minutes when it happens. */
  dueAt: number;
  /** The watcher's words, kept for the log. */
  text: string;
}

export interface GodMessage {
  from: "you" | "god";
  text: string;
  at: number;
}

export type HomeKind = "アパート" | "マンション" | "一戸建て" | "二世帯住宅" | "古民家";
export type AreaKind = "都会" | "郊外" | "下町" | "海辺の町" | "山あいの村";

export interface Home {
  kind: HomeKind;
  area: AreaKind;
  /** Rooms this home has. "outside" is never listed. */
  rooms: RoomId[];
  /** Yearly rent or loan payment in 万円. */
  housingCost: number;
  /** Minutes when the family moved in or last rebuilt. */
  since: number;
}

export interface Money {
  savings: number;
  /** Last year's totals, for the household panel. */
  income: number;
  expense: number;
  /** Savings at the start of each year, oldest first (kept short). */
  history: number[];
  /** How the family lives on what it has. Missing in older saves. */
  comfort?: Comfort;
}

/** Making ends meet, getting by, or with money to spare. */
export type Comfort = "節約" | "ふつう" | "ゆとり";

export interface Job {
  title: string;
  /** Yearly income in 万円. 0 while looking for work. */
  income: number;
}

export interface ChoiceOption {
  id: string;
  label: string;
}

/** A life choice a member makes in character. The model may pick; otherwise the persona-based default is used. */
export interface Choice {
  id: string;
  memberId: string;
  topic: string;
  options: ChoiceOption[];
  fallback: string;
  /** Minutes after which the fallback is applied if nobody answered. */
  deadline: number;
}
