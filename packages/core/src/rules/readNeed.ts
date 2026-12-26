import type { Need } from "src/types/internal/Need";
import type { Often } from "src/types/Often";

const isCount = (amount: number) => Number.isSafeInteger(amount) && amount > 0;

/** `null` is a number that nobody can count to. */
export const readNeed = (moment: string, often: Often): Need | null => {
  if (typeof often === "number") {
    if (!isCount(often)) {
      return null;
    }

    return { moment, often, amount: often, unit: "count" };
  }

  const [, digits] = /^(\d+) days$/.exec(often) ?? [];
  const amount = Number(digits);

  if (!isCount(amount)) {
    return null;
  }

  return { moment, often, amount, unit: "days" };
};
