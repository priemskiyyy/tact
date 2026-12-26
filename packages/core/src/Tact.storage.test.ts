import {
  createApp,
  createFlaky,
  createPhone,
  createSlowStorage,
  DAY,
  explainOne,
  HOUR,
  listAccounts,
  sleep,
} from "src/Tact.fixture";
import { createTestStorage } from "src/testing/createTestStorage";
import type { Storage } from "src/types/Storage";
import { describe, expect, test } from "vitest";

const createAppPhone = (storage: Storage, latest: string | null = null) => {
  const { tact, world } = createApp({ latest });
  const { moments, asks } = tact.options;
  const phone = createPhone({ moments, asks, storage });

  phone.draw();

  return { ...phone, world };
};

describe("two tabs", () => {
  test("count together, and only one of them asks", async () => {
    const storage = createTestStorage();
    const one = createAppPhone(storage);
    const other = createAppPhone(storage);

    await one.tact.start();
    await other.tact.start();
    one.tact.moment("saved");
    await one.pass(DAY);
    other.set(one.now());
    expect(await other.say("saved")).toMatchObject({ name: "notifications" });

    one.set(other.now());
    expect(await one.say("saved")).toBeNull();
    expect(await explainOne(one.tact, "premium")).toBe("saved: 3 of 5");
  });

  test("another tab that asks while this one waits for `when` wins", async () => {
    const storage = createTestStorage();

    let agree = () => {};

    const one = createPhone({
      moments: ["saved"],
      asks: {
        premium: {
          when: () =>
            new Promise((resolve) => {
              agree = () => {
                resolve(true);
              };
            }),
        },
      },
      grace: "0m",
      storage,
    });

    const other = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      storage,
    });

    one.draw();
    other.draw();
    await one.tact.start();
    await other.tact.start();
    await one.say("saved");
    expect(await other.say("saved")).toMatchObject({ name: "premium" });

    agree();
    await one.idle();
    expect(one.tact.now()).toBeNull();
    expect(storage.all.get("tact")).toContain('"times":1');
  });

  test("what was said twice is not said again over the no of another tab", async () => {
    const storage = createTestStorage();
    const one = createAppPhone(storage);
    const other = createAppPhone(storage);

    await one.tact.start();
    await other.tact.start();
    one.tact.answer("notifications", "later");
    one.tact.show("premium");
    one.tact.now()?.answer("later");
    one.tact.show("notifications");
    one.tact.now()?.answer("later");
    await one.tact.flush();
    other.tact.answer("notifications", "no");
    await other.tact.flush();
    expect(await explainOne(one.tact, "notifications")).toBe(
      "the answer was no",
    );
  });

  test("a tab that only looks does not bring back what another one deleted", async () => {
    const storage = createTestStorage();
    const one = createAppPhone(storage);
    const other = createAppPhone(storage);

    await one.tact.start();
    await other.tact.start();
    await one.tact.forget();
    await other.tact.explain();
    expect(storage.all.size).toBe(0);
  });

  test("an account that another tab deleted begins anew", async () => {
    const storage = createTestStorage();
    const { tact } = createAppPhone(storage);

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    storage.all.clear();
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");
  });
});

