import fc from "fast-check";
import { match } from "ts-pattern";
import { readSaved } from "src/rules/readSaved";
import type { Answer } from "src/types/Answer";

const SECOND = 1_000;

const KEYS = { guest: "tact", ada: "tact:ada", bob: "tact:bob" };

export type Who = "ada" | "bob" | undefined;

export const EVERYBODY: Who[] = ["ada", "bob", undefined];

/** What somebody does with the app, whatever the storage does. */
export type Deed =
  | { act: "moment" }
  | { act: "show" }
  | { act: "answer"; said: Answer }
  | { act: "account"; who: Who }
  | { act: "pass"; span: number }
  | { act: "flush" }
  | { act: "forget" };

export const DEED: fc.Arbitrary<Deed> = fc.oneof(
  { weight: 4, arbitrary: fc.constant<Deed>({ act: "moment" }) },
  { weight: 1, arbitrary: fc.constant<Deed>({ act: "show" }) },
  {
    weight: 2,
    arbitrary: fc.record<Deed & { act: "answer" }>({
      act: fc.constant("answer"),
      // A no ends everything, so most of them say something else.
      said: fc.constantFrom<Answer[]>("later", "later", "later", "yes", "no"),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record<Deed & { act: "account" }>({
      act: fc.constant("account"),
      who: fc.constantFrom<Who[]>(...EVERYBODY),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record<Deed & { act: "pass" }>({
      act: fc.constant("pass"),
      span: fc.constantFrom(0, SECOND, 11 * SECOND, 61 * SECOND),
    }),
  },
  { weight: 2, arbitrary: fc.constant<Deed>({ act: "flush" }) },
  { weight: 1, arbitrary: fc.constant<Deed>({ act: "forget" }) },
);

export type Life = { saved: number; shown: number; end: Answer | null };

const createLife = (): Life => ({ saved: 0, shown: 0, end: null });

/** What each of them did, saw and said. What the guest did goes to whoever signs in first. */
export const createTruth = () => {
  const lives = new Map<Who, Life>();

  let who: Who;
  let didSignIn = false;

  const find = (one: Who) => lives.get(one) ?? createLife();

  const change = (next: Who) => {
    if (next !== undefined && !didSignIn) {
      didSignIn = true;
      // Whoever was here before has a record of their own.
      lives.set(next, lives.get(next) ?? find(undefined));
      lives.delete(undefined);
    }

    who = next;
  };

  return {
    find,
    change,
    now: () => who,
    list: () => EVERYBODY.map((one): [Who, Life] => [one, find(one)]),
    /** The app was killed and starts again. Only what the storage has is still true. */
    adopt: ({
      known,
      isSomebodyKnown,
    }: {
      known: Map<Who, Life>;
      isSomebodyKnown: boolean;
    }) => {
      lives.clear();
      known.forEach((life, one) => {
        lives.set(one, life);
      });
      didSignIn = isSomebodyKnown;
      change(who);
    },
    save: () => {
      const life = find(who);

      lives.set(who, { ...life, saved: life.saved + 1 });
    },
    see: () => {
      const life = find(who);

      lives.set(who, { ...life, shown: life.shown + 1 });
    },
    say: (said: Answer) => {
      const life = find(who);

      const end = match([life.end, said])
        .with(["no", "later"], ["no", "yes"], ["no", "no"], (): Answer => "no")
        .with(["yes", "later"], (): Answer => "yes")
        .otherwise(() => said);

      lives.set(who, { ...life, end });
    },
    isOver: () => ["no", "yes"].includes(`${find(who).end}`),
    forget: () => {
      lives.delete(who);
    },
  };
};

/** What the storage has about each of them. */
export const readLives = (all: Map<string, string>) =>
  EVERYBODY.map((who): [Who, Life] => {
    const text = all.get(KEYS[who ?? "guest"]) ?? null;
    const { moments, asks } = readSaved(text, 0);

    return [
      who,
      {
        saved: moments["saved"]?.count ?? 0,
        shown: asks["update"]?.times ?? 0,
        end: asks["update"]?.end ?? null,
      },
    ];
  });
