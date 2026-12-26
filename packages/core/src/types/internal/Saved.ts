import type { Kept } from "src/types/internal/Kept";

/** What is written down for one account. It does not grow with time. */
export type Saved = {
  version: 1;
  /** When somebody came. */
  since: number;
  /** When something was shown last, whatever it was. */
  last: number | null;
  moments: { [name: string]: { count: number; days: number; day: string } };
  asks: { [name: string]: Kept };
  quiet: { [why: string]: { from: number; until: number } };
};
