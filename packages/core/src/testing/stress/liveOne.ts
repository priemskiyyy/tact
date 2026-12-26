import { readSpan } from "src/rules/readSpan";
import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { replaceAnswers } from "src/testing/replaceAnswers";
import { settle } from "src/testing/settle";
import type { createChance } from "src/testing/stress/createChance";
import { Diary } from "src/testing/stress/Diary";
import { toModelRule } from "src/testing/stress/toModelRule";
import type { Asks } from "src/types/Asks";
import type { Options } from "src/types/Options";
import type { Storage } from "src/types/Storage";
import type { Says } from "src/types/testing/Says";

type Life = {
  options: Options<string, Asks>;
  days: number;
  chance: ReturnType<typeof createChance>;
  /** Each good moment, and how often it comes on a day. */
  habits: [string, number][];
  /** Each ask, and for how many it makes sense. */
  when: [string, number][];
  says: [Says, number][];
  storage: Storage;
};

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/** There is something new to ask about after so many days. */
const NEWS = 30;

/** Rare enough that the numbers stay those of your rules, and often enough in a crowd. */
const RARELY = 0.01;
const SOMETIMES = 0.05;

/** One person of the crowd, and many days of them. */
export const liveOne = async ({
  options,
  days,
  chance,
  habits,
  when,
  says,
  storage,
}: Life) => {
  const { clock, pass, set } = createTestClock();
  const { asks, moments, gap = "3d", grace = "1d", pause = "1s" } = options;
  const start = clock.now();
  const errors: string[] = [];
  const shift = chance.round(NEWS);

  let day = 1;
  let sensible = new Set<string>();

  const readAbout = (name: string) => {
    if (asks[name]?.about === undefined) {
      return "";
    }

    if (!sensible.has(name)) {
      return null;
    }

    return `${Math.floor((day + shift) / NEWS)}`;
  };

  const diary = new Diary({
    clock,
    rules: Object.entries(asks).map(([name, ask]) =>
      toModelRule(name, ask, moments),
    ),
    gap: readSpan(gap).length,
    grace: readSpan(grace).length,
    getDay: () => day,
    isSensible: (name) => sensible.has(name),
    isDrawn: (name) => asks[name]?.run === undefined,
    readAbout,
  });

  const open = async () => {
    const tact: Tact = new Tact({
      ...options,
      asks: Object.fromEntries(
        Object.entries(asks).map(([name, ask]) => [
          name,
          replaceAnswers(ask, {
            when: () => sensible.has(name),
            about: () => readAbout(name),
            run: () => {},
          }),
        ]),
      ),
      storage,
      clock,
      onEvent: (event) => {
        diary.hear(event);
      },
      onError: (error) => {
        errors.push(String(error));
      },
    });

    tact.subscribe(() => {});
    await tact.start();

    return tact;
  };

  let tact = await open();

  const idle = () => settle(tact);

  /** Things that have nothing to do with good moments. */
  const disturb = () => {
    const button = chance.weigh<string>(
      Object.entries(asks).flatMap(([name, { run }]) => {
        if (run !== undefined || readAbout(name) === null) {
          return [];
        }

        return [[name, 1]];
      }),
    );

    if (button !== undefined && chance.isTrue(RARELY)) {
      tact.show(button);
    }

    if (chance.isTrue(RARELY)) {
      tact.quiet("trouble", "1h");
      diary.write({ what: "hushed", span: HOUR });
    }
  };

  const enjoy = async (moment: string) => {
    const isCalling = chance.isTrue(SOMETIMES);

    const hangUp = isCalling ? tact.quiet("call") : () => {};

    diary.call({ isCalling });
    diary.write({ what: "moment", name: moment });
    tact.moment(moment);
    await pass(readSpan(pause).length, idle);
    diary.call({ isCalling: false });
    hangUp();
  };

  /** Everything that somebody does on one day, until they leave. */
  const spendDay = async (plans: string[]) => {
    for (const moment of plans) {
      await pass(chance.round(20) * MINUTE, idle);
      disturb();
      await enjoy(moment);

      const now = tact.now();
      const said = chance.weigh(says) ?? "later";

      if (now !== null && said === "leaves") {
        return;
      }

      if (now !== null && said !== "leaves") {
        now.answer(said);
        await idle();
      }
    }
  };

  for (; day <= days; day += 1) {
    if (day % 7 === 1) {
      sensible = new Set(
        when.flatMap(([name, share]) => {
          if (!chance.isTrue(share)) {
            return [];
          }

          return [name];
        }),
      );
    }

    const plans = habits
      .flatMap(([moment, average]) =>
        Array.from({ length: chance.round(average) }, () => ({
          moment,
          place: chance.next(),
        })),
      )
      .sort((one, other) => one.place - other.place);

    if (plans.length === 0) {
      continue;
    }

    // Closed since the last time, or thrown out of memory without a word.
    if (chance.isTrue(0.5)) {
      await tact.dispose();
    }

    const hour = start + (day - 1) * DAY + chance.round(10) * HOUR;

    set(Math.max(clock.now(), hour));
    diary.close();
    tact = await open();
    await spendDay(plans.map(({ moment }) => moment));
  }

  await tact.forget();
  await tact.dispose();

  return { seen: diary.seen, wrong: diary.wrong, errors };
};
