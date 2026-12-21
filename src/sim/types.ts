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
  /** Latest short line shown in a speech bubble. */
  says?: string;
}

export interface LogEntry {
  /** Simulated time in minutes from the world start. */
  at: number;
  memberId?: string;
  text: string;
  kind: "action" | "talk" | "diary" | "system";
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
  version: 2;
  seed: number;
  familyName: string;
  members: Member[];
  /** Simulated minutes since day 1, 00:00. */
  minutes: number;
  log: LogEntry[];
  ancestors: Ancestor[];
  /** Next number for member ids, so ids are never reused across generations. */
  nextId: number;
  /** Real time (ms since epoch) of the last save, used to catch up after a break. */
  savedAt?: number;
}
