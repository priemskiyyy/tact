import { Tact } from "src/Tact";
import { createApp } from "src/Tact.fixture";
import { attack } from "src/testing/attack";
import { createTestStorage } from "src/testing/createTestStorage";
import type { Ask } from "src/types/Ask";
import type { Asks } from "src/types/Asks";
import type { Options } from "src/types/Options";
import { expect, test } from "vitest";

const attackAsks = (
  asks: Asks<"opened" | "saved">,
  more: Partial<Options<"opened" | "saved", Asks>> = {},
  limits: Parameters<typeof attack>[1] = {},
) =>
  attack(
    new Tact({
      moments: ["opened", "saved"],
      storage: createTestStorage(),
      asks,
      ...more,
    }),
    limits,
  );

test("good rules", async () => {
  const { tact } = createApp();

  expect(await attack(tact)).toEqual([]);
});

test("a nag", async () => {
  expect(await attackAsks({ premium: { every: "7d" } })).toEqual([
    'somebody who always says later sees "premium" 52 times in a year. Give it times, or a longer every.',
  ]);
});

test("a rating that an iPhone will not show", async () => {
  expect(await attackAsks({ rating: { every: "30d", run: () => {} } })).toEqual(
    [
      '"rating" runs 13 times in a year, and an iPhone shows a rating 3 times. Write every: "122d".',
    ],
  );
});

test("something that never comes", async () => {
  expect(
    await attackAsks({ first: { every: "1d", times: 400 }, second: {} }),
  ).toContain(
    '"second" never comes for somebody who always says later. Something before it always wins, or it waits for what does not happen.',
  );
});

test("the first day, and too many at once", async () => {
  expect(
    await attackAsks(
      { a: {}, b: {}, c: {}, d: {} },
      { grace: "0m", gap: "1m" },
    ),
  ).toEqual([
    '"a" comes on the first day. Leave grace as it is.',
    "somebody who always says later sees 4 in one week. Write a longer gap.",
  ]);
});

test("a gap of two days is four in a week, and one of three days is not", async () => {
  const asks = { a: {}, b: {}, c: {}, d: {} };

  expect(await attackAsks(asks, { gap: "2d" })).toEqual([
    "somebody who always says later sees 4 in one week. Write a longer gap.",
  ]);
  expect(await attackAsks(asks)).toEqual([]);
});

test("three in three seconds, and what is urgent does not count", async () => {
  const often: Ask = { every: "31d" };

  expect(
    await attackAsks({ a: often, b: often, c: often }, { gap: "0s" }),
  ).toEqual([
    "somebody who always says later sees 3 on one day. Write a gap of a day or longer.",
  ]);
  expect(
    await attackAsks({
      a: often,
      crash: {
        after: { saved: 4 },
        when: () => true,
        every: "31d",
        isUrgent: true,
      },
    }),
  ).toEqual([]);
});

test("something new each week", async () => {
  expect(await attackAsks({ news: { about: () => "2.5" } })).toEqual([
    'somebody who says no, with something new to ask about each week, sees "news" 53 times in a year. Write every: "31d", times: 1, because something new is asked anew.',
  ]);

  // What it says is enough, and each one still comes only once.
  expect(
    await attackAsks({
      news: { about: () => "2.5", every: "31d", times: 1 },
    }),
  ).toEqual([]);
});

test("whoever sees it most often speaks for all", async () => {
  expect(
    await attackAsks({
      news: { about: () => "2.5", every: "1d", times: 13 },
    }),
  ).toEqual([
    'somebody who says no, with something new to ask about each week, sees "news" 53 times in a year. Write a longer every, because times begin anew with something new.',
  ]);
});

test("what is urgent for a year", async () => {
  const [first] = await attackAsks({
    update: { about: () => "2.5", every: "1d", isUrgent: true },
  });

  expect(first).toBe(
    'somebody for whom the urgent stays urgent sees "update" 365 times in a year. Give it times, or a longer every.',
  );
});

test("an update that is urgent, with a release each week", async () => {
  const { tact } = createApp();

  expect(await attack(tact, { releases: "7d" })).toEqual([
    'somebody who always says later and gets a release every 7d sees "update" 122 times in a year. Write a longer every, because times begin anew with something new.',
    '"notifications" never comes for somebody who always says later and gets a release every 7d. Something before it always wins, or it waits for what does not happen.',
    '"premium" never comes for somebody who always says later and gets a release every 7d. Something before it always wins, or it waits for what does not happen.',
    '"rating" never comes for somebody who always says later and gets a release every 7d. Something before it always wins, or it waits for what does not happen.',
    '"survey" never comes for somebody who always says later and gets a release every 7d. Something before it always wins, or it waits for what does not happen.',
  ]);
});

test("an update that waits long enough for a release each week", async () => {
  const update: Ask = { about: () => "2.5", every: "31d", isUrgent: true };

  expect(await attackAsks({ update, survey: {} })).toEqual([]);
  expect(
    await attackAsks({ update, survey: {} }, {}, { releases: "7d" }),
  ).toEqual([]);
});

test("a release says nothing about what is not urgent", async () => {
  expect(
    await attackAsks(
      { survey: { about: () => 1, every: "60d" } },
      {},
      { releases: "1d" },
    ),
  ).toEqual([]);
});

test("a release that is no time", async () => {
  const { tact } = createApp();

  await expect(attack(tact, { releases: "-1d" })).rejects.toThrow(
    '"-1d" is no time',
  );
});

test("your own limits", async () => {
  const tact = new Tact({
    moments: ["saved"],
    storage: createTestStorage(),
    asks: { premium: { every: "30d" } },
  });

  expect(await attack(tact, { year: 13 })).toEqual([]);
  expect(await attack(tact, { day: 0, year: 13 })).toEqual([
    "somebody who always says later sees 1 on one day. Write a gap of a day or longer.",
  ]);
  expect(await attack(tact, { week: 0, year: 13 })).toEqual([
    "somebody who always says later sees 1 in one week. Write a longer gap.",
  ]);
});
