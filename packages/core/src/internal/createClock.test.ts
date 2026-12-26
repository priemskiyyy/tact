import { createClock } from "src/internal/createClock";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000 });
});

afterEach(() => {
  vi.useRealTimers();
});

test("is the clock on the wall", () => {
  const clock = createClock();
  const run = vi.fn<() => void>();
  const stopped = vi.fn<() => void>();

  clock.after(50, run);
  clock.after(50, stopped)();
  expect(clock.now()).toBe(1_000);

  vi.advanceTimersByTime(49);
  expect(run).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1);
  expect(run).toHaveBeenCalledOnce();
  expect(stopped).not.toHaveBeenCalled();
  expect(clock.now()).toBe(1_050);
});
