import { findOwn } from "src/rules/findOwn";
import { readSpan } from "src/rules/readSpan";
import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { createTestStorage } from "src/testing/createTestStorage";
import { replaceAnswers } from "src/testing/replaceAnswers";
import { settle } from "src/testing/settle";
import type { About } from "src/types/About";
import type { Asks } from "src/types/Asks";
import type { TactEvent } from "src/types/TactEvent";
import type { Life } from "src/types/testing/Life";
import type { Seen } from "src/types/testing/Seen";
import type { StandIns } from "src/types/testing/StandIns";
import type { TestTact } from "src/types/testing/TestTact";

type LooseStandIns = {
  when?: { [name: string]: ((day: number) => boolean) | undefined };
  about?: { [name: string]: ((day: number) => About | null) | undefined };
};

const DAY = 86_400_000;

/** With the day, and `undefined` where the test says nothing. */
const bindDay = <Out>(
  answer: ((day: number) => Out) | undefined,
  day: () => number,
) => {
  if (answer === undefined) {
    return undefined;
  }

  return () => answer(day());
};

/**
 * Your rules with a clock and a memory of their own, so a month takes a
 * moment. What `when` and `about` would answer in your app can be said here,
 * and nothing with `run` really runs.
 *
 * @example
 * ```ts
 * const test = await createTestTact(tact, { when: { premium: () => true } });
 *
 * await test.live({ days: 30, each: ["opened", "saved"], says: "later" });
 * ```
 */
export function createTestTact<
  Moment extends string,
  All extends Asks<NoInfer<Moment>>,
>(
  tact: Tact<Moment, All>,
  standIns?: StandIns<All>,
): Promise<TestTact<Moment, All>>;

export async function createTestTact(
  { options }: Tact,
  { when = {}, about = {} }: LooseStandIns = {},
): Promise<TestTact<string, Asks>> {
  const { clock, pass, set } = createTestClock();
  const storage = createTestStorage();
  const events: TactEvent[] = [];
  const errors: unknown[] = [];
  const runs: string[] = [];
  const start = clock.now();
  const pause = readSpan(options.pause ?? "1s").length;
  const day = () => Math.floor((clock.now() - start) / DAY) + 1;

  const asks = Object.fromEntries(
    Object.entries(options.asks).map(([name, ask]) => [
      name,
      replaceAnswers(ask, {
        when: bindDay(findOwn(when, name), day),
        about: bindDay(findOwn(about, name), day),
        run: () => {
          runs.push(name);
        },
      }),
    ]),
  );

  /** Whoever was here last, and opens the app again. */
  let who: string | undefined;

  const open = async () => {
    const tact: Tact = new Tact({
      ...options,
      asks,
      storage,
      clock,
      onEvent: (event) => {
        events.push(event);
      },
      onError: (error) => {
        errors.push(error);
      },
    });

    const { start: begin, subscribe } = tact;
    const leave = subscribe(() => {});

    // From now on a component of the app draws, as it does there.
    tact.subscribe = (...how) => {
      const stop = subscribe(...how);

      leave();

      return stop;
    };

    tact.start = (id) => {
      who = id;

      return begin(id);
    };

    await begin(who);

    return tact;
  };

  let tact = await open();

  const idle = () => settle(tact);

  const moment = async (...names: string[]) => {
    for (const name of names) {
      tact.moment(name);
    }

    await pass(pause, idle);

    return tact.now();
  };

  const reopen = async () => {
    await idle();
    await tact.dispose();
    tact = await open();
  };

  const live = async ({ days, each, says = "later" }: Life<string, Asks>) => {
    const seen: Seen[] = [];
    const from = clock.now();

    const say = async (name: string, day: number) => {
      const before = runs.length;
      const now = await moment(name);

      seen.push(...runs.slice(before).map((ask) => ({ day, ask })));

      if (now === null) {
        return;
      }

      const said = typeof says === "function" ? says(now.name, day) : says;

      seen.push({ day, ask: now.name });

      if (said === "leaves") {
        await reopen();

        return;
      }

      now.answer(said);
      await idle();
    };

    for (let day = 1; day <= days; day += 1) {
      set(from + (day - 1) * DAY);

      if (day > 1) {
        await reopen();
      }

      for (const name of typeof each === "function" ? each(day) : each) {
        await say(name, day);
      }
    }

    return seen;
  };

  return {
    get tact() {
      return tact;
    },
    storage,
    names: Object.keys(asks),
    drawn: Object.entries(options.asks).flatMap(([name, { run }]) => {
      if (run !== undefined) {
        return [];
      }

      return [name];
    }),
    events,
    errors,
    now: () => tact.now(),
    moment,
    pass: (span) => pass(readSpan(span).length, idle),
    reopen,
    live,
    day,
  };
}
