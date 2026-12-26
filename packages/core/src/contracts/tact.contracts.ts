// Typechecked, never run: what `new Tact()` accepts, and what comes back.
import { Tact } from "src/Tact";
import type { Answer } from "src/types/Answer";
import type { Asks } from "src/types/Asks";
import type { Current } from "src/types/Current";
import type { Drawn } from "src/types/Drawn";
import type { Storage } from "src/types/Storage";
import type { TactEvent } from "src/types/TactEvent";
import type { Verdict } from "src/types/Verdict";
import { match } from "ts-pattern";
import { expectTypeOf } from "vitest";

declare const storage: Storage;
declare const findLatest: () => string | null;
declare const isFree: () => Promise<boolean>;

const tact = new Tact({
  moments: ["opened", "saved"],
  storage,
  asks: {
    update: { about: findLatest, every: "3d", times: 3, isUrgent: true },
    premium: { after: { saved: 5 }, when: isFree, every: "14d" },
    news: { about: () => 7 },
    rating: { after: { opened: "3 days" }, every: "122d", run: async () => {} },
  },
  onEvent: (event) => {
    expectTypeOf(event).toEqualTypeOf<
      TactEvent<"update" | "premium" | "news" | "rating">
    >();
  },
});

type AllAsks = typeof tact.options.asks;

// ---- What is right.

tact.moment("saved");
tact.show("premium");
tact.answer("rating", "later");
expectTypeOf(tact.quiet("call")).toEqualTypeOf<() => void>();
expectTypeOf(tact.quiet("crash", "1d")).toEqualTypeOf<void>();
expectTypeOf(tact.start("ada")).toEqualTypeOf<Promise<void>>();
expectTypeOf(tact.start()).toEqualTypeOf<Promise<void>>();

// The system draws the rating, so no component hears of it.
expectTypeOf<Drawn<AllAsks>>().toEqualTypeOf<"update" | "premium" | "news">();
expectTypeOf(tact.now()).toEqualTypeOf<Current<AllAsks> | null>();
expectTypeOf<Current<AllAsks>["name"]>().toEqualTypeOf<
  "update" | "premium" | "news"
>();
expectTypeOf<Parameters<Current<AllAsks>["answer"]>>().toEqualTypeOf<
  [said: Answer]
>();

const open = tact.now();

if (open?.name === "update") {
  expectTypeOf(open.about).toEqualTypeOf<string>();
}

if (open?.name === "news") {
  expectTypeOf(open.about).toEqualTypeOf<number>();
}

// But `explain` knows all of them.
expectTypeOf(tact.explain()).toEqualTypeOf<
  Promise<{ [Name in keyof AllAsks]: Verdict }>
>();

// Every popup has its own component, and `match` says when one is missing.
export const draw = (one: Current<AllAsks> | null) =>
  match(one)
    .with(null, () => "")
    .with({ name: "update" }, ({ about }) => about)
    .with({ name: "premium" }, ({ name }) => name)
    .with({ name: "news" }, ({ about }) => about.toFixed())
    .exhaustive();

// A verdict can be matched too, and has a sentence for a person.
export const say = (verdict: Verdict) =>
  match(verdict)
    .with({ status: "shown" }, { status: "ready" }, ({ status }) => status)
    .with({ status: "waits" }, ({ why, until }) => `${why} ${until?.getTime()}`)
    .with({ status: "over" }, ({ why }) => why)
    .exhaustive();

// Rules may be written elsewhere, and any Tact goes where a Tact is expected.
const asks = {
  premium: { after: { saved: 5 }, every: "14d", when: () => true },
} satisfies Asks<"saved">;

expectTypeOf(
  new Tact({ moments: ["saved"], storage, asks }).show,
).parameters.toEqualTypeOf<["premium"]>();
expectTypeOf(tact).toExtend<Pick<Tact, "options" | "explain" | "start">>();

// ---- Storages as they are.

declare const local: {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  length: number;
};

declare const asynchronous: {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

declare const mmkv: {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => boolean;
};

expectTypeOf(local).toExtend<Storage>();
expectTypeOf(asynchronous).toExtend<Storage>();

new Tact({
  moments: ["saved"],
  asks: {},
  storage: {
    getItem: (key) => mmkv.getString(key),
    setItem: (key, value) => mmkv.set(key, value),
    removeItem: (key) => mmkv.remove(key),
  },
});

// ---- What is wrong does not compile.

// @ts-expect-error -- There is no such moment.
tact.moment("svaed");
// @ts-expect-error -- The rating cannot stand behind a button.
tact.show("rating");
// @ts-expect-error -- There is no such ask.
tact.answer("premuim", "no");
// @ts-expect-error -- There is no such answer.
tact.now()?.answer("maybe");
// @ts-expect-error -- A quiet for a time ends by itself, and nothing comes back.
tact.quiet("crash", "1d")();
// @ts-expect-error -- That is no time.
tact.quiet("crash", "one day");

if (open?.name === "premium") {
  // @ts-expect-error -- This one is about nothing.
  open.about.toString();
}

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- It waits for a moment that does not exist.
  asks: { premium: { after: { svaed: 5 } } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- `times` means nothing without `every`.
  asks: { premium: { times: 3 } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- What is always true cannot be urgent.
  asks: { premium: { isUrgent: true } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- "7 days" is no span. It is written "7d".
  asks: { premium: { every: "7 days" } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- Days are counted, and weeks are not.
  asks: { premium: { after: { saved: "3 weeks" } } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- There is no such word.
  asks: { premium: { evry: "7d" } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- `when` says yes or no.
  asks: { premium: { when: () => "yes" } },
});

new Tact({
  moments: ["saved"],
  storage,
  // @ts-expect-error -- Nobody can be asked about an object, because it is never the same.
  asks: { update: { about: () => ({ version: "2.5" }) } },
});

// @ts-expect-error -- Without a storage everything is forgotten, and everybody is asked again.
new Tact({ moments: ["saved"], asks: {} });

// @ts-expect-error -- Whether it is hidden changes, so it is asked each time.
tact.subscribe(() => {}, { isHidden: true });

export const forget = (one: Current<AllAsks> | null) =>
  match(one)
    .with(null, () => "")
    .with({ name: "update" }, ({ about }) => about)
    .with({ name: "premium" }, ({ name }) => name)
    // @ts-expect-error -- The news are forgotten.
    .exhaustive();
