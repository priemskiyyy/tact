import fc from "fast-check";
import type { Answer } from "src/types/Answer";
import type { ModelRule } from "src/types/testing/internal/ModelRule";

const HOUR = 3_600_000;

export const MOMENTS = ["opened", "saved"];

const NAMES = ["one", "two", "three"];

export type Health = "well" | "full" | "locked";

/** What somebody, their phone and the world do. `ask` is the place of an ask in the list. */
export type Step =
  | { act: "moment"; moment: string }
  | { act: "pass"; span: number }
  | { act: "answer"; answer: Answer }
  | { act: "about"; ask: number; about: string | null }
  | { act: "when"; ask: number; isSensible: boolean }
  | { act: "hush"; span: number }
  | { act: "call" }
  | { act: "hang up" }
  | { act: "button"; ask: number }
  | { act: "elsewhere"; ask: number; answer: Answer }
  | { act: "reopen" }
  /** The system throws the app out of memory. */
  | { act: "crash" }
  | { act: "account"; who: string | undefined }
  | { act: "forget" }
  | { act: "storage"; health: Health }
  | { act: "tab"; tab: number };

export type Plan = {
  gap: number;
  grace: number;
  rules: ModelRule[];
  tabs: number;
  steps: Step[];
};

const ANSWERS = fc.constantFrom<Answer>("yes", "later", "later", "no");
const ASK = fc.nat({ max: NAMES.length - 1 });

const hours = (...all: number[]) =>
  fc.constantFrom(...all.map((one) => one * HOUR));

const createRule = (name: string) =>
  fc
    .record({
      name: fc.constant(name),
      after: fc.uniqueArray(
        fc.record({
          moment: fc.constantFrom(...MOMENTS),
          often: fc.integer({ min: 1, max: 3 }),
          isInDays: fc.boolean(),
        }),
        { selector: ({ moment }) => moment, maxLength: 2 },
      ),
      every: fc.option(hours(3, 30, 100)),
      times: fc.option(fc.integer({ min: 1, max: 3 })),
      hasWhen: fc.boolean(),
      hasAbout: fc.boolean(),
      isUrgent: fc.boolean(),
    })
    .map((rule) => ({
      ...rule,
      times: rule.every === null ? null : rule.times,
      isUrgent: rule.isUrgent && (rule.hasWhen || rule.hasAbout),
    }));

/** What happens to everybody. */
const EVERYDAY = [
  {
    weight: 18,
    arbitrary: fc
      .constantFrom(...MOMENTS)
      .map((moment): Step => ({ act: "moment", moment })),
  },
  {
    weight: 12,
    arbitrary: hours(1, 5, 24, 30, 100).map((span): Step => ({
      act: "pass",
      span,
    })),
  },
  {
    weight: 12,
    arbitrary: ANSWERS.map((answer): Step => ({ act: "answer", answer })),
  },
  {
    weight: 4,
    arbitrary: fc
      .tuple(ASK, fc.constantFrom("x", "y", "z", null))
      .map(([ask, about]): Step => ({ act: "about", ask, about })),
  },
  {
    weight: 4,
    arbitrary: fc
      .tuple(ASK, fc.boolean())
      .map(([ask, isSensible]): Step => ({ act: "when", ask, isSensible })),
  },
  {
    weight: 2,
    arbitrary: hours(1, 20).map((span): Step => ({ act: "hush", span })),
  },
  { weight: 1, arbitrary: fc.constant<Step>({ act: "call" }) },
  { weight: 3, arbitrary: fc.constant<Step>({ act: "hang up" }) },
  {
    weight: 2,
    arbitrary: ASK.map((ask): Step => ({ act: "button", ask })),
  },
  {
    weight: 2,
    arbitrary: fc
      .tuple(ASK, ANSWERS)
      .map(([ask, answer]): Step => ({ act: "elsewhere", ask, answer })),
  },
  { weight: 2, arbitrary: fc.constant<Step>({ act: "reopen" }) },
  { weight: 2, arbitrary: fc.constant<Step>({ act: "crash" }) },
  {
    weight: 1,
    arbitrary: fc
      .constantFrom(undefined, "ada", "ada", "bob")
      .map((who): Step => ({ act: "account", who })),
  },
  { weight: 1, arbitrary: fc.constant<Step>({ act: "forget" }) },
];

/** What happens to a few. */
const ONE_WITH_TROUBLE = {
  tabs: 1,
  more: {
    weight: 4,
    arbitrary: fc
      .constantFrom<Health>("well", "well", "full", "locked")
      .map((health): Step => ({ act: "storage", health })),
  },
};

const TWO_TABS = {
  tabs: 2,
  more: {
    weight: 8,
    arbitrary: fc.nat({ max: 1 }).map((tab): Step => ({ act: "tab", tab })),
  },
};

/** Random rules, and a random life with them. */
export const PLANS: fc.Arbitrary<Plan> = fc
  .constantFrom(ONE_WITH_TROUBLE, TWO_TABS)
  .chain(({ tabs, more }) =>
    fc.record({
      gap: hours(0, 5, 24, 72),
      grace: hours(0, 24),
      rules: fc
        .tuple(...NAMES.map(createRule))
        .chain((rules) =>
          fc
            .integer({ min: 1, max: rules.length })
            .map((count) => rules.slice(0, count)),
        ),
      tabs: fc.constant(tabs),
      steps: fc.array(fc.oneof(...EVERYDAY, more), {
        minLength: 1,
        maxLength: 80,
        size: "max",
      }),
    }),
  );
