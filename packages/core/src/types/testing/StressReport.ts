/**
 * What became of a crowd. `asks` has a line for each of yours.
 *
 * @example
 * ```ts
 * const { asks, busiestWeek } = await stress(tact);
 *
 * console.log(asks.premium.reach, asks.premium.firstDay, busiestWeek);
 * ```
 */
export type StressReport<Name extends string = string> = {
  people: number;
  days: number;
  seed: number;
  /** What came against your rules. Empty is good, and anything else is a storage that forgets, or a fault of Tact. */
  findings: string[];
  /** What `onError` heard, and how often. */
  problems: { message: string; times: number }[];
  /** So many popups at most that Tact chose came to one person within seven days. */
  busiestWeek: number;
  asks: {
    [One in Name]: {
      /** How many of the people saw it, from 0 to 1. */
      reach: number;
      /** So often at most to one person. */
      most: number;
      /** The day by which half of those who saw it had seen it. `null` when nobody did. */
      firstDay: number | null;
    };
  };
};
