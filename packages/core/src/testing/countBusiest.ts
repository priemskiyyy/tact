import type { Seen } from "src/types/testing/Seen";

/** The most that somebody saw within so many days. */
export const countBusiest = (seen: Seen[], days: number) =>
  Math.max(
    0,
    ...seen.map(
      ({ day: first }) =>
        seen.filter(({ day }) => day >= first && day < first + days).length,
    ),
  );
