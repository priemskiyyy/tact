import type { Duration } from "src/types/Duration";
import type { Span } from "src/types/internal/Span";
import { readSpan } from "src/rules/readSpan";

// A timer counts in 32 bits. With one more it fires at once, so a long wait would become none.
const LONGEST = 2 ** 31 - 1;

/** The one time that a timer waits for. The others are compared with the clock, and may be longer. */
export const readPause = (text: Duration): Span => {
  const pause = readSpan(text);

  if (pause.length > LONGEST) {
    throw new RangeError(
      `Tact: a pause of "${text}" is longer than a timer can wait. Write at most "24d".`,
    );
  }

  return pause;
};
