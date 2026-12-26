import { LATE } from "src/internal/late";
import { withLimit } from "src/internal/withLimit";
import type { Clock } from "src/types/Clock";
import { expect, test } from "vitest";

const createWaiting = () => {
  const waiting = new Set<() => void>();
  const time = { now: 0 };

  const clock: Clock = {
    now: () => time.now,
    after: (_, run) => {
      waiting.add(run);

      return () => {
        waiting.delete(run);
      };
    },
  };

  /** Lets them go, so many milliseconds later. */
  const wake = (milliseconds: number) => {
    const all = [...waiting];

    waiting.clear();
    time.now += milliseconds;

    for (const run of all) {
      run();
    }
  };

  return { waiting, clock, wake };
};

test("gives the answer, and leaves no timer behind", async () => {
  const { waiting, clock } = createWaiting();

  expect(await withLimit(5, clock)).toBe(5);
  expect(await withLimit(Promise.resolve("late"), clock)).toBe("late");
  await expect(
    withLimit(Promise.reject(new Error("no net")), clock),
  ).rejects.toThrow("no net");
  expect(waiting.size).toBe(0);
});

test("is late when nobody answers", async () => {
  const { waiting, clock, wake } = createWaiting();
  const answer = withLimit(new Promise(() => {}), clock);

  wake(10_000);
  expect(await answer).toBe(LATE);
  expect(waiting.size).toBe(0);
});

test("a phone that slept gets its time again", async () => {
  const { waiting, clock, wake } = createWaiting();
  const patient = withLimit(new Promise(() => {}), clock);

  let say = (_: string) => {};

  const answer = withLimit(
    new Promise<string>((resolve) => {
      say = resolve;
    }),
    clock,
  );

  wake(3_600_000);
  say("written");
  expect(await answer).toBe("written");
  await expect.poll(() => waiting.size).toBe(1);

  wake(10_000);
  expect(await patient).toBe(LATE);
});
