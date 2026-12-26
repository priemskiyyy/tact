import {
  createFlaky,
  createPhone,
  createSlowStorage,
  DAY,
  explainOne,
  loosen,
  SECOND,
} from "src/Tact.fixture";
import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { createTestStorage } from "src/testing/createTestStorage";
import type { Asks } from "src/types/Asks";
import { describe, expect, test } from "vitest";

type Sense = { isSensible: boolean };
type Waiting = { name: string; answer: (sense: Sense) => void };

/** Every `when` waits here until the test answers it. */
const createPatience = async (
  names: string[],
  storage = createSlowStorage(),
) => {
  const waiting: Waiting[] = [];

  const asks: Asks<"saved"> = Object.fromEntries(
    names.map((name) => [
      name,
      {
        when: () =>
          new Promise<boolean>((resolve) => {
            const answer = ({ isSensible }: Sense) => {
              resolve(isSensible);
            };

            waiting.push({ name, answer });
          }),
      },
    ]),
  );

  const phone = createPhone({
    moments: ["saved"],
    asks,
    grace: "0m",
    gap: "0m",
    storage: storage.storage,
  });

  phone.draw();
  await phone.tact.start();

  return {
    ...phone,
    all: storage.all,
    answer: async (index: number, sense: Sense) => {
      waiting.at(index)?.answer(sense);
      await storage.settle();
      await phone.idle();
    },
    list: () => waiting.map(({ name }) => name),
    say: async () => {
      const count = waiting.length;

      phone.tact.moment("saved");
      await phone.pass(SECOND);
      await expect.poll(() => waiting.length).toBeGreaterThan(count);
    },
  };
};

