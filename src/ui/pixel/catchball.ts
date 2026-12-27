/** Playing catch: who throws to whom, and where the ball is. */
export interface Player { id: string; x: number; y: number }

/** Neighbours in a row play together; one left over keeps a ball to themselves. */
export function pairUp<T extends Player>(players: T[]): [T, T][] {
  const row = [...players].sort((a, b) => a.x - b.x);
  const pairs: [T, T][] = [];
  for (let i = 0; i + 1 < row.length; i += 2) pairs.push([row[i], row[i + 1]]);
  return pairs;
}

const FLIGHT = 0.9;
const HELD = 0.45;
const HAND = { x: 6, y: 9 };

/** The ball at a moment: held for a little, then flying in an arc to the other one, and back. */
export function ballAt(clock: number, left: Player, right: Player): { x: number; y: number; turn: number } {
  const turn = FLIGHT + HELD;
  const n = Math.floor(clock / turn);
  const [from, to, way] = n % 2 === 0 ? [left, right, 1] : [right, left, -1];
  const t = Math.max(0, (clock - n * turn - HELD) / FLIGHT);
  const a = { x: from.x + way * HAND.x, y: from.y - HAND.y };
  const b = { x: to.x - way * HAND.x, y: to.y - HAND.y };
  const high = 6 + Math.abs(b.x - a.x) * 0.25;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - high * 4 * t * (1 - t), turn: way * t * Math.PI * 2 };
}
