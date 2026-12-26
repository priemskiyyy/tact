import type { Clock } from "src/types/Clock";
import type { ModelRule } from "src/types/testing/internal/ModelRule";

/** What is so outside of Tact, for one person of a crowd. */
export type Scene = {
  clock: Clock;
  rules: ModelRule[];
  gap: number;
  grace: number;
  /** The first one is 1. */
  getDay: () => number;
  /** What `when` says. */
  isSensible: (name: string) => boolean;
  /** Whether it stays open until somebody answers. A card of the system does not. */
  isDrawn: (name: string) => boolean;
  /** What `about` says. `null` is nothing to ask. */
  readAbout: (name: string) => string | null;
};
