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

export type RoomId = "living" | "kitchen" | "bedroom" | "kids" | "garden" | "outside";

export const ROOM_LABEL: Record<RoomId, string> = {
  living: "リビング",
  kitchen: "キッチン",
  bedroom: "寝室",
  kids: "子ども部屋",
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
  | "idle";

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
  attended?: { work?: number; school?: number };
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
}