describe("a `when` that takes its time", () => {
  test("may fail and may hang", async () => {
    const answers = [
      () => {
        throw new Error("no net");
      },
      () => Promise.reject(new Error("no net")),
      () => new Promise<boolean>(() => {}),
      () => Promise.resolve(true),
    ];

    const { tact, pass, say, draw, errors } = createPhone({
      moments: ["saved"],
      asks: { premium: { when: () => answers.shift()?.() ?? false } },
      grace: "0m",
    });

    draw();
    await tact.start();

    for (let time = 0; time < 3; time += 1) {
      tact.moment("saved");
      await pass(12 * SECOND);
      expect(tact.now()).toBeNull();
    }

    expect(await say("saved")).toMatchObject({ name: "premium" });
    expect(errors).toEqual([
      "Error: no net",
      "Error: no net",
      'Error: Tact: "when" of "premium" took longer than 10s.',
    ]);
  });

  test("a quiet that comes meanwhile counts", async () => {
    const { tact, say, answer } = await createPatience(["premium"]);

    await say();
    tact.quiet("crash", "1d");
    await answer(-1, { isSensible: true });
    expect(tact.now()).toBeNull();
  });

  test("a call that begins meanwhile counts", async () => {
    const { tact, say, answer } = await createPatience(["premium"]);

    await say();

    const end = tact.quiet("call");

    await answer(-1, { isSensible: true });
    end();
    expect(tact.now()).toBeNull();

    await say();
    await answer(-1, { isSensible: true });
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("a dialog that comes and goes meanwhile counts, and one before does not", async () => {
    const { tact, say, answer } = await createPatience(["premium"]);

    tact.quiet("dialog")();
    await say();
    tact.quiet("dialog")();
    await answer(-1, { isSensible: true });
    expect(tact.now()).toBeNull();

    await say();
    await answer(-1, { isSensible: true });
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test.each([null, "winter"])(
    "an offer that is over meanwhile does not come, also when %s is there now",
    async (next) => {
      const offer: { id: string | null } = { id: "summer" };

      let answer = () => {};

      const { tact, draw, say, idle, all } = createPhone({
        moments: ["saved"],
        asks: {
          offer: {
            about: () => offer.id,
            when: () =>
              new Promise((resolve) => {
                answer = () => {
                  resolve(true);
                };
              }),
          },
        },
        grace: "0m",
      });

      draw();
      await tact.start();
      await say("saved");
      offer.id = next;
      answer();
      await idle();
      expect(tact.now()).toBeNull();
      expect(all.get("tact")).toContain('"asks":{}');
    },
  );

  test("all of them together take as long as one that hangs, and the next one may still answer", async () => {
    let answers = 0;

    const phone = createPhone({
      moments: ["saved"],
      asks: Object.fromEntries(
        ["slow", "slower", "last"].map((name) => [
          name,
          {
            when: () =>
              new Promise<boolean>((resolve) => {
                phone.clock.clock.after(6 * SECOND, () => {
                  answers += 1;
                  resolve(name === "last");
                });
              }),
          },
        ]),
      ),
      grace: "0m",
    });

    phone.draw();
    await phone.tact.start();
    await phone.say("saved");

    for (let second = 0; second < 30; second += 1) {
      await phone.pass(SECOND);
      expect(phone.tact.now()).toBeNull();
    }

    // Whoever comes too late anyway is not even asked.
    expect(answers).toBe(2);

    const { tact, draw, say, pass, errors } = createPhone({
      moments: ["saved"],
      asks: {
        stuck: { when: () => new Promise(() => {}) },
        next: { when: () => true },
      },
      grace: "0m",
    });

    draw();
    await tact.start();
    await say("saved");
    await pass(10 * SECOND);
    expect(errors).toEqual([
      'Error: Tact: "when" of "stuck" took longer than 10s.',
    ]);
    expect(tact.now()).toMatchObject({ name: "next" });
  });

  test("another account that comes meanwhile is not asked", async () => {
    const { tact, all, say, answer } = await createPatience(["premium"]);

    await say();
    await tact.start("bob");
    await answer(-1, { isSensible: true });
    expect(tact.now()).toBeNull();
    expect(all.get("tact:bob")).toContain('"asks":{}');
  });

  test("an account that is deleted meanwhile stays deleted", async () => {
    const { tact, all, say, answer } = await createPatience(["premium"]);

    await say();
    await tact.forget();
    await answer(-1, { isSensible: true });
    expect(tact.now()).toBeNull();
    expect(all.size).toBe(0);
  });

  test("one that hangs does not hold up the next good moment, and two answers at once open one", async () => {
    const { tact, all, say, answer, list } = await createPatience([
      "first",
      "second",
    ]);

    await say();
    await say();
    expect(list()).toEqual(["first", "first"]);

    await answer(1, { isSensible: false });
    expect(list()).toEqual(["first", "first", "second"]);

    const seen: unknown[] = [];

    tact.subscribe(() => {
      seen.push(tact.now()?.name);
    });

    await Promise.all([
      answer(0, { isSensible: true }),
      answer(2, { isSensible: true }),
    ]);
    expect(seen).toEqual(["first"]);
    expect(all.get("tact")).not.toContain("second");
  });

  test("while one is being written down nobody is asked about the next one", async () => {
    const storage = createSlowStorage();

    const { tact, say, answer, list } = await createPatience(
      ["first", "second"],
      storage,
    );

    await say();
    await say();

    const other: Promise<void>[] = [];

    storage.onceWritten('"first"', () => {
      other.push(answer(1, { isSensible: false }));
    });
    await answer(0, { isSensible: true });
    await Promise.all(other);
    expect(other).toHaveLength(1);
    expect(tact.now()?.name).toBe("first");
    expect(list()).toEqual(["first", "first"]);
  });

  test("only `true` is a yes", async () => {
    const answers = [undefined, 1, "yes", {}, null, true];

    // The types see the first one, and JavaScript calls the second one.
    const premium = Object.assign(
      { when: () => true },
      { when: () => answers.shift() },
    );

    const { tact, say, draw, errors } = createPhone({
      moments: ["saved"],
      asks: { premium },
      grace: "0m",
    });

    draw();
    await tact.start();

    for (let time = 0; time < 5; time += 1) {
      expect(await say("saved")).toBeNull();
    }

    expect(errors).toEqual([]);
    expect(await say("saved")).toMatchObject({ name: "premium" });
  });
});

describe("what breaks does not break the app", () => {
  test("a clock that breaks stops nothing behind it, and never throws into the app", async () => {
    let isBroken = false;

    const { clock } = createTestClock();

    const { tact, errors } = createPhone({
      moments: ["saved"],
      asks: { premium: { after: { saved: 5 } } },
      clock: {
        now: () => {
          if (isBroken) {
            throw new Error("clock");
          }

          return clock.now();
        },
        after: clock.after,
      },
    });

    await tact.start();

    // Once in the line of the storage, and once at the moment itself.
    tact.quiet("crash", "1d");
    isBroken = true;
    await tact.flush();
    tact.moment("saved");
    tact.answer("premium", "no");
    await tact.flush();
    isBroken = false;

    tact.quiet("crash", "1h");
    expect(await tact.explain()).toMatchObject({
      premium: { why: "saved: 0 of 5" },
    });
    expect(errors).toEqual(["Error: clock", "Error: clock", "Error: clock"]);
  });

  test("`about`, a run, a listener for events and the reporter", async () => {
    const errors: string[] = [];

    const { tact, say, draw } = createPhone({
      moments: ["saved"],
      asks: {
        odd: {
          about: () => {
            throw new Error("about");
          },
        },
        rating: {
          run: () => {
            throw new Error("run");
          },
        },
        last: {},
      },
      grace: "0m",
      gap: "0m",
      onEvent: () => {
        throw new Error("event");
      },
      onError: (error) => {
        errors.push(String(error));
        throw new Error("reporter");
      },
    });

    draw();
    await tact.start();
    await say("saved");
    expect(await say("saved")).toMatchObject({ name: "last" });
    expect(new Set(errors)).toEqual(
      new Set(["Error: about", "Error: event", "Error: run"]),
    );
    expect(await explainOne(tact, "odd")).toBe("there is nothing to ask about");
  });
});

describe("a listener that is a promise", () => {
  test("may break too, and it is told", async () => {
    const errors: string[] = [];

    // The types let them pass, because nobody asks what they give back.
    const onEvent = (): unknown => Promise.reject(new Error("offline"));

    const onError = (error: unknown): unknown => {
      errors.push(String(error));

      return Promise.reject(new Error("offline too"));
    };

    const { tact, say, draw, idle } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      onEvent,
      onError,
    });

    draw();
    await tact.start();
    // Vitest fails when a promise breaks and nobody hears of it.
    expect(await say("saved")).toMatchObject({ name: "premium" });
    await idle();
    expect(errors).toEqual(["Error: offline"]);
  });

  test("may be whoever draws, too", async () => {
    const { tact, idle, errors } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
    });

    const listener = (): unknown => Promise.reject(new Error("sheet"));

    tact.subscribe(listener);
    await tact.start();
    tact.show("premium");
    await idle();
    expect(errors).toEqual(["Error: sheet"]);
  });

  test("may open something itself, and nothing takes its place", async () => {
    const { clock, ...storage } = {
      ...createTestStorage(),
      clock: createTestClock().clock,
    };

    const tact = new Tact({
      moments: ["saved"],
      asks: { one: {}, two: {}, three: {} },
      storage,
      clock,
      onEvent: ({ type }) => {
        if (type === "answered") {
          loosen(tact).show("three");
        }
      },
    });

    tact.subscribe(() => {});
    await tact.start();
    tact.show("one");
    tact.show("two");
    expect(tact.now()?.name).toBe("three");
    expect(await tact.explain()).toMatchObject({
      two: { status: "waits", rule: "grace" },
      three: { status: "shown" },
    });
  });
});