describe("a slow storage, as on a phone", () => {
  test("nothing is lost, and nothing is counted twice", async () => {
    const { storage, all, settle } = createSlowStorage();
    const { tact, pass, say } = createAppPhone(storage);

    await tact.start();

    for (let time = 0; time < 20; time += 1) {
      tact.moment("saved");
    }

    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":20,"days":1,');

    await pass(DAY);
    await say("saved");
    await settle();
    expect(tact.now()).toMatchObject({ name: "notifications" });
  });

  test("a call that begins while it is written wins, and nothing is used up", async () => {
    const { storage, onceWritten, settle } = createSlowStorage();
    const { tact, pass, say, idle } = createAppPhone(storage);

    await tact.start();
    await pass(DAY);

    let end = () => {};

    onceWritten('"asks":{"', () => {
      end = tact.quiet("call");
    });
    await say("saved");
    await settle();
    await idle();
    expect(tact.now()).toBeNull();

    end();
    expect(await explainOne(tact, "notifications")).toBe("ready");
  });

  test("an error that says not now while it is written wins, and nothing is used up", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();
    const { tact, pass, say } = createAppPhone(storage);

    await tact.start();
    await pass(DAY);
    onceWritten('"asks":{"', () => {
      tact.quiet("error", "2d");
    });
    await say("saved");
    await settle();
    expect(tact.now()).toBeNull();
    expect(all.get("tact")).toContain('"asks":{}');
    expect(await explainOne(tact, "notifications")).toBe("quiet: error");
  });

  test("a storage that is slow does not say when something happened", async () => {
    const { storage, all, settle } = createSlowStorage();
    const { tact, now, set } = createAppPhone(storage);

    await tact.start();

    const said = now();

    tact.quiet("error", "2d");
    set(said + HOUR);
    await settle();
    expect(all.get("tact")).toContain(
      `"error":{"from":${said},"until":${said + 2 * DAY}}`,
    );
  });

  test("a button that is pressed while something else is written keeps its popup", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, say, draw } = createPhone({
      moments: ["saved"],
      asks: { premium: {}, survey: { after: { saved: 9 } } },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();
    onceWritten("premium", () => {
      tact.show("survey");
    });
    await say("saved");
    await settle();
    expect(tact.now()).toMatchObject({ name: "survey" });
    expect(all.get("tact")).not.toContain("premium");
  });

  test("a no that comes while another ask is written stays a no", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, say, draw, events } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "1d" } },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();
    onceWritten("premium", () => {
      tact.show("premium");
      tact.now()?.answer("no");
    });
    await say("saved");
    await settle();
    expect(tact.now()).toBeNull();
    expect(await explainOne(tact, "premium")).toBe("the answer was no");
    expect(all.get("tact")).toContain('"times":1,"end":"no"');
    expect(events).toEqual([
      { type: "shown", ask: "premium", by: "person" },
      { type: "answered", ask: "premium", answer: "no" },
    ]);
  });
});

