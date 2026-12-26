import { EARLIEST } from "src/rules/earliest";
import { getDay } from "src/rules/getDay";
import { trustTime } from "src/rules/trustTime";
import type { Kept } from "src/types/internal/Kept";
import type { Saved } from "src/types/internal/Saved";

type Hush = Saved["quiet"][string];
type Moment = Saved["moments"][string];

const DAY = 86_400_000;

/** A phone whose clock was wrong. A time that cannot be right is now, or it would wait for years. And a quiet that is over is thrown away. */
export const settle = (saved: Saved, now: number): Saved => {
  if (now < EARLIEST) {
    return saved;
  }

  // Whoever flies west is a day back for some hours, and that is no wrong clock.
  const latest = getDay(now + DAY);

  const settleLast = (last: number | null) => {
    if (last === null) {
      return null;
    }

    return trustTime(last, now);
  };

  return {
    version: 1,
    since: trustTime(saved.since, now),
    last: settleLast(saved.last),
    moments: Object.fromEntries(
      Object.entries(saved.moments).map<[string, Moment]>(([name, moment]) => [
        name,
        { ...moment, day: moment.day > latest ? getDay(now) : moment.day },
      ]),
    ),
    asks: Object.fromEntries(
      Object.entries(saved.asks).map<[string, Kept]>(([name, kept]) => [
        name,
        { ...kept, last: settleLast(kept.last) },
      ]),
    ),
    quiet: Object.fromEntries(
      Object.entries(saved.quiet).flatMap<[string, Hush]>(([why, hush]) => {
        const from = trustTime(hush.from, now);
        const until = hush.until - (hush.from - from);

        if (until <= now) {
          return [];
        }

        return [[why, { from, until }]];
      }),
    ),
  };
};
