import type { Clock } from "src/types/Clock";

type Timer = { due: number; run: () => void };

/** Nine in the morning, so that a day has room on both sides. */
const MORNING = new Date(2027, 0, 1, 9).getTime();

/**
 * A clock that stands still until you move it. `pass` runs the timers on the
 * way, and `set` puts it somewhere else without them.
 *
 * @example
 * ```ts
 * const { clock, pass } = createTestClock();
 *
 * await pass(1_000);
 * ```
 */
export const createTestClock = (time = MORNING) => {
  const timers = new Set<Timer>();

  let now = time;

  const clock: Clock = {
    now: () => now,
    after: (milliseconds, run) => {
      const timer = { due: now + milliseconds, run };

      timers.add(timer);

      return () => {
        timers.delete(timer);
      };
    },
  };

  const findNext = (end: number) => {
    const [next] = [...timers]
      .filter(({ due }) => due <= end)
      .sort((one, other) => one.due - other.due);

    return next;
  };

  return {
    clock,
    set: (to: number) => {
      now = to;
    },
    /** `idle` is what has to be done after each timer, before the time goes on. */
    pass: async (milliseconds: number, idle = async () => {}) => {
      const end = now + milliseconds;

      await idle();

      for (let next = findNext(end); next; next = findNext(end)) {
        timers.delete(next);
        now = Math.max(now, next.due);
        next.run();
        await idle();
      }

      now = Math.max(now, end);
    },
  };
};
