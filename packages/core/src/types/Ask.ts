import type { About } from "src/types/About";
import type { Duration } from "src/types/Duration";
import type { Often } from "src/types/Often";

type Repeats =
  /** Again at the earliest after this long, and so many times at most. */
  | { every: Duration; times?: number }
  /** Without `every` it is asked once. */
  | { every?: never; times?: never };

type Sense<Subject extends About> =
  /** `when`: whether it makes sense at all. `about`: what is asked about. */
  | {
      when: () => boolean | Promise<boolean>;
      about?: () => Subject | null;
      isUrgent?: boolean;
    }
  /** Something new is asked anew, and `null` is nothing to ask. */
  | { when?: never; about: () => Subject | null; isUrgent?: boolean }
  /** What is always true cannot be urgent. */
  | { when?: never; about?: never; isUrgent?: never };

/**
 * One popup, and when it may come.
 *
 * @example
 * ```ts
 * const premium: Ask<"saved"> = {
 *   after: { saved: 5 },
 *   when: () => perk.entitlement("premium").get() === "denied",
 *   every: "14d",
 *   times: 3,
 * };
 * ```
 */
export type Ask<
  Moment extends string = string,
  Subject extends About = About,
> = {
  /** What has to happen first, and how often. */
  after?: { [Name in Moment]?: Often };
  /** The system shows it, and nobody hears an answer: the rating of a store. No component draws it. */
  run?: () => unknown;
} & Repeats &
  Sense<Subject>;
