import { readPause } from "src/rules/readPause";
import { Tact } from "src/Tact";
import { createTestStorage } from "src/testing/createTestStorage";
import type { Duration } from "src/types/Duration";
import { expect, test } from "vitest";

const pauseFor = (pause: Duration) => () =>
  new Tact({
    moments: ["saved"],
    asks: { review: { after: { saved: 1 } } },
    storage: createTestStorage(),
    gap: "90d",
    grace: "90d",
    pause,
  });

test.each<Duration>(["25d", "2147483648ms"])(
  "a pause that no timer can wait is refused: %s",
  (pause) => {
    expect(pauseFor(pause)).toThrow(
      new RangeError(
        `Tact: a pause of "${pause}" is longer than a timer can wait. Write at most "24d".`,
      ),
    );
  },
);

test("the longest pause that a timer can wait is taken, and the other times may be longer", () => {
  expect(pauseFor("2147483647ms")).not.toThrow();
  expect(readPause("24d").length).toBe(24 * 86_400_000);
});
