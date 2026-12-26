import type { Drawn } from "src/types/Drawn";
import type { Says } from "src/types/testing/Says";

/** Many days of somebody: what happens on each of them, and what they say to a popup. */
export type Life<Moment extends string, All> = {
  days: number;
  each: Moment[] | ((day: number) => Moment[]);
  /** `"later"` without it. */
  says?: Says | ((name: Drawn<All>, day: number) => Says);
};
