import {
  createPhone,
  createServer,
  explainOne,
  HOUR,
  SECOND,
  sleep,
} from "src/Tact.fixture";
import { createTestStorage } from "src/testing/createTestStorage";
import { describe, expect, test } from "vitest";

// Nothing here waits for `flush`, because that waits for the storage.
const idle = () => sleep(0);

const createStuck = () => {
  const { all, ...storage } = createTestStorage();
  const stuck = new Set<"get" | "set">();

  return {
    all,
    stuck,
    storage: {
      ...storage,
      getItem: (key: string) => {
        if (stuck.has("get")) {
          return new Promise<never>(() => {});
        }

        return storage.getItem(key);
      },
      setItem: (key: string, value: string) => {
        if (stuck.has("set")) {
          return new Promise<never>(() => {});
        }

        storage.setItem(key, value);

        return undefined;
      },
    },
  };
};

/** What is written arrives when the test says so. */
const createServerPhone = () => {
  const { all, net, arrive, storage } = createServer();

  const phone = createPhone({
    moments: ["saved"],
    asks: { premium: {} },
    storage,
  });

  return { ...phone, all, net, arrive };
};

describe("a storage that does not answer", () => {
  test("holds up nobody for longer than ten seconds", async () => {
    const { all, stuck, storage } = createStuck();

    const { tact, errors, clock, draw, say } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      storage,
    });

    draw();
    stuck.add("get");

    let isStarted = false;

    const started = tact.start("ada").then(() => {
      isStarted = true;
    });

    await clock.pass(9 * SECOND, idle);
    expect(isStarted).toBe(false);
    await clock.pass(SECOND, idle);
    await started;
    expect(errors).toEqual(["Error: Tact: the storage took longer than 10s."]);
    expect(all.size).toBe(0);

    stuck.clear();
    expect(await say("saved")).toMatchObject({ name: "premium" });
    expect(errors).toHaveLength(1);
  });

  test("does not take ten seconds for each thing that was said", async () => {
    const { stuck, storage } = createStuck();

    const { tact, clock } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage,
    });

    await tact.start();
    stuck.add("set");

    for (let time = 0; time < 12; time += 1) {
      tact.moment("saved");
    }

    let isOver = false;

    const end = tact.dispose().then(() => {
      isOver = true;
    });

    await clock.pass(9 * SECOND, idle);
    expect(isOver).toBe(false);
    await clock.pass(SECOND, idle);
    await end;
  });

  test.each(["flush", "another start"])(
    "gets what it did not take when it works again: %s",
    async (what) => {
      const { all, stuck, storage } = createStuck();

      const { tact, clock, pass } = createPhone({
        moments: ["saved"],
        asks: { premium: {} },
        storage,
      });

      await tact.start("ada");
      stuck.add("set");
      tact.answer("premium", "no");
      await clock.pass(11 * SECOND, idle);
      expect(all.get("tact:ada")).not.toContain("premium");

      stuck.clear();
      await pass(HOUR);

      if (what === "another start") {
        await tact.dispose();
        await tact.start("bob");
      }

      await tact.flush();
      expect(all.get("tact:ada")).toContain('"end":"no"');
    },
  );
});

