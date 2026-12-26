import type { Answer } from "src/types/Answer";

/** What is kept of one ask. `times` and `end` are for this `about` only, and `last` is for all of them. */
export type Kept = {
  about: string;
  times: number;
  end: Answer | null;
  last: number | null;
};
