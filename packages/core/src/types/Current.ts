import type { Answer } from "src/types/Answer";
import type { Drawn } from "src/types/Drawn";

type Subject<One> = One extends { about: () => infer Value }
  ? { about: NonNullable<Value> }
  : unknown;

/**
 * What is open now: its name, how to answer it, and what it is about. Match it
 * by its name.
 *
 * @example
 * ```ts
 * const open = tact.now();
 *
 * if (open?.name === "update") {
 *   console.log(open.about);
 * }
 * ```
 */
export type Current<All> = {
  [Name in Drawn<All>]: {
    name: Name;
    answer: (said: Answer) => void;
  } & Subject<All[Name]>;
}[Drawn<All>];
