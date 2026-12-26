// Typechecked, never run: what the kit for tests knows of your rules.
import { Tact } from "src/Tact";
import { attack } from "src/testing/attack";
import { createTestStorage } from "src/testing/createTestStorage";
import { createTestTact } from "src/testing/createTestTact";
import { stress } from "src/testing/stress";
import type { Current } from "src/types/Current";
import type { Seen } from "src/types/testing/Seen";
import { expectTypeOf } from "vitest";

const tact = new Tact({
  moments: ["opened", "saved"],
  storage: createTestStorage(),
  asks: {
    update: { about: (): string | null => null, isUrgent: true },
    premium: { when: () => true, every: "14d" },
    rating: { every: "122d", run: () => {} },
  },
});

type AllAsks = typeof tact.options.asks;

export const right = async () => {
  const test = await createTestTact(tact, {
    when: { premium: () => true },
    about: { update: () => "2.5" },
  });

  expectTypeOf(test.now()).toEqualTypeOf<Current<AllAsks> | null>();
  expectTypeOf(
    await test.moment("opened", "saved"),
  ).toEqualTypeOf<Current<AllAsks> | null>();
  expectTypeOf(test.names).toEqualTypeOf<("update" | "premium" | "rating")[]>();
  expectTypeOf(test.drawn).toEqualTypeOf<("update" | "premium")[]>();

  for (const name of test.drawn) {
    test.tact.show(name);
  }

  const seen = await test.live({
    days: 30,
    each: (day) => {
      expectTypeOf(day).toEqualTypeOf<number>();

      return ["opened"];
    },
    says: (name) => {
      expectTypeOf(name).toEqualTypeOf<"update" | "premium">();

      return "leaves";
    },
  });

  expectTypeOf(seen).toEqualTypeOf<Seen<"update" | "premium" | "rating">[]>();
  expectTypeOf(await attack(tact, { week: 2 })).toEqualTypeOf<string[]>();

  // @ts-expect-error -- There is no such moment.
  await test.moment("svaed");
  // @ts-expect-error -- That is no time.
  await test.pass("a week");
  // @ts-expect-error -- There is no such answer.
  await test.live({ days: 30, each: ["opened"], says: "maybe" });
};

// @ts-expect-error -- The update has no `when`, so a test would check other rules than yours.
export const noWhen = createTestTact(tact, { when: { update: () => true } });

export const noAbout = createTestTact(tact, {
  // @ts-expect-error -- The app would never get a number here.
  about: { update: () => 25 },
});

// @ts-expect-error -- There is no such limit.
export const noLimit = attack(tact, { month: 3 });

export const crowd = async () => {
  const { asks, findings } = await stress(tact, {
    people: 500,
    habits: { opened: 1, saved: 0.4 },
    when: { update: 0.1, premium: 0.8 },
    says: { later: 3, leaves: 1 },
    storage: createTestStorage(),
  });

  expectTypeOf(findings).toEqualTypeOf<string[]>();
  expectTypeOf(asks.rating.firstDay).toEqualTypeOf<number | null>();
  expectTypeOf<keyof typeof asks>().toEqualTypeOf<
    "update" | "premium" | "rating"
  >();

  // @ts-expect-error -- There is no such ask.
  return asks.survey;
};

// @ts-expect-error -- Nobody knows how often they save something.
export const halfHabits = stress(tact, { habits: { opened: 1 } });

// @ts-expect-error -- The rating makes sense for everybody, because it has no `when`.
export const noShare = stress(tact, { when: { rating: 0.5 } });

// @ts-expect-error -- There is no such answer.
export const noAnswer = stress(tact, { says: { maybe: 1 } });