describe("what arrives after the ten seconds", () => {
  test("does not take back a no that was said after it", async () => {
    const { all, net, arrive, storage } = createServer();

    const { tact, draw, clock } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "1d" } },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();
    net.isSlow = true;
    tact.moment("saved");
    await idle();
    net.isSlow = false;
    await clock.pass(10 * SECOND, idle);
    tact.answer("premium", "no");
    await tact.flush();

    const text = all.get("tact");

    expect(text).toContain('"end":"no"');
    await arrive();
    await tact.flush();
    expect(all.get("tact")).toBe(text);
  });

  test("does not use up what never came", async () => {
    const { net, arrive, storage } = createServer();

    const { tact, draw, clock, events, say } = createPhone({
      moments: ["saved"],
      asks: { survey: {} },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();
    tact.moment("saved");
    await clock.pass(999, idle);
    net.isSlow = true;
    await clock.pass(1, idle);
    net.isSlow = false;
    await clock.pass(10 * SECOND, idle);
    await arrive();
    expect(events).toEqual([]);
    expect(await explainOne(tact, "survey")).toBe("ready");
    expect(await say("saved")).toMatchObject({ name: "survey" });
  });

  test("counts once, also when only the first one of two arrives", async () => {
    const { all, net, arrive, storage } = createServer();

    const { tact, clock } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "1d", times: 3 } },
      storage,
    });

    await tact.start();
    net.isSlow = true;
    tact.answer("premium", "later");
    await clock.pass(11 * SECOND, idle);
    tact.moment("saved");
    await clock.pass(11 * SECOND, idle);
    net.isSlow = false;
    await arrive(1);
    await tact.flush();
    expect(all.get("tact")).toContain('"times":1,');
    expect(all.get("tact")).toContain('"saved":{"count":1,');

    // The other one is still on its way, and nobody said anything since then.
    await arrive();
    await tact.flush();
    expect(all.get("tact")).toContain('"times":1,');
    expect(all.get("tact")).toContain('"saved":{"count":1,');
  });

  test("is not new, also when the same was written again before it arrived", async () => {
    const { tact, clock, all, net, arrive } = createServerPhone();

    await tact.start();
    net.isSlow = true;
    tact.moment("saved");
    await clock.pass(11 * SECOND, idle);
    net.isSlow = false;
    await tact.flush();
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":2,');

    await arrive();
    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":2,');
  });

  test("is not new, also when it arrives between reading and a write that nobody takes", async () => {
    const { all, ...storage } = createTestStorage();
    const land: (() => void)[] = [];
    let health: "well" | "slow" | "deaf" = "well";

    const { tact, clock } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage: {
        ...storage,
        getItem: (key) => {
          const text = storage.getItem(key);

          if (health === "deaf") {
            land.pop()?.();
          }

          return text;
        },
        setItem: (key, value) => {
          if (health === "slow") {
            return new Promise<void>((resolve) => {
              land.push(() => {
                storage.setItem(key, value);
                resolve();
              });
            });
          }

          if (health === "well") {
            storage.setItem(key, value);
          }

          return undefined;
        },
      },
    });

    await tact.start();
    health = "slow";
    tact.moment("saved");
    await clock.pass(11 * SECOND, idle);
    health = "deaf";
    tact.moment("saved");
    await tact.flush();
    health = "well";
    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":2,');
  });

  test("does not bring back a guest who is an account by now", async () => {
    const { tact, clock, all, net, arrive } = createServerPhone();

    await tact.start();
    net.isSlow = true;
    tact.moment("saved");
    await clock.pass(11 * SECOND, idle);
    net.isSlow = false;
    await tact.start("ada");
    expect(all.has("tact")).toBe(false);

    await arrive();
    await tact.flush();
    expect(all.has("tact")).toBe(false);
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
  });

  test("does not remove what was said after somebody was forgotten", async () => {
    const { tact, clock, all, net, arrive } = createServerPhone();

    await tact.start("ada");
    net.isSlow = true;

    const isForgotten = tact.forget();

    await clock.pass(11 * SECOND, idle);
    await isForgotten;
    net.isSlow = false;
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');

    await arrive();
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
  });

  test.each([
    ["the first account", "tact:ada", false],
    ["the guest who is there after somebody else", "tact", true],
  ])(
    "does not remove what goes to %s just now",
    async (_, key, isSomebodyKnown) => {
      const { tact, clock, all, net, arrive } = createServerPhone();

      if (isSomebodyKnown) {
        all.set("tact-signed-in", "true");
      }

      await tact.start();
      net.isSlow = true;

      const isForgotten = tact.forget();

      await clock.pass(11 * SECOND, idle);
      await isForgotten;
      net.isSlow = false;
      tact.moment("saved");
      await tact.flush();

      const isSignedIn = tact.start("ada");

      await arrive();
      await isSignedIn;
      await tact.flush();
      expect(all.get(key)).toContain('"saved":{"count":1,');
    },
  );

  test("does not hold up a storage that answers again", async () => {
    const { tact, clock, all, net, arrive } = createServerPhone();

    await tact.start();
    net.isSlow = true;
    tact.moment("saved");

    for (const _ of [1, 2, 3]) {
      tact.moment("saved");
    }

    await clock.pass(10 * SECOND, idle);
    net.isSlow = false;
    await arrive();
    await idle();
    expect(all.get("tact")).toContain('"saved":{"count":4,');
  });

  test("what the guest did goes to the first account once, also when it arrives twice", async () => {
    const { tact, clock, all, net, arrive } = createServerPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    net.isSlow = true;
    tact.moment("saved");
    await clock.pass(11 * SECOND, idle);

    const isSignedIn = tact.start("ada");

    await clock.pass(11 * SECOND, idle);
    await isSignedIn;
    net.isSlow = false;
    await arrive();
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":2,');
    expect(all.has("tact")).toBe(false);
  });
});
