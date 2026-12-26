import { assertUnreachable } from "src/internal/assertUnreachable";
import { findKept } from "src/rules/findKept";
import { findOwn } from "src/rules/findOwn";
import { getDay } from "src/rules/getDay";
import type { Answer } from "src/types/Answer";
import type { Fact } from "src/types/internal/Fact";
import type { Kept } from "src/types/internal/Kept";
import type { Saved } from "src/types/internal/Saved";

type Unseen = Extract<Fact, { type: "unseen" }>;

const setAsk = (saved: Saved, ask: string, kept: Kept): Saved => ({
  ...saved,
  asks: { ...saved.asks, [ask]: kept },
});

const count = (saved: Saved, moment: string, now: number): Saved => {
  const day = getDay(now);

  const before = findOwn(saved.moments, moment);

  const {
    count: times,
    days,
    day: last,
  } = before ?? {
    count: 0,
    days: 0,
    day: "",
  };

  return {
    ...saved,
    moments: {
      ...saved.moments,
      [moment]: {
        count: times + 1,
        // Whoever flies west has the same day again.
        days: day > last ? days + 1 : days,
        day: day > last ? day : last,
      },
    },
  };
};

/** Somebody may open it again with a button. A no stays a no, whatever they say then, and a later takes nothing back. */
const findEnd = (before: Answer | null, answer: Answer) => {
  if (before === "no" || answer === "later") {
    return before ?? answer;
  }

  return answer;
};

/** Takes one showing back, and nothing else: somebody may have answered on another screen in between. */
const forgetShown = (
  saved: Saved,
  { ask, about, before, last }: Unseen,
): Saved => {
  const { [ask]: _, ...others } = saved.asks;
  const kept = findOwn(saved.asks, ask);

  if (kept === undefined) {
    return saved;
  }

  const times = before?.about === about ? before.times : 0;
  const end = before?.about === about ? before.end : null;

  const isUntouched = kept.times === times + 1 && kept.end === end;

  const restore = () => {
    // Something new was asked in between, and began at zero.
    if (kept.about !== about) {
      return { [ask]: kept };
    }

    if (!isUntouched) {
      return { [ask]: { ...kept, times: Math.max(0, kept.times - 1) } };
    }

    if (before === null) {
      return {};
    }

    return { [ask]: before };
  };

  const asks = { ...others, ...restore() };
  const shown = [last, ...Object.values(asks).map((one) => one.last)];

  return {
    ...saved,
    asks,
    last: shown.reduce((one, other) => {
      if (one === null || other === null) {
        return one ?? other;
      }

      return Math.max(one, other);
    }, null),
  };
};

/** Writes down what happened. */
export const record = (saved: Saved, fact: Fact, now: number): Saved => {
  if (fact.type === "came") {
    return saved;
  }

  if (fact.type === "moment") {
    return count(saved, fact.moment, now);
  }

  if (fact.type === "shown") {
    const kept = findKept(saved, fact.ask, fact.about);

    // What was written late may be older than what another tab wrote.
    const last = Math.max(now, saved.last ?? now);

    return setAsk({ ...saved, last }, fact.ask, {
      ...kept,
      times: kept.times + 1,
      last: Math.max(now, kept.last ?? now),
    });
  }

  if (fact.type === "unseen") {
    return forgetShown(saved, fact);
  }

  if (fact.type === "answered") {
    const kept = findKept(saved, fact.ask, fact.about);

    return setAsk(saved, fact.ask, {
      ...kept,
      end: findEnd(kept.end, fact.answer),
    });
  }

  if (fact.type === "hushed") {
    const until = findOwn(saved.quiet, fact.why)?.until ?? 0;

    return {
      ...saved,
      quiet: {
        ...saved.quiet,
        // A short one does not end a long one.
        [fact.why]: { from: now, until: Math.max(now + fact.span, until) },
      },
    };
  }

  return assertUnreachable(fact);
};
