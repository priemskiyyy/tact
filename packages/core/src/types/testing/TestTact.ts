import type { Tact } from "src/Tact";
import type { Asks } from "src/types/Asks";
import type { Current } from "src/types/Current";
import type { Drawn } from "src/types/Drawn";
import type { Duration } from "src/types/Duration";
import type { Storage } from "src/types/Storage";
import type { TactEvent } from "src/types/TactEvent";
import type { Life } from "src/types/testing/Life";
import type { Seen } from "src/types/testing/Seen";

/** Your rules, with a clock and a memory of their own. */
export type TestTact<Moment extends string, All extends Asks<Moment>> = {
  /** Another one after each `reopen`. */
  tact: Tact<Moment, All>;
  storage: Storage & { all: Map<string, string> };
  names: (keyof All & string)[];
  /** The names of those that a component draws, for a loop over `show`. */
  drawn: Drawn<All>[];
  events: TactEvent<keyof All & string>[];
  errors: unknown[];
  /** What is open. */
  now: () => Current<All> | null;
  /** Good things, and the calm after the last one. */
  moment: (...names: Moment[]) => Promise<Current<All> | null>;
  pass: (span: Duration) => Promise<void>;
  /** The app is closed and opened again. */
  reopen: () => Promise<void>;
  /** Lives many days in a moment, and says what was seen on which one. */
  live: (life: Life<Moment, All>) => Promise<Seen<keyof All & string>[]>;
  /** Which day it is. The first one is 1. */
  day: () => number;
};
