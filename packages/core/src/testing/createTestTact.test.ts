import { Tact } from "src/Tact";
import { createApp, createLife, explainOne } from "src/Tact.fixture";
import { attack } from "src/testing/attack";
import { createTestStorage } from "src/testing/createTestStorage";
import { createTestTact } from "src/testing/createTestTact";
import { stress } from "src/testing/stress";
import type { Seen } from "src/types/testing/Seen";
import { describe, expect, test } from "vitest";

const write = ({ day, ask }: Seen) => `day ${day}: ${ask}`;

describe("a life", () => {
  test("the first months of somebody who saves one a day", async () => {
    const { life } = await createLife();

    const seen = await life.live({
      days: 60,
      each: ["opened", "saved", "streak"],
    });

    expect(seen.map(write)).toEqual([
      "day 2: notifications",
      "day 5: rating",
      "day 8: premium",
      "day 11: notifications",
      "day 18: notifications",
      "day 21: survey",
      "day 24: premium",
      "day 38: premium",
    ]);
    expect(life.errors).toEqual([]);
    expect(life.day()).toBe(60);
  });

  test("days are counted on the calendar, not in hours", async () => {
    const { tact } = createApp();

    const life = await createTestTact(tact, {
      when: { notifications: () => false },
    });

    await life.moment("streak", "opened");
    await life.pass("14h");
    await life.moment("opened");
    await life.moment("opened");
    expect(await explainOne(life.tact, "rating")).toBe("opened: 1 of 3 days");

    await life.pass("3h");
    await life.moment("opened");
    expect(await explainOne(life.tact, "rating")).toBe("opened: 2 of 3 days");
  });

  test("whoever closes the app instead of answering was asked", async () => {
    const { life } = await createLife();

    await life.pass("1d");
    expect(await life.moment("saved")).toMatchObject({ name: "notifications" });

    await life.reopen();
    expect(await life.moment("saved")).toBeNull();
    expect(await explainOne(life.tact, "notifications")).toBe(
      "it was asked less than 7d ago",
    );
  });

  test("another day may bring something else, and another answer", async () => {
    const { life } = await createLife();

    const seen = await life.live({
      days: 12,
      each: (day) => {
        if (day < 5) {
          return ["saved"];
        }

        return ["opened", "saved"];
      },
      says: (name, day) => {
        if (name === "notifications" && day > 8) {
          return "no";
        }

        return "leaves";
      },
    });

    expect(seen.map(write)).toEqual([
      "day 2: notifications",
      "day 5: premium",
      "day 9: notifications",
    ]);
    expect(await explainOne(life.tact, "notifications")).toBe(
      "the answer was no",
    );
  });
});

describe("what a test says instead of the app", () => {
  test("`when` and `about` answer, and nothing really runs", async () => {
    let runs = 0;

    const { tact } = createApp();

    const rating = {
      ...tact.options.asks.rating,
      run: () => {
        runs += 1;
      },
    };

    Object.assign(tact.options.asks, { rating });

    const life = await createTestTact(tact, {
      when: { notifications: () => false, premium: () => false },
      about: { update: () => "2.5" },
    });

    expect(life.names).toEqual([
      "update",
      "notifications",
      "premium",
      "rating",
      "survey",
    ]);
    expect(await life.moment("streak")).toMatchObject({
      name: "update",
      about: "2.5",
    });

    life.now()?.answer("no");

    const seen = await life.live({ days: 4, each: ["opened"] });

    expect(seen.map(write)).toEqual(["day 4: rating"]);
    expect(runs).toBe(0);
    expect(life.events.at(-1)).toEqual({
      type: "shown",
      ask: "rating",
      by: "tact",
    });
  });

  test("both of them for one ask, and what is not said stays", async () => {
    const tact = new Tact({
      moments: ["opened"],
      asks: {
        paper: {
          when: () => false,
          about: () => "none",
          every: "1d",
          after: { opened: 1 },
        },
      },
      storage: createTestStorage(),
      grace: "0m",
    });

    const both = await createTestTact(tact, {
      when: { paper: () => true },
      about: { paper: () => "monday" },
    });

    const one = await createTestTact(tact, { when: { paper: () => true } });

    expect(await both.moment("opened")).toMatchObject({ about: "monday" });
    expect(await one.moment("opened")).toMatchObject({ about: "none" });
  });
});