describe("a clock that is wrong", () => {
  test("a phone that woke up in 1970 opens nothing, and forgets nothing", async () => {
    const { tact, say, draw, pass, now, set } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "14d" }, news: {} },
      grace: "0m",
    });

    draw();
    await tact.start();
    (await say("saved"))?.answer("later");
    await pass(DAY);

    const right = now();

    set(0);
    expect(await say("saved")).toBeNull();
    expect(await tact.explain()).toMatchObject({
      premium: { status: "waits", rule: "every" },
      news: { status: "waits", rule: "quiet" },
    });
    expect(await explainOne(tact, "news")).toBe(
      "quiet: the clock of the phone is wrong",
    );

    set(right);
    expect(await say("saved")).toBeNull();
    expect(await explainOne(tact, "premium")).toBe(
      "it was asked less than 14d ago",
    );
    expect(await explainOne(tact, "news")).toBe(
      "something was shown less than 3d ago",
    );
  });
});

describe("a phone that is in 1970, and finds its time", () => {
  const createLost = (options: { grace?: "0m" } = {}) => {
    const phone = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "14d" } },
      ...options,
    });

    const right = phone.now();

    phone.draw();

    return {
      ...phone,
      lose: () => {
        phone.set(0);
      },
      find: () => {
        phone.set(right);
      },
    };
  };

  test("somebody new is still new", async () => {
    const { tact, say, lose, find } = createLost();

    lose();
    await tact.start();
    find();
    expect(await say("saved")).toBeNull();
    expect(await explainOne(tact, "premium")).toBe(
      "somebody new is left alone",
    );
  });

  test("what somebody closed was closed just now, and a quiet lasts as long as it said", async () => {
    const { tact, lose, find, pass, now } = createLost({ grace: "0m" });

    await tact.start();
    lose();
    tact.show("premium");
    tact.now()?.answer("later");
    tact.quiet("error", "10m");
    await tact.flush();
    find();
    expect(await tact.explain()).toMatchObject({
      premium: { rule: "every", until: new Date(now() + 14 * DAY) },
    });

    await tact.forget();
    lose();
    tact.quiet("error", "10m");
    await tact.flush();
    find();
    expect(await explainOne(tact, "premium")).toBe("quiet: error");
    await pass(10 * 60 * SECOND);
    expect(await explainOne(tact, "premium")).toBe("ready");
  });

  test("what waits for the storage keeps its time", async () => {
    const { storage, broken, all } = createFlaky();

    const { tact, set, now } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "14d" } },
      storage,
    });

    await tact.start();

    const right = now();

    broken.add("set");
    tact.answer("premium", "later");
    await tact.flush();
    set(0);
    await tact.explain();
    set(right + DAY);
    broken.clear();
    await tact.flush();
    expect(all.get("tact")).toContain(`"last":${right}`);
  });
});