describe("a storage that breaks", () => {
  test("nobody is bothered, except by what is urgent, and that only once", async () => {
    const phone = createAppPhone({
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {},
    });

    const { tact, pass, say, errors, world } = phone;

    await tact.start();
    await pass(2 * DAY);
    expect(await say("saved")).toBeNull();
    expect(errors).toContain("Error: full");

    world.latest = "2.5";

    const update = await say("saved");

    update?.answer("later");
    expect(await explainOne(tact, "update")).toBe(
      "it was asked less than 3d ago",
    );
    expect(await say("saved")).toBeNull();
  });

  test("one that cannot be read counts on, and asks nobody", async () => {
    const { tact, pass, say, errors } = createAppPhone({
      getItem: () => {
        throw new Error("locked");
      },
      setItem: () => {
        throw new Error("nobody writes what was not read");
      },
      removeItem: () => {},
    });

    await tact.start("ada");
    await pass(2 * DAY);
    expect(await say("saved")).toBeNull();
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
    expect([...new Set(errors)]).toEqual(["Error: locked"]);
  });

  test("what somebody said before is still there after it could not be read for a while", async () => {
    const { all, ...storage } = createTestStorage();

    let isLocked = false;

    const { tact, say, pass } = createAppPhone({
      ...storage,
      getItem: (key) => {
        if (isLocked) {
          throw new Error("locked");
        }

        return storage.getItem(key);
      },
    });

    await tact.start();
    tact.answer("notifications", "no");
    await tact.dispose();
    isLocked = true;
    await tact.start();
    await pass(DAY);
    await say("saved");
    isLocked = false;
    expect(await explainOne(tact, "notifications")).toBe("the answer was no");
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
    expect(all.get("tact")).toContain('"saved":{"count":1');
  });

  test("what could not be written is written later, with the days on which it happened", async () => {
    const { all, ...storage } = createTestStorage();

    let isFull = true;

    const { tact, pass, now } = createAppPhone({
      ...storage,
      setItem: (key, value) => {
        if (isFull) {
          throw new Error("full");
        }

        storage.setItem(key, value);
      },
    });

    const first = now();

    await tact.start();
    tact.moment("saved");
    await pass(DAY);
    isFull = false;

    const other = createAppPhone({ ...storage });

    other.set(now());
    await other.tact.start();
    other.tact.moment("streak");
    await other.tact.flush();
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":2,"days":2,');
    expect(all.get("tact")).toContain('"streak":{"count":1');
    expect(all.get("tact")).not.toContain(`"since":${first}`);
  });

  test("an account that cannot be deleted says so", async () => {
    const { tact, errors } = createAppPhone({
      ...createTestStorage(),
      removeItem: () => {
        throw new Error("locked");
      },
    });

    await tact.start("ada");
    await tact.forget();
    expect(errors).toEqual(["Error: locked"]);
  });

  test("a guest that cannot be taken over now is taken over later", async () => {
    const { all, ...storage } = createTestStorage();

    let isFull = false;

    const { tact, errors, say, pass } = createAppPhone({
      ...storage,
      setItem: (key, value) => {
        if (isFull) {
          throw new Error("full");
        }

        storage.setItem(key, value);
      },
    });

    await tact.start();
    tact.moment("saved");
    await pass(DAY);
    isFull = true;
    await tact.start("ada");
    expect(listAccounts(all)).toEqual(["tact"]);
    // It may have been asked before, and nobody can know.
    expect(await say("saved")).toBeNull();
    expect(errors).toEqual(["Error: full"]);

    isFull = false;
    expect(await say("saved")).toMatchObject({ name: "notifications" });
    expect(listAccounts(all)).toEqual(["tact:ada"]);
    expect(all.get("tact:ada")).toContain('"saved":{"count":3,');
  });

  test.each([null, '{"version":1}'])(
    "one that does nothing and says yes: nobody is asked, and it is told once, with %s in it",
    async (text) => {
      const storage = {
        getItem: () => text,
        setItem: () => {},
        removeItem: () => {},
      };

      const { tact, draw, say, errors } = createPhone({
        moments: ["saved"],
        asks: { premium: {} },
        grace: "0m",
        storage,
      });

      draw();
      await tact.start("ada");
      expect(await say("saved")).toBeNull();
      expect(await say("saved")).toBeNull();
      expect(errors).toEqual([
        "Error: Tact: the storage says yes, and keeps what it had.",
      ]);
    },
  );

  test("what could not be written and was not shown leaves what was shown before", async () => {
    const { storage, broken, all } = createFlaky();

    const { tact, draw, say, pass } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "1d", times: 3 } },
      grace: "0m",
      gap: "0m",
      storage,
    });

    draw();
    await tact.start("ada");

    const open = await say("saved");

    open?.answer("later");
    await pass(2 * DAY);
    broken.add("set");
    expect(await say("saved")).toBeNull();
    broken.clear();
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"times":1');
  });

  test("another tab that writes right after this one is no trouble", async () => {
    const { all, ...inner } = createTestStorage();
    let isOther = true;

    const { tact, errors } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage: {
        ...inner,
        setItem: (key, value) => {
          inner.setItem(key, value);

          if (isOther && value.includes('"count":1')) {
            isOther = false;
            inner.setItem(key, value.replace('"count":1', '"count":7'));
          }
        },
      },
    });

    await tact.start();
    tact.moment("saved");
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact")).toContain('"count":8');
    expect(errors).toEqual([]);
  });

  test("whoever says no is not asked again when the storage swallows that", async () => {
    const { all, ...inner } = createTestStorage();
    let isFull = false;

    const { tact, draw, say, pass } = createPhone({
      moments: ["saved"],
      asks: {
        update: { about: () => "2.5", every: "1m", times: 3, isUrgent: true },
      },
      grace: "0m",
      gap: "0m",
      storage: {
        ...inner,
        setItem: (key, value) => {
          if (!isFull) {
            inner.setItem(key, value);
          }
        },
      },
    });

    draw();
    await tact.start("ada");
    isFull = true;

    const open = await say("saved");

    expect(open).toMatchObject({ name: "update" });
    open?.answer("no");
    await pass(DAY);
    expect(await say("saved")).toBeNull();
    isFull = false;
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"end":"no"');
  });

  test("a removal that does nothing is told, and the account is new all the same", async () => {
    const { all, ...inner } = createTestStorage();

    const { tact, errors, draw } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      // MMKV gives back `false`, and throws nothing.
      storage: { ...inner, removeItem: () => {} },
    });

    draw();
    await tact.start("ada");
    tact.answer("premium", "no");
    await tact.forget();
    expect(errors).toEqual([
      "Error: Tact: the storage says yes, and keeps what it had.",
    ]);
    expect(await explainOne(tact, "premium")).toBe("ready");
    expect(all.get("tact:ada")).toContain('"asks":{}');
  });

  test("is told once, until it works again", async () => {
    const { storage, broken } = createFlaky();
    const { tact, errors } = createAppPhone(storage);

    await tact.start();

    for (const _ of [1, 2]) {
      broken.add("set");
      tact.moment("saved");
      tact.moment("saved");
      await tact.flush();
      broken.clear();
      tact.moment("saved");
      await tact.flush();
    }

    expect(errors).toEqual(["Error: set", "Error: set"]);
  });

  test("does not go round in circles with a reporter that says something", async () => {
    const { storage, broken } = createFlaky();
    const errors: string[] = [];

    const { tact } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage,
      onError: (error) => {
        errors.push(String(error));

        if (errors.length < 50) {
          tact.quiet("error", "10m");
        }
      },
    });

    broken.add("set");
    await tact.start();
    expect(errors).toEqual(["Error: set"]);
  });

  test("what it did not take is written when it works again, whoever is there then", async () => {
    const { storage, broken, all } = createFlaky();
    const { tact } = createAppPhone(storage);

    await tact.start("ada");
    broken.add("set");
    tact.answer("notifications", "no");
    await tact.start("bob");
    tact.answer("premium", "no");
    await tact.flush();
    broken.clear();
    // Nobody calls `flush`. It goes along with the next thing.
    tact.moment("saved");
    await sleep(0);
    expect(all.get("tact:ada")).toContain('"notifications":{');
    expect(all.get("tact:ada")).toContain('"end":"no"');
    expect(all.get("tact:bob")).toContain('"premium":{');
    expect(all.get("tact:bob")).not.toContain("notifications");
  });

  test("costs nothing any more when it works again", async () => {
    const { storage, broken } = createFlaky();

    let reads = 0;

    const { tact } = createAppPhone({
      ...storage,
      getItem: (key) => {
        reads += 1;

        return storage.getItem(key);
      },
    });

    await tact.start();
    broken.add("set");
    tact.moment("saved");
    await tact.flush();
    broken.clear();
    tact.moment("saved");
    await tact.flush();
    reads = 0;
    await tact.explain();
    await sleep(0);
    expect(reads).toBe(1);
  });

  test("one that removes and says no all the same still hears what another tab writes after that", async () => {
    const storage = createTestStorage();
    let isLying = true;

    const one = createAppPhone({
      ...storage,
      removeItem: (key) => {
        storage.removeItem(key);

        if (isLying) {
          throw new Error("full");
        }
      },
    });

    await one.tact.start("ada");
    await one.tact.forget();
    isLying = false;
    await one.tact.flush();

    const other = createAppPhone(storage);

    await other.tact.start("ada");
    other.tact.answer("notifications", "no");
    await other.tact.flush();
    expect(await explainOne(one.tact, "notifications")).toBe(
      "the answer was no",
    );
  });

  test("one that writes and says no all the same counts nothing twice, and loses nothing", async () => {
    const { all, ...inner } = createTestStorage();

    const createSame = (isLying: () => boolean) =>
      createAppPhone({
        ...inner,
        setItem: (key, value) => {
          inner.setItem(key, value);

          if (isLying()) {
            throw new Error("full");
          }
        },
      });

    const first = createSame(() => false);

    await first.tact.start("ada");
    await first.tact.start();
    first.tact.moment("saved");
    await first.tact.dispose();

    let isLying = false;

    const { tact } = createSame(() => isLying);

    await tact.start();
    isLying = true;
    tact.moment("saved");
    await tact.flush();
    await tact.start("ada");
    await tact.start();
    isLying = false;
    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":2,');
  });

  test("whoever signs out and in again is still known", async () => {
    const { storage, broken } = createFlaky();
    const { tact, say } = createAppPhone(storage, "2.5");

    await tact.start("ada");
    broken.add("set");
    (await say("saved"))?.answer("no");
    await tact.start();
    await tact.start("ada");
    expect(await say("saved")).toBeNull();
    expect(await explainOne(tact, "update")).toBe("the answer was no");
  });

  test("a guest whose record went to the first account cannot have said no, also where nothing can be read", async () => {
    const { storage, broken } = createFlaky();
    const { tact, say } = createAppPhone(storage, "2.5");

    await tact.start();
    await tact.start("ada");
    broken.add("get");
    await tact.start();
    expect(await say("saved")).toMatchObject({ name: "update" });
  });

  test("a guest who comes days after the first sign-in is left alone for a day like everybody", async () => {
    const { storage, broken } = createFlaky();

    const { tact, say, pass, draw } = createPhone({
      moments: ["saved"],
      asks: { survey: {} },
      storage,
    });

    draw();
    await tact.start();
    // The record of the first guest goes only at the second try.
    broken.add("remove");
    await tact.start("ada");
    broken.clear();
    await tact.flush();
    await tact.flush();
    await pass(4 * DAY);
    await tact.start();
    expect(await say("saved")).toBeNull();
    await pass(DAY);
    expect(await say("saved")).toMatchObject({ name: "survey" });
  });

  test("where nothing can be read nobody is asked, because they may have said no", async () => {
    const { storage, broken } = createFlaky();
    const { tact, say, pass } = createAppPhone(storage, "2.5");

    await tact.start("ada");
    (await say("saved"))?.answer("no");
    await tact.dispose();
    await pass(4 * DAY);
    broken.add("get");
    await tact.start("bob");
    expect(await say("saved")).toBeNull();

    // What was read once is known.
    await tact.start("ada");
    expect(await say("saved")).toBeNull();
    broken.clear();
    await tact.start("bob");
    await tact.flush();
    broken.add("get");
    expect(await say("saved")).toMatchObject({ name: "update" });
  });

  test("a deleted account is not written by the end", async () => {
    const { storage, broken, all } = createFlaky();
    const { tact } = createAppPhone(storage);

    await tact.start("ada");
    broken.add("set");
    tact.moment("saved");
    await tact.flush();

    const forgotten = tact.forget();

    broken.clear();
    await forgotten;
    await tact.start("bob");
    await tact.dispose();
    expect(listAccounts(all)).toEqual(["tact:bob"]);
  });

  test("one that says no and wrote it all the same counts once", async () => {
    const { all, ...storage } = createTestStorage();

    let isLying = false;

    const { tact } = createAppPhone({
      ...storage,
      setItem: (key, value) => {
        storage.setItem(key, value);

        if (isLying) {
          throw new Error("no");
        }
      },
    });

    await tact.start();
    isLying = true;
    tact.moment("saved");
    await tact.flush();
    isLying = false;
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact")).toContain('"saved":{"count":2,');
  });
});

