const SIZE = 2_147_483_647;
const STEP = 48_271;

/** Chance that is the same each time for the same `seed`, so that a finding can be looked at again. */
export const createChance = (seed: number) => {
  let state = (Math.abs(Math.trunc(seed)) % (SIZE - 1)) + 1;

  /** From 0 up to 1, and never 1. */
  const next = () => {
    state = (state * STEP) % SIZE;

    return (state - 1) / (SIZE - 1);
  };

  // The first ones of seeds that lie next to each other are alike.
  for (let time = 0; time < 5; time += 1) {
    next();
  }

  return {
    next,
    /** `0.2` is true in one of five times. */
    isTrue: (share: number) => next() < share,
    /** `2.5` is 2 or 3, each of them half of the time. */
    round: (average: number) => Math.floor(average + next()),
    /** One of them, by its weight. `undefined` where nothing weighs anything. */
    weigh: <Value>(all: [Value, number][]) => {
      const total = all.reduce((sum, [, weight]) => sum + weight, 0);

      let rest = next() * total;

      const [found] =
        all.find(([, weight]) => {
          rest -= weight;

          return rest < 0;
        }) ?? [];

      return found;
    },
  };
};