test("no timer is left after the end", async () => {
  const { clock, pass } = createTestClock();
  const open = new Set<() => void>();

  const { tact } = createPhone({
    moments: ["saved"],
    asks: { rating: { run: () => {} } },
    grace: "0m",
    clock: {
      now: clock.now,
      after: (length, run) => {
        const done = () => {
          open.delete(done);
          run();
        };

        const stop = clock.after(length, done);

        open.add(done);

        return () => {
          open.delete(done);
          stop();
        };
      },
    },
  });

  tact.subscribe(() => {});
  await tact.start();
  tact.moment("saved");
  await pass(SECOND, () => tact.flush());
  expect(await explainOne(tact, "rating")).toBe("it was asked once");

  tact.moment("saved");
  await tact.dispose();
  expect(open.size).toBe(0);
});

describe("what makes no sense is told, and changes nothing", () => {
  const createStrict = async () => {
    const phone = createPhone({
      moments: ["saved"],
      asks: { update: { about: () => null }, premium: {} },
    });

    await phone.tact.start();

    return { ...phone, text: phone.all.get("tact") };
  };

  test("a moment that nobody wrote down", async () => {
    const { tact, all, text, errors } = await createStrict();

    loosen(tact).moment("svaed");
    await tact.flush();
    expect(all.get("tact")).toBe(text);
    expect(errors).toEqual(['Error: Tact: there is no moment "svaed".']);
  });

  test("an ask that nobody wrote down", async () => {
    const { tact, all, text, errors, draw } = await createStrict();

    draw();
    loosen(tact).show("premuim");
    // Every object has one.
    loosen(tact).answer("constructor", "no");
    await tact.flush();
    expect(all.get("tact")).toBe(text);
    expect(errors).toEqual([
      'Error: Tact: there is no ask "premuim".',
      'Error: Tact: there is no ask "constructor".',
    ]);
  });

  test("a button where nobody draws", async () => {
    const { tact, all, text, errors } = await createStrict();

    tact.show("premium");
    await tact.flush();
    expect(tact.now()).toBeNull();
    expect(all.get("tact")).toBe(text);
    expect(errors).toEqual([
      'Error: Tact: nobody draws "premium". Mount the component with useAsk.',
    ]);
  });

  test("a button with nothing to ask about", async () => {
    const { tact, all, text, errors, draw } = await createStrict();

    draw();
    tact.show("update");
    await tact.flush();
    expect(tact.now()).toBeNull();
    expect(all.get("tact")).toBe(text);
    expect(errors).toEqual([
      'Error: Tact: "update" has nothing to ask about, and stays closed.',
    ]);
  });

  test("a quiet with a time that is none", async () => {
    const { tact, all, text, errors } = await createStrict();

    tact.quiet("crash", "-5m");
    await tact.flush();
    expect(all.get("tact")).toBe(text);
    expect(errors).toEqual([
      'RangeError: Tact: "-5m" is no time. Write "2s", "12h" or "7d".',
    ]);
  });
});
