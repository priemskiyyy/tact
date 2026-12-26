import type { About } from "src/types/About";

/**
 * What your app would answer. An ask can only get what it has, or a test would
 * check other rules than yours. Each one gets the day of the test.
 *
 * @example
 * ```ts
 * const test = await createTestTact(tact, {
 *   when: { premium: () => true },
 *   about: { update: (day) => `2.${Math.floor(day / 14)}` },
 * });
 * ```
 */
export type StandIns<All> = {
  when?: {
    [
      Name in keyof All as All[Name] extends { when: unknown } ? Name : never
    ]?: (day: number) => boolean;
  };
  about?: {
    [
      Name in keyof All as All[Name] extends { about: unknown } ? Name : never
    ]?: All[Name] extends {
      about: infer Find extends () => About | null;
    }
      ? (day: number) => ReturnType<Find>
      : never;
  };
};
