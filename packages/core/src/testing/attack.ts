import type { Tact } from "src/Tact";
import { readSpan } from "src/rules/readSpan";
import { countBusiest } from "src/testing/countBusiest";
import { createTestTact } from "src/testing/createTestTact";
import { PEOPLE } from "src/testing/people";
import type { Ask } from "src/types/Ask";
import type { Asks } from "src/types/Asks";
import type { Duration } from "src/types/Duration";
import type { Seen } from "src/types/testing/Seen";

type Limits = {
  /** So many popups on one day are fine. `1` without it, and what is urgent does not count. */
  day?: number;
  /** So many popups in one week are fine. `3` without it. */
  week?: number;
  /** So often one of them may come in a year. `12` without it. */
  year?: number;
  /** How often you release, such as `"7d"`. An urgent update begins anew with each version. */
  releases?: Duration;
};

type Person = (typeof PEOPLE)[number];

/** `kind` is the same for everybody who has the same thing to say, and the worst one speaks. */
type Complaint = { kind: string; count: number; text: string };

const YEAR = 365;
const DAY = 86_400_000;

/** An iPhone shows the card for a rating so often in a year, whatever an app does. */
const RATINGS = 3;

const live = async (tact: Tact, { says, comes, news, isUrgent }: Person) => {
  const { asks, moments } = tact.options;

  let today = 1;

  const test = await createTestTact(tact, {
    when: Object.fromEntries(
      Object.entries(asks).flatMap(([name, ask]) => {
        if (ask.when === undefined) {
          return [];
        }

        return [[name, () => isUrgent || ask.isUrgent !== true]];
      }),
    ),
    about: Object.fromEntries(
      Object.entries(asks).flatMap(([name, ask]) => {
        if (ask.about === undefined) {
          return [];
        }

        const find = () => {
          if (ask.isUrgent === true && !isUrgent) {
            return null;
          }

          if (news === null) {
            return 0;
          }

          return Math.floor(today / news);
        };

        return [[name, find]];
      }),
    ),
  });

  return test.live({
    days: YEAR,
    each: (day) => {
      today = day;

      if (day !== 1 && day % comes !== 0) {
        return [];
      }

      return [...moments, ...moments, ...moments];
    },
    says,
  });
};

const findAdvice = ({ every }: Ask, isAnew: boolean) => {
  if (!isAnew) {
    return "Give it times, or a longer every.";
  }

  // Without `every` it comes once for each thing, and `every` alone would make that many times.
  if (every === undefined) {
    return `Write every: "31d", times: 1, because something new is asked anew.`;
  }

  return "Write a longer every, because times begin anew with something new.";
};

const listComplaints = (
  { asks }: { asks: Asks },
  { who, says, comes, news, isUrgent }: Person,
  seen: Seen[],
  { day: most, week, year }: Required<Omit<Limits, "releases">>,
) => {
  const busiest = countBusiest(seen, 7);

  const crowded = countBusiest(
    seen.filter(({ ask }) => asks[ask]?.isUrgent !== true),
    1,
  );

  const complaints = Object.entries(asks).flatMap(([name, ask]) => {
    const days = seen.flatMap(({ ask: one, day }) => {
      if (one !== name) {
        return [];
      }

      return [day];
    });

    const often = days.length;
    const found: Complaint[] = [];

    if (ask.run !== undefined && often > RATINGS) {
      found.push({
        kind: `often ${name}`,
        count: often,
        text: `"${name}" runs ${often} times in a year, and an iPhone shows a rating ${RATINGS} times. Write every: "122d".`,
      });
    }

    if (ask.run === undefined && often > year) {
      const isAnew = ask.about !== undefined && news !== null;

      found.push({
        kind: `often ${name}`,
        count: often,
        text: `${who} sees "${name}" ${often} times in a year. ${findAdvice(ask, isAnew)}`,
      });
    }

    if (days[0] === 1 && ask.isUrgent !== true) {
      found.push({
        kind: `first ${name}`,
        count: 1,
        text: `"${name}" comes on the first day. Leave grace as it is.`,
      });
    }

    // The others may miss something that they had no reason to see.
    const isPatient = says === "later" && comes === 1;

    if (often === 0 && isPatient && (isUrgent || ask.isUrgent !== true)) {
      found.push({
        kind: `never ${name}`,
        count: 1,
        text: `"${name}" never comes for ${who}. Something before it always wins, or it waits for what does not happen.`,
      });
    }

    return found;
  });

  if (crowded > most) {
    complaints.push({
      kind: "day",
      count: crowded,
      text: `${who} sees ${crowded} on one day. Write a gap of a day or longer.`,
    });
  }

  if (busiest > week) {
    complaints.push({
      kind: "crowd",
      count: busiest,
      text: `${who} sees ${busiest} in one week. Write a longer gap.`,
    });
  }

  return complaints;
};

/**
 * Lives a year with your rules as five people, and says what they would
 * complain about. An empty list is good.
 *
 * @example
 * ```ts
 * expect(await attack(tact)).toEqual([]);
 * ```
 */
export function attack<
  Moment extends string,
  All extends Asks<NoInfer<Moment>>,
>(tact: Tact<Moment, All>, limits?: Limits): Promise<string[]>;

export async function attack(
  tact: Tact,
  { day = 1, week = 3, year = 12, releases }: Limits = {},
): Promise<string[]> {
  const { asks } = tact.options;
  const worst = new Map<string, Complaint>();

  const people = PEOPLE.filter(
    ({ isUrgent }) =>
      !isUrgent || Object.values(asks).some((ask) => ask.isUrgent === true),
  );

  if (releases !== undefined) {
    people.push({
      who: `somebody who always says later and gets a release every ${releases}`,
      says: "later",
      comes: 1,
      news: readSpan(releases).length / DAY,
      isUrgent: true,
    });
  }

  const keepWorst = (one: Complaint) => {
    if (one.count > (worst.get(one.kind)?.count ?? 0)) {
      worst.set(one.kind, one);
    }
  };

  for (const person of people) {
    const seen = await live(tact, person);

    listComplaints({ asks }, person, seen, { day, week, year }).forEach(
      keepWorst,
    );
  }

  return Array.from(worst.values(), ({ text }) => text);
}
