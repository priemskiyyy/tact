import { findOwn } from "src/rules/findOwn";
import type { Tact } from "src/Tact";
import { countBusiest } from "src/testing/countBusiest";
import { createTestStorage } from "src/testing/createTestStorage";
import { createChance } from "src/testing/stress/createChance";
import { describeAsk } from "src/testing/stress/describeAsk";
import { listFindings } from "src/testing/stress/listFindings";
import { liveOne } from "src/testing/stress/liveOne";
import type { Asks } from "src/types/Asks";
import type { Storage } from "src/types/Storage";
import type { Crowd } from "src/types/testing/Crowd";
import type { Says } from "src/types/testing/Says";
import type { StressReport } from "src/types/testing/StressReport";

type LooseCrowd = {
  people?: number;
  days?: number;
  seed?: number;
  habits?: { [moment: string]: number };
  when?: { [name: string]: number | undefined };
  says?: { [One in Says]?: number };
  storage?: Storage;
};

/** Most people close a popup without thinking. */
const SAYS = { yes: 1, later: 3, no: 1, leaves: 1 };

/** What is always urgent is not urgent. */
const URGENT = 0.1;

/** Everybody has a phone of their own, and all of them are in one storage. */
const createPhone = (storage: Storage, key: string): Storage => ({
  getItem: () => storage.getItem(key),
  setItem: (_, value) => storage.setItem(key, value),
  removeItem: () => storage.removeItem(key),
});

const countProblems = (errors: string[]) => {
  const counts = new Map<string, number>();

  for (const message of errors) {
    counts.set(message, (counts.get(message) ?? 0) + 1);
  }

  return Array.from(counts, ([message, times]) => ({ message, times }));
};

/**
 * Many people live many days with your rules, each in their own way: they come
 * and go, are in a call, press a button, or close the app instead of answering.
 * It says what they saw, and what came against your rules. Give it a `storage`
 * of yours, and it finds out whether that one forgets.
 *
 * @example
 * ```ts
 * const { findings, asks } = await stress(tact, { people: 500, days: 90 });
 *
 * expect(findings).toEqual([]);
 * expect(asks.rating.reach).toBeGreaterThan(0.2);
 * ```
 */
export function stress<
  Moment extends string,
  All extends Asks<NoInfer<Moment>>,
>(
  tact: Tact<Moment, All>,
  crowd?: Crowd<Moment, All>,
): Promise<StressReport<keyof All & string>>;

export async function stress(
  { options }: Tact,
  {
    people = 100,
    days = 90,
    seed = 1,
    habits = {},
    when = {},
    says: { yes = 0, later = 0, no = 0, leaves = 0 } = SAYS,
    storage = createTestStorage(),
  }: LooseCrowd = {},
): Promise<StressReport> {
  const chance = createChance(seed);
  const names = Object.keys(options.asks);
  const lives: Awaited<ReturnType<typeof liveOne>>[] = [];

  const shares = Object.entries(options.asks).map<[string, number]>(
    ([name, { isUrgent }]) => [
      name,
      findOwn(when, name) ?? (isUrgent === true ? URGENT : 1),
    ],
  );

  // Few of them come often.
  const createHabits = () =>
    options.moments.map<[string, number]>((name) => [
      name,
      findOwn(habits, name) ?? 3 * chance.next() * chance.next(),
    ]);

  for (let person = 1; person <= people; person += 1) {
    lives.push(
      await liveOne({
        options,
        days,
        chance,
        habits: createHabits(),
        when: shares,
        says: [
          ["yes", yes],
          ["later", later],
          ["no", no],
          ["leaves", leaves],
        ],
        storage: createPhone(storage, `tact:stress-${person}`),
      }),
    );
  }

  const seen = lives.map((life) => life.seen);

  return {
    people,
    days,
    seed,
    findings: listFindings(
      names,
      lives.map(({ wrong }) => wrong),
    ),
    problems: countProblems(lives.flatMap(({ errors }) => errors)),
    busiestWeek: Math.max(0, ...seen.map((one) => countBusiest(one, 7))),
    asks: Object.fromEntries(
      names.map((name) => [name, describeAsk(name, seen)]),
    ),
  };
}
