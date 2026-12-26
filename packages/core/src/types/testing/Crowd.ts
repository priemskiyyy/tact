import type { Storage } from "src/types/Storage";
import type { Says } from "src/types/testing/Says";

/** Who lives with your rules, and for how long. Everything has a default. */
export type Crowd<Moment extends string, All> = {
  /** `100` without it. */
  people?: number;
  /** `90` without it. */
  days?: number;
  /** The same seed is the same people. `1` without it. */
  seed?: number;
  /** How often each good moment comes on a day, on average: `0.5` is every other day. Without it everybody has habits of their own. */
  habits?: { [Name in Moment]: number };
  /** For how many of them an ask makes sense, from 0 to 1. Without it that is everybody, and one of ten for what is urgent. */
  when?: {
    [
      Name in keyof All as All[Name] extends
        { when: unknown } | { about: unknown }
        ? Name
        : never
    ]?: number;
  };
  /** How often each answer is given, next to the others. `{ later: 3, no: 1 }` is a no in one of four times. */
  says?: { [One in Says]?: number };
  /** Yours, in place of one that never fails. It is written to, and cleaned up afterwards. */
  storage?: Storage;
};
