import type { Span } from "src/types/internal/Span";

const SIZES = new Map([
  ["ms", 1],
  ["s", 1_000],
  ["m", 60_000],
  ["h", 3_600_000],
  ["d", 86_400_000],
]);

/** Throws when it is no time. The type lets `"-5m"` and `"1e3m"` through. */
export const readSpan = (text: string): Span => {
  const [, amount, unit = ""] = /^(\d+(?:\.\d+)?)([a-z]+)$/.exec(text) ?? [];
  const size = SIZES.get(unit);

  if (amount === undefined || size === undefined) {
    throw new RangeError(
      `Tact: "${text}" is no time. Write "2s", "12h" or "7d".`,
    );
  }

  return { length: Number(amount) * size, text };
};