describe("what somebody else wrote", () => {
  test.each([
    "{oops",
    "[]",
    "7",
    "null",
    '{"version":2}',
    '{"version":2,"since":0,"last":null,"moments":{"saved":{"count":9,"days":9,"day":"2026-1-1"}},"asks":{},"quiet":{}}',
    '{"version":1,"since":0,"last":null,"moments":{},"asks":{"survey":{"about":"","times":1,"end":null,"last":"x"}},"quiet":{}}',
    '{"version":1,"since":"x"}',
    '{"version":1,"since":0,"last":"x","moments":{"saved":5,"opened":{"count":1,"days":1}},"asks":{"premium":null,"survey":{"about":"","times":3,"end":"maybe","last":"x"}},"quiet":[]}',
    '{"version":1,"since":0,"last":null,"moments":null,"asks":{"premium":{"about":7,"times":1,"end":null,"last":null},"survey":{"about":"","times":"3","end":null,"last":null}},"quiet":{"crash":{"from":0}}}',
  ])("a broken file starts anew: %s", async (text) => {
    const storage = createTestStorage();

    storage.all.set("tact", text);

    const { tact, say, errors } = createAppPhone(storage);

    await tact.start();

    const open = await say("saved");

    open?.answer("later");
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
    expect(await explainOne(tact, "survey")).toBe("saved: 1 of 20");
    expect(errors).toEqual([]);
  });

  test("what fits is taken", async () => {
    const storage = createTestStorage();

    storage.all.set(
      "tact",
      JSON.stringify({
        version: 1,
        since: 0,
        last: 5,
        moments: { saved: { count: 4, days: 2, day: "2026-1-1" }, opened: 5 },
        asks: { survey: { about: "", times: 1, end: "no", last: 5 } },
        quiet: {},
      }),
    );

    const { tact } = createAppPhone(storage);

    await tact.start();
    expect(await explainOne(tact, "premium")).toBe("saved: 4 of 5");
    expect(await explainOne(tact, "survey")).toBe("the answer was no");
    expect(await explainOne(tact, "rating")).toBe("opened: 0 of 3 days");
  });
});

test("a phone whose clock was in 2030 for a day does not wait until 2030", async () => {
  const { tact, set, now, pass, say } = createAppPhone(createTestStorage());

  await tact.start();

  const right = now();

  set(new Date(2030, 0, 1).getTime());
  tact.quiet("crash", "1h");
  tact.moment("saved");
  await pass(2 * HOUR);

  const wrong = await say("saved");

  wrong?.answer("later");
  tact.quiet("crash", "1h");
  await tact.flush();
  set(right);
  await tact.explain();
  set(right + 7 * DAY);
  expect(await say("saved")).toMatchObject({ name: "notifications" });
});
