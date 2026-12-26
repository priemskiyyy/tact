import type { Seen } from "src/types/testing/Seen";
import type { StressReport } from "src/types/testing/StressReport";

/** One list for each person. */
export const describeAsk = (
  name: string,
  lives: Seen[][],
): StressReport["asks"][string] => {
  const counts = lives.map(
    (seen) => seen.filter(({ ask }) => ask === name).length,
  );

  const reached = counts.filter((count) => count > 0).length;

  const firstDays = lives
    .flatMap((seen) => seen.find(({ ask }) => ask === name)?.day ?? [])
    .sort((one, other) => one - other);

  return {
    reach: reached / Math.max(1, lives.length),
    most: Math.max(0, ...counts),
    firstDay: firstDays[Math.ceil(reached / 2) - 1] ?? null,
  };
};
