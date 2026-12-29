import { ms, type Duration } from "@priemskiyyy/noon";
import type { Span } from "src/types/internal/Span";

/** Throws when it is no time. The type lets `"-5m"` and `"1e3m"` through. */
export const readSpan = (text: Duration): Span => {
  try {
    return { length: ms(text), text };
  } catch {
    throw new RangeError(
      `Tact: "${text}" is no time. Write "2s", "12h" or "7d".`,
    );
  }
};
