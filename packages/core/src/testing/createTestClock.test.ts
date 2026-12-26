import { createTestClock } from "src/testing/createTestClock";
import { expect, test } from "vitest";

test("runs what is due in its order, also what was asked for on the way", async () => {
  const { clock, pass } = createTestClock(0);
  const seen: string[] = [];

  clock.after(20, () => {
    seen.push(`second at ${clock.now()}`);
  });
  clock.after(10, () => {
    seen.push(`first at ${clock.now()}`);
    clock.after(5, () => {
      seen.push(`in between at ${clock.now()}`);
    });
  });
  clock.after(10, () => {
    seen.push("never");
  })();
  clock.after(31, () => {
    seen.push("too early");
  });

  await pass(30);
  expect(seen).toEqual(["first at 10", "in between at 15", "second at 20"]);
  expect(clock.now()).toBe(30);
});

test("somewhere else nothing is run on the way, and what is late runs then", async () => {
  const { clock, pass, set } = createTestClock(0);

  let time = 0;

  clock.after(10, () => {
    time = clock.now();
  });
  set(500);
  expect(time).toBe(0);

  await pass(0);
  expect(time).toBe(500);
});
