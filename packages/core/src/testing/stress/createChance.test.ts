import { createChance } from "src/testing/stress/createChance";
import { expect, test } from "vitest";

const TIMES = 10_000;

const count = (run: () => boolean) =>
  Array.from({ length: TIMES }, run).filter((isTrue) => isTrue).length / TIMES;

test("the same seed is the same chance, whatever number it is", () => {
  for (const seed of [0, 1, -5, 2.5, 2_147_483_646, 1e15]) {
    const one = createChance(seed);
    const other = createChance(seed);
    const all = Array.from({ length: 100 }, one.next);

    expect(all).toEqual(Array.from({ length: 100 }, other.next));
    expect(new Set(all).size, `${seed}`).toBe(100);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThan(1);
  }

  expect(createChance(1).next()).not.toBe(createChance(2).next());
});

test("each part gets its share", () => {
  const { isTrue, round, weigh } = createChance(1);

  expect(count(() => isTrue(0.2))).toBeCloseTo(0.2, 1);
  expect(count(() => isTrue(0))).toBe(0);
  expect(count(() => isTrue(1))).toBe(1);
  expect(count(() => round(2.5) === 3)).toBeCloseTo(0.5, 1);
  expect(count(() => round(2) === 2)).toBe(1);
  expect(
    count(
      () =>
        weigh([
          ["no", 1],
          ["never", 0],
          ["later", 3],
        ]) === "later",
    ),
  ).toBeCloseTo(0.75, 1);
  expect(weigh([["never", 0]])).toBeUndefined();
  expect(weigh([])).toBeUndefined();
});