describe("the day, for what a test says", () => {
  test("a release every two weeks", async () => {
    const { tact } = createApp();

    const life = await createTestTact(tact, {
      when: { notifications: (day) => day > 40, premium: () => false },
      about: { update: (day) => `2.${Math.floor(day / 14)}` },
    });

    const seen = await life.live({
      days: 50,
      each: ["opened", "saved"],
      says: "no",
    });

    expect(seen.filter(({ ask }) => ask === "update")).toEqual([
      { day: 1, ask: "update" },
      { day: 14, ask: "update" },
      { day: 28, ask: "update" },
      { day: 42, ask: "update" },
    ]);
    expect(seen.find(({ ask }) => ask === "notifications")).toEqual({
      day: 41,
      ask: "notifications",
    });
  });
});

describe("a component of the app in a test", () => {
  const createPlan = () =>
    new Tact({
      moments: ["saved"],
      asks: { survey: { every: "1d" }, premium: { after: { saved: 99 } } },
      storage: createTestStorage(),
      grace: "0m",
      gap: "0m",
    });

  test("is the only one that draws", async () => {
    const life = await createTestTact(createPlan());

    life.tact.subscribe(() => {});
    life.tact.show("premium");
    expect(life.now()).toMatchObject({ name: "premium" });
    expect(life.errors).toEqual([]);
  });

  test("closes what is open when it is gone, and then nobody draws", async () => {
    const life = await createTestTact(createPlan());
    const leave = life.tact.subscribe(() => {});

    expect(await life.moment("saved")).toMatchObject({ name: "survey" });

    leave();
    await life.pass("0m");
    expect(life.now()).toBeNull();
    expect(life.events.at(-1)).toMatchObject({ answer: "later" });

    await life.pass("2d");
    expect(await life.moment("saved")).toBeNull();
    expect(await explainOne(life.tact, "survey")).toBe("nobody draws it");

    // Whoever opens the app again has a screen again.
    await life.reopen();
    expect(await life.moment("saved")).toMatchObject({ name: "survey" });
  });
});

test("whoever is signed in stays that when the app is opened again", async () => {
  const { tact } = createApp();

  const life = await createTestTact(tact, {
    when: { notifications: () => true },
  });

  await life.tact.start("ada");
  await life.live({ days: 12, each: ["opened"] });

  expect(life.storage.all.get("tact:ada")).toContain(
    '"opened":{"count":12,"days":12',
  );

  await life.tact.start();
  await life.reopen();
  await life.moment("opened");
  expect(life.storage.all.get("tact")).toContain('"opened":{"count":1');
});

test("every popup can be opened and closed", async () => {
  const { life } = await createLife({ latest: "2.5" });

  expect(life.drawn).toEqual(["update", "notifications", "premium", "survey"]);

  for (const name of life.drawn) {
    life.tact.show(name);
    expect(life.now()).toMatchObject({ name });
    life.now()?.answer("later");
  }

  expect(life.errors).toEqual([]);
});

test("a name that every object has is a name like all others", async () => {
  const tact = new Tact({
    moments: ["valueOf"],
    storage: createTestStorage(),
    asks: {
      constructor: { after: { valueOf: 1 }, when: () => true },
      toString: { about: () => "2.5" },
    },
  });

  const life = await createTestTact(tact);

  expect(await life.live({ days: 9, each: ["valueOf"] })).toHaveLength(2);
  expect(await attack(tact)).toEqual([
    expect.stringContaining('sees "toString" 53 times in a year'),
  ]);

  const { findings, problems, asks } = await stress(tact, {
    people: 5,
    days: 30,
  });

  expect({ findings, problems }).toEqual({ findings: [], problems: [] });
  expect(asks.constructor.reach).toBeGreaterThan(0);
});

test("what goes wrong in your rules is in `errors`", async () => {
  const { tact } = createApp();

  const life = await createTestTact(tact, {
    about: {
      update: () => {
        throw new Error("no net");
      },
    },
  });

  await life.moment("opened");
  expect(life.errors).toContainEqual(new Error("no net"));
});
