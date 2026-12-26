import fc from "fast-check";
import { judge } from "src/rules/judge";
import { readRule } from "src/rules/readRule";
import { readSpan } from "src/rules/readSpan";
import { settle } from "src/rules/settle";
import type { Ask } from "src/types/Ask";
import type { Kept } from "src/types/internal/Kept";
import type { Saved } from "src/types/internal/Saved";
import { expect, test } from "vitest";

const HOUR = 3_600_000;
const NOW = new Date(2027, 5, 1, 9).getTime();

const TIME = fc.integer({ min: -400, max: 24 }).map((one) => NOW + one * HOUR);

const SAVED: fc.Arbitrary<Saved> = fc.record({
  version: fc.constant<1>(1),
  since: TIME,
  last: fc.option(TIME),
  moments: fc.constant({ saved: { count: 1, days: 1, day: "2027-6-1" } }),
  asks: fc.option(
    fc.record({
      premium: fc.record({
        about: fc.constantFrom("", "x"),
        times: fc.nat({ max: 4 }),
        end: fc.constantFrom<Kept["end"]>(null, "yes", "later"),
        last: fc.option(TIME),
      }),
    }),
    { nil: {} },
  ),
  quiet: fc.dictionary(
    fc.constantFrom("crash", "call"),
    fc.record({ from: TIME, until: TIME }),
  ),
});

const PACE = {
  gap: readSpan("3d"),
  grace: readSpan("1d"),
  pause: readSpan("1s"),
};

const RULES: Ask<"saved">[] = [
  { every: "7d", times: 3 },
  { every: "2d", when: () => true, isUrgent: true },
  { every: "1h", after: { saved: 1 } },
  {},
];

const askWith = (saved: Saved, now: number, index: number) =>
  judge({
    rule: readRule("premium", RULES[index] ?? {}, ["saved"]),
    saved,
    now,
    about: "",
    isSensible: true,
    pace: PACE,
    noise: [],
  });

test("`until` is honest: a moment before it still waits, and then something else speaks", () => {
  fc.assert(
    fc.property(SAVED, fc.nat({ max: 3 }), (raw, index) => {
      const saved = settle(raw, NOW);
      const verdict = askWith(saved, NOW, index);

      if (verdict.status !== "waits" || verdict.until === null) {
        return;
      }

      const until = verdict.until.getTime();

      expect(until).toBeGreaterThan(NOW);
      expect(askWith(saved, until - 1, index)).toEqual(verdict);
      expect(askWith(saved, until, index)).not.toEqual(verdict);
    }),
    { seed: 7, numRuns: 2_000 },
  );
});

test("waiting long enough is always enough, whatever a wrong clock wrote", () => {
  fc.assert(
    fc.property(SAVED, fc.nat({ max: 3 }), (raw, index) => {
      const saved = settle(raw, NOW);

      expect(askWith(saved, NOW + 30 * 24 * HOUR, index).status).not.toBe(
        "waits",
      );
    }),
    { seed: 7, numRuns: 2_000 },
  );
});

test("a clock that is set right once stays right, and twice is the same as once", () => {
  fc.assert(
    fc.property(SAVED, (raw) => {
      const saved = settle(raw, NOW);

      expect(settle(saved, NOW)).toEqual(saved);
      expect(saved.since).toBeLessThanOrEqual(NOW);
      expect(saved.last ?? NOW).toBeLessThanOrEqual(NOW);
      expect(Object.values(saved.quiet).every(({ until }) => until > NOW)).toBe(
        true,
      );
    }),
    { seed: 7, numRuns: 2_000 },
  );
});
