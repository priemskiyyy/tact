import type { Clock } from "src/types/Clock";

// The core knows neither a browser nor Node, and both have these two.
declare const setTimeout: (run: () => void, milliseconds: number) => unknown;
declare const clearTimeout: (timer: unknown) => void;

/** The clock on the wall. */
export const createClock = (): Clock => ({
  now: () => Date.now(),
  after: (milliseconds, run) => {
    const timer = setTimeout(run, milliseconds);

    return () => {
      clearTimeout(timer);
    };
  },
});
