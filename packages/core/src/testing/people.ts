import type { Says } from "src/types/testing/Says";

type Person = {
  who: string;
  says: Says;
  /** Comes on every so many days. */
  comes: number;
  /** After so many days there is something new to ask about. `null` is never. */
  news: number | null;
  /** Whether what is urgent stays urgent. For the others it never is. */
  isUrgent: boolean;
};

/** Who lives a year with your rules. */
export const PEOPLE: Person[] = [
  {
    who: "somebody who always says later",
    says: "later",
    comes: 1,
    news: null,
    isUrgent: false,
  },
  {
    who: "somebody who closes the app instead of answering",
    says: "leaves",
    comes: 1,
    news: null,
    isUrgent: false,
  },
  {
    who: "somebody who says no, with something new to ask about each week,",
    says: "no",
    comes: 1,
    news: 7,
    isUrgent: false,
  },
  {
    who: "somebody who comes once a week",
    says: "later",
    comes: 7,
    news: null,
    isUrgent: false,
  },
  {
    who: "somebody for whom the urgent stays urgent",
    says: "later",
    comes: 1,
    news: null,
    isUrgent: true,
  },
];
