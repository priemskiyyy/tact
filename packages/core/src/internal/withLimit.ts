import { LATE } from "src/internal/late";
import { PATIENCE } from "src/internal/patience";
import type { Clock } from "src/types/Clock";

/** The answer of `work`, or `LATE` when it takes too long. */
export const withLimit = <Out>(
  work: Out | Promise<Out>,
  clock: Clock,
): Promise<Out | typeof LATE> =>
  new Promise((resolve, reject) => {
    const wait = (): (() => void) => {
      const due = clock.now() + PATIENCE;

      return clock.after(PATIENCE, () => {
        // The phone slept, and so did whoever has to answer.
        if (clock.now() > due + PATIENCE) {
          stop = wait();

          return;
        }

        resolve(LATE);
      });
    };

    let stop = wait();

    Promise.resolve(work)
      .then(resolve, reject)
      .finally(() => {
        stop();
      });
  });
