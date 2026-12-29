import type { Clock } from "src/types/Clock";
import type { Duration } from "src/types/Duration";
import type { Storage } from "src/types/Storage";
import type { TactEvent } from "src/types/TactEvent";

/**
 * What a Tact is made of.
 *
 * @example
 * ```ts
 * const options: Options<"saved", { premium: { after: { saved: 5 } } }> = {
 *   moments: ["saved"],
 *   asks: { premium: { after: { saved: 5 } } },
 *   storage: localStorage,
 * };
 * ```
 */
export type Options<Moment extends string, All> = {
  /** Good things that happen. Only then may somebody be asked. */
  moments: Moment[];
  /** The first one that may, wins. */
  asks: All;
  storage: Storage;
  /** So long nobody is asked twice. `"3d"` without it. */
  gap?: Duration;
  /** So long somebody new is left alone. `"1d"` without it. */
  grace?: Duration;
  /** So long it is calm after a good moment, and at most 24 days. `"1s"` without it. */
  pause?: Duration;
  onEvent?: (event: TactEvent<keyof All & string>) => void;
  /** What went wrong. Tact itself never throws after it was made. */
  onError?: (error: unknown) => void;
  clock?: Clock;
};
