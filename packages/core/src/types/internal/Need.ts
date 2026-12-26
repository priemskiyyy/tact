import type { Often } from "src/types/Often";

/** One moment that has to come first, as somebody wrote it and as it is counted. */
export type Need = {
  moment: string;
  often: Often;
  amount: number;
  unit: "count" | "days";
};
