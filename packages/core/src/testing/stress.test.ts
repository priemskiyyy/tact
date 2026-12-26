import { Tact } from "src/Tact";
import { createApp } from "src/Tact.fixture";
import { createTestStorage } from "src/testing/createTestStorage";
import { stress } from "src/testing/stress";
import type { Asks } from "src/types/Asks";
import type { Options } from "src/types/Options";
import { expect, test } from "vitest";

const createTact = (
  asks: Asks<"opened" | "saved">,
  more: Partial<Options<"opened" | "saved", Asks>> = {},
) =>
  new Tact({
    moments: ["opened", "saved"],
    storage: createTestStorage(),
    asks,
    ...more,
  });

const FEW = { people: 20, days: 40 };

// Forty people and a year take seconds, and more of them on a machine that has other things to do.
test(
  "an app with five popups, and what its people see",
  { timeout: 60_000 },
  async () => {
    const { tact } = createApp();
    const report = await stress(tact, { people: 40 });

    expect(report).toMatchObject({
      people: 40,
      days: 90,
      seed: 1,
      findings: [],
      problems: [],
    });
    expect(report.busiestWeek).toBeLessThanOrEqual(3);

    for (const { reach, most } of Object.values(report.asks)) {
      expect(reach).toBeGreaterThan(0);
      expect(reach).toBeLessThanOrEqual(1);
      expect(most).toBeGreaterThan(0);
    }
  },
);

test("the same seed is the same crowd, and another one is another", async () => {
  // Enough that depends on their habits, or two crowds are alike by chance.
  const tact = createTact({
    news: { after: { saved: 9 }, every: "7d" },
    premium: { after: { opened: "9 days" }, every: "5d" },
    rating: { after: { saved: 30 }, run: () => {} },
  });

  const crowd = { people: 20, days: 60 };
  const first = await stress(tact, crowd);

  expect(await stress(tact, crowd)).toEqual(first);
  expect(await stress(tact, { ...crowd, seed: 2 })).not.toEqual({
    ...first,
    seed: 2,
  });
});

test("your habits, your answers and your numbers", async () => {
  const tact = createTact({
    premium: { after: { saved: 5 }, when: () => true, every: "14d", times: 3 },
  });

  const habits = { opened: 0, saved: 1 };

  // One each day, so the fifth one is on the fifth day.
  const later = await stress(tact, { ...FEW, habits, says: { later: 1 } });
  const no = await stress(tact, { ...FEW, habits, says: { no: 1 } });

  expect(later.asks.premium).toMatchObject({ reach: 1, most: 3 });
  expect(later.asks.premium?.firstDay).toBeGreaterThanOrEqual(5);
  expect(later.asks.premium?.firstDay).toBeLessThan(9);
  // The others pressed a button first, and said no there.
  expect(no.asks.premium?.reach).toBeGreaterThan(0.8);
  expect(no.asks.premium?.most).toBe(1);
});

test("nobody for whom it makes sense, and nobody who comes", async () => {
  const tact = createTact({ premium: { when: () => true, every: "7d" } });
  const nobody = { reach: 0, most: 0, firstDay: null };

  expect((await stress(tact, { ...FEW, when: { premium: 0 } })).asks).toEqual({
    premium: nobody,
  });
  expect(
    await stress(tact, { ...FEW, habits: { opened: 0, saved: 0 } }),
  ).toMatchObject({ busiestWeek: 0, asks: { premium: nobody } });
  expect((await stress(tact, { ...FEW, people: 0 })).asks).toEqual({
    premium: nobody,
  });
});

test("whoever has no answer says later", async () => {
  const tact = createTact({ news: { every: "7d", times: 2 } });
  const { asks } = await stress(tact, { ...FEW, says: {} });

  expect(asks.news?.most).toBe(2);
});

test("nothing that is urgent, and everything", async () => {
  const tact = createTact({
    update: { about: () => "2.5", every: "1d", isUrgent: true },
  });

  const rare = await stress(tact, FEW);
  const always = await stress(tact, { ...FEW, when: { update: 1 } });

  expect(rare.findings).toEqual([]);
  expect(always.findings).toEqual([]);
  expect(rare.asks.update?.reach).toBeLessThan(1);
  // One of the twenty opened it with a button first, and said no there.
  expect(always.asks.update?.reach).toBeGreaterThan(0.9);
  expect(always.asks.update?.most).toBeGreaterThan(rare.asks.update?.most ?? 0);
});

test("a storage that forgets is found", async () => {
  const tact = createTact({ news: {} }, { grace: "0m" });
  const kept = new Map<string, string>();

  const { findings, asks } = await stress(tact, {
    ...FEW,
    storage: {
      // Whoever looks right after the write still finds it, and nobody does after that.
      getItem: (key) => {
        const text = kept.get(key) ?? null;

        kept.delete(key);

        return text;
      },
      setItem: (key, value) => {
        kept.set(key, value);
      },
      removeItem: () => {},
    },
  });

  expect(findings).toHaveLength(1);
  expect(findings[0]).toMatch(
    /^"news" came against your rules, first to person \d+ on day \d+, and \d+ times more\. Either the storage forgets, or Tact is wrong\.$/,
  );
  expect(asks.news?.most).toBeGreaterThan(1);
});

test("a storage that is full is a problem, and nobody is asked", async () => {
  const tact = createTact({ news: {} });

  const report = await stress(tact, {
    ...FEW,
    storage: {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {},
    },
  });

  expect(report.problems.map(({ message }) => message)).toEqual([
    "Error: full",
  ]);
  expect(report.problems[0]?.times).toBeGreaterThan(FEW.people);
  expect(report.asks.news?.reach).toBe(0);
  expect(report.findings).toEqual([]);
});

test("a storage that is slow changes nothing, and is left clean", async () => {
  const kept = createTestStorage();

  const wait = () =>
    new Promise<void>((resolve) => {
      setImmediate(resolve);
    });

  const tact = createTact({
    news: { every: "7d", times: 3 },
    update: { when: () => true, every: "7d", times: 3 },
  });

  const crowd = { people: 3, days: 60 };

  const slow = await stress(tact, {
    ...crowd,
    storage: {
      getItem: async (key) => {
        await wait();

        return kept.getItem(key);
      },
      setItem: async (key, value) => {
        await wait();
        kept.setItem(key, value);
      },
      removeItem: async (key) => {
        await wait();
        kept.removeItem(key);
      },
    },
  });

  expect(slow).toEqual(await stress(tact, crowd));
  expect(slow.findings).toEqual([]);
  expect(slow.asks.update?.reach).toBeGreaterThan(0);
  expect(kept.all.size).toBe(0);
});
