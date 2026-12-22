/** A gap this long in real time means nobody can have been watching: the PC slept or the window was suspended. */
export const AWAY_MS = 120_000;
/** Most simulated minutes lived in one update. Only fast-forward can owe more, and it need not be exact. */
const MAX_MINUTES = 120;

export interface ClockStep {
  /** Simulated minutes to live now. */
  minutes: number;
  /** Real milliseconds carried over to the next update. */
  rest: number;
  /** Simulated minutes nobody watched, to be caught up like time away (1 real second = 1 minute); otherwise 0. */
  away: number;
}

/**
 * How far the world moves for the real time since the last update. Timers run late in a hidden window
 * and stop while the PC sleeps, so a world that counted updates would fall behind the real clock.
 */
export function clockStep(elapsedMs: number, msPerMinute: number, rest = 0): ClockStep {
  if (elapsedMs >= AWAY_MS) return { minutes: 0, rest: 0, away: Math.floor(elapsedMs / 1000) };
  const owed = rest + Math.max(0, elapsedMs); // the PC's clock can be set back
  const due = Math.floor(owed / msPerMinute + 0.1); // a timer that fires a little early still counts
  return due > MAX_MINUTES ? { minutes: MAX_MINUTES, rest: 0, away: 0 } : { minutes: due, rest: owed - due * msPerMinute, away: 0 };
}
