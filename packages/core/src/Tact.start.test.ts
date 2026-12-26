import {
  createFlaky,
  createPhone,
  createSlowStorage,
  DAY,
  explainOne,
  listAccounts,
  SECOND,
} from "src/Tact.fixture";
import { createTestStorage } from "src/testing/createTestStorage";
import { describe, expect, test } from "vitest";

const createCounter = () =>
  createPhone({
    moments: ["saved"],
    asks: { premium: { after: { saved: 5 } }, notifications: { every: "7d" } },
  });

/** What the storage does not do is up to the test. */
const createFlakyPhone = () => {
  const { storage, broken, all } = createFlaky();

  const phone = createPhone({
    moments: ["saved"],
    asks: { premium: {} },
    storage,
  });

  return { ...phone, broken, all };
};

describe("the start and the end", () => {
  test("before the start it counts, and shows nothing", async () => {
    const { tact, all, draw, pass, say } = createCounter();

    draw();
    expect(await say("saved")).toBeNull();
    await pass(5 * DAY);
    expect(all.size).toBe(0);
    expect(await tact.explain()).toMatchObject({
      premium: {
        status: "waits",
        rule: "start",
        why: "start was not called",
        until: null,
      },
    });

    await tact.start();
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
  });

  test("the day somebody came is written at once, and not with the first good moment", async () => {
    const { tact, all, now, pass } = createCounter();
    const first = now();

    await tact.start();
    await pass(2 * DAY);
    await tact.start();
    expect(all.get("tact")).toContain(`"since":${first}`);
  });

  test("after the end nothing happens, and a new start goes on", async () => {
    const { tact, all, draw, say, errors } = createCounter();

    draw();
    await tact.start();
    await say("saved");
    await tact.dispose();

    const text = all.get("tact");

    await say("saved");
    tact.quiet("crash", "1d");
    tact.answer("premium", "no");
    tact.show("premium");
    expect(tact.now()).toBeNull();
    await tact.flush();
    expect(all.get("tact")).toBe(text);
    expect(errors).toEqual([]);

    await tact.start();
    await say("saved");
    expect(await explainOne(tact, "premium")).toBe("saved: 2 of 5");
  });

  test("the end closes what is open, and an answer to it is too late", async () => {
    const { tact, all, draw } = createCounter();

    let calls = 0;

    draw();
    await tact.start();
    tact.show("premium");

    const open = tact.now();

    tact.subscribe(() => {
      calls += 1;
    });

    await tact.dispose();
    expect([tact.now(), calls]).toEqual([null, 1]);

    open?.answer("no");
    await tact.flush();
    expect(all.get("tact")).toContain('"times":1,"end":null');
  });

  test("whoever hears that it closed at the end cannot open the next one", async () => {
    const { tact } = createCounter();

    await tact.start();
    tact.subscribe(() => {
      if (tact.now() === null) {
        tact.show("notifications");
      }
    });
    tact.show("premium");
    await tact.dispose();
    expect(tact.now()).toBeNull();
  });

  test("the end during the pause opens nothing", async () => {
    const { tact, draw, pass } = createCounter();

    draw();
    await tact.start();
    await pass(2 * DAY);
    tact.moment("saved");
    await tact.dispose();
    await pass(DAY);
    expect(tact.now()).toBeNull();
  });

  test("what a button opened before the start stays, and counts for whoever starts", async () => {
    const { tact, all, draw } = createCounter();

    draw();
    tact.show("premium");

    const open = tact.now();

    await tact.start("ada");
    expect(tact.now()).toBe(open);

    open?.answer("no");
    expect(await explainOne(tact, "premium")).toBe("the answer was no");
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test("an answer that comes before the start is kept too", async () => {
    const { tact, draw } = createCounter();

    draw();
    tact.show("premium");
    tact.now()?.answer("no");
    await tact.start();
    expect(await explainOne(tact, "premium")).toBe("the answer was no");
  });
});

describe("two accounts on one phone", () => {
  test("the first one takes over the time before it, and each has its own", async () => {
    const { tact, all, draw, pass, say } = createCounter();

    draw();
    await tact.start();
    tact.moment("saved");
    await pass(DAY);
    await tact.start("ada");
    expect(listAccounts(all)).toEqual(["tact:ada"]);
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
    expect(await say("saved")).toMatchObject({ name: "notifications" });

    await tact.start("bob");
    expect(tact.now()).toBeNull();
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");

    await tact.start("ada");
    expect(await explainOne(tact, "premium")).toBe("saved: 2 of 5");
  });

  test("a moment counts for whoever was there", async () => {
    const { tact, pass } = createCounter();

    await tact.start("ada");
    tact.moment("saved");

    const started = tact.start("bob");

    await pass(5_000);
    await started;
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");

    await tact.start("ada");
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
  });

  test("what is said when the popup of the last one closes counts for whoever is there now", async () => {
    const { tact } = createCounter();

    await tact.start("ada");
    tact.subscribe(() => {
      if (tact.now() === null) {
        tact.moment("saved");
      }
    });
    tact.show("premium");
    await tact.start("bob");
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
  });

  test("a guest does not write over an account", async () => {
    const { tact, all } = createCounter();

    await tact.start("ada");
    tact.moment("saved");
    await tact.start();
    tact.moment("saved");
    tact.moment("saved");
    await tact.start("ada");
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
    expect(listAccounts(all)).toEqual(["tact", "tact:ada"]);
  });

  test("the second one starts anew, also after somebody used the app without an account", async () => {
    const { tact, all, draw, say, pass } = createCounter();

    draw();

    // An app that starts before it knows who is signed in.
    for (let day = 0; day < 5; day += 1) {
      await tact.start();
      tact.moment("saved");
      await tact.start("ada");
      await tact.dispose();
      await pass(DAY);
    }

    await tact.start("bob");
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");
    // Who is new is left alone for a day.
    expect(await say("saved")).toBeNull();
    expect(listAccounts(all)).toEqual(["tact", "tact:ada", "tact:bob"]);

    // Ada has the one from before the first time, and the guest the others.
    await tact.start("ada");
    expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");
    await tact.start();
    expect(await explainOne(tact, "premium")).toBe("saved: 4 of 5");
  });

  test("the first one is the first one, also without a time before it", async () => {
    const { tact } = createCounter();

    await tact.start("ada");
    await tact.start();
    tact.moment("saved");
    await tact.start("bob");
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");
  });

  test("the first one is the first one, also when the app was closed in between", async () => {
    const storage = createTestStorage();

    const createSame = () =>
      createPhone({ moments: ["saved"], asks: { premium: {} }, storage });

    const first = createSame();

    await first.tact.start("ada");
    await first.tact.start();
    first.tact.answer("premium", "no");
    await first.tact.dispose();

    const later = createSame();

    await later.tact.start("bob");
    expect(await explainOne(later.tact, "premium")).not.toBe(
      "the answer was no",
    );
  });

  test("an account that was there already keeps its own, and the guest goes", async () => {
    const { tact, all } = createCounter();

    await tact.start("ada");
    tact.moment("saved");
    await tact.start();
    tact.moment("saved");
    tact.moment("saved");
    await tact.dispose();
    // The app was closed before it could say that somebody signed in.
    all.delete("tact-signed-in");

    const { tact: next } = createPhone({
      ...tact.options,
      storage: tact.options.storage,
    });

    await next.start("ada");
    expect(await explainOne(next, "premium")).toBe("saved: 1 of 5");
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test.each<"set" | "remove">(["set", "remove"])(
    "a guest that cannot go now goes later, and the next one starts anew: %s",
    async (what) => {
      const { storage, broken, all } = createFlaky();

      const { tact } = createPhone({
        moments: ["saved"],
        asks: { premium: { after: { saved: 5 } } },
        storage,
      });

      await tact.start();
      tact.moment("saved");
      tact.moment("saved");
      await tact.flush();
      broken.add(what);
      await tact.start("ada");
      await tact.start();
      tact.moment("saved");
      expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");

      await tact.start("bob");
      tact.moment("saved");
      expect(await explainOne(tact, "premium")).toBe("saved: 1 of 5");

      broken.clear();
      await tact.flush();
      expect(all.get("tact")).toContain('"saved":{"count":1,');
      expect(all.get("tact:ada")).toContain('"saved":{"count":2,');
      expect(all.get("tact:bob")).toContain('"saved":{"count":1,');
    },
  );

  test("the storage was locked when the first one signed in, and the guest is theirs all the same", async () => {
    const { storage, broken, all } = createFlaky();

    const { tact } = createPhone({
      moments: ["saved"],
      asks: { premium: { after: { saved: 5 } } },
      storage,
    });

    await tact.start();
    tact.moment("saved");
    await tact.dispose();
    broken.add("get");
    await tact.start("ada");
    await tact.start("bob");
    broken.clear();
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
    expect(all.get("tact:bob")).toContain('"saved":{"count":1,');
    expect(listAccounts(all)).toEqual(["tact:ada", "tact:bob"]);
  });

  test("what a locked storage did not take from one account does not go to the next one", async () => {
    const storage = createTestStorage();
    let isLocked = true;

    const { tact } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage: {
        ...storage,
        getItem: (key) => {
          if (isLocked) {
            throw new Error("locked");
          }

          return storage.getItem(key);
        },
      },
    });

    await tact.start("ada");
    tact.answer("premium", "no");
    await tact.start("bo");
    isLocked = false;
    tact.moment("saved");
    await tact.flush();
    expect(storage.all.get("tact:bo")).toContain('"asks":{}');
  });

  test("the same account again changes nothing", async () => {
    const { tact, draw } = createCounter();

    draw();
    await tact.start("ada");
    tact.show("premium");

    const open = tact.now();

    await tact.start("ada");
    expect(tact.now()).toBe(open);
  });

  test("a question that was chosen for one is not put to the other, and it was not asked", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, draw, say, events } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start("ada");

    let started = Promise.resolve();

    onceWritten("premium", () => {
      started = tact.start("bob");
    });
    await say("saved");
    await settle();
    await started;
    expect(tact.now()).toBeNull();
    expect(events).toEqual([]);
    expect(all.get("tact:ada")).toContain('"asks":{}');
    expect(all.get("tact:ada")).toContain('"last":null');
    expect(all.get("tact:bob")).toContain('"asks":{}');
  });

  test("a question that was chosen before somebody signed in is taken back from their account", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, draw, say } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();

    let started = Promise.resolve();

    onceWritten("premium", () => {
      started = tact.start("ada");
    });
    await say("saved");
    await settle();
    await started;
    await settle();
    expect(tact.now()).toBeNull();
    expect(listAccounts(all)).toEqual(["tact:ada"]);
    expect(all.get("tact:ada")).toContain('"asks":{}');
  });

  test("the first days of a guest begin when they are there, and not when the app started", async () => {
    const { storage } = createFlaky();

    const createSame = () =>
      createPhone({
        moments: ["saved"],
        asks: { premium: {} },
        grace: "2d",
        storage,
      });

    const first = createSame();

    await first.tact.start("ada");
    await first.tact.dispose();

    const { tact, pass, draw } = createSame();

    draw();
    await tact.start("ada");
    await pass(3 * DAY);
    expect(await explainOne(tact, "premium")).toBe("ready");
    await tact.start();
    expect(await explainOne(tact, "premium")).not.toBe("ready");
  });

  test("the end while it is written takes it back too", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, draw, say } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();

    let disposed = Promise.resolve();

    onceWritten("premium", () => {
      disposed = tact.dispose();
    });
    await say("saved");
    await settle();
    await disposed;
    expect(tact.now()).toBeNull();
    expect(all.get("tact")).toContain('"asks":{}');
  });
});

describe("a deleted account", () => {
  test("is gone, and the others are not", async () => {
    const { tact, all, draw } = createCounter();

    draw();
    await tact.start("ada");
    await tact.start("bob");
    tact.show("premium");
    await tact.forget();
    expect(tact.now()).toBeNull();
    expect(listAccounts(all)).toEqual(["tact:ada"]);
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");
    expect(listAccounts(all)).toEqual(["tact:ada"]);

    await tact.dispose();
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test("what they did before they signed in goes too", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("set");
    await tact.start("ada");
    expect(listAccounts(all)).toEqual(["tact"]);
    await tact.forget();
    expect(listAccounts(all)).toEqual([]);
  });

  test("what cannot be removed now is removed as soon as it works again", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("set");
    broken.add("remove");
    await tact.start("ada");
    await tact.forget();
    expect(listAccounts(all)).toEqual(["tact"]);
    broken.clear();
    await tact.flush();
    expect(listAccounts(all)).toEqual([]);
    expect(all.has("tact-signed-in")).toBe(true);
  });

  test("whoever signs out before the first account is written waits for that", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("set");
    await tact.start("ada");
    await tact.start();
    broken.clear();
    tact.moment("saved");
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
    expect(all.get("tact")).toContain('"saved":{"count":1,');
  });

  test("a storage that was locked for days does not make anybody new again", async () => {
    const { storage, broken } = createFlaky();

    const { tact, draw, pass } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "2d",
      storage,
    });

    broken.add("get");
    draw();
    await tact.start("ada");
    await pass(2 * DAY);
    broken.clear();
    tact.moment("saved");
    await pass(2 * SECOND);
    expect(tact.now()?.name).toBe("premium");
  });

  test("a guest who could not be removed is gone all the same once somebody signs in", async () => {
    const { storage, broken, all } = createFlaky();

    all.set("tact-signed-in", "true");

    const { tact } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage,
    });

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("set").add("remove");
    await tact.forget();
    await tact.start("ada");
    expect(all.get("tact")).toContain('"saved":{"count":1,');
    broken.clear();
    await tact.flush();
    expect(all.get("tact")).toContain('"moments":{}');
  });

  test("what is taken back from the guest takes nothing from an account that was here before", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const open = () =>
      createPhone({
        moments: ["saved"],
        asks: { premium: { every: "14d", times: 3 } },
        grace: "0m",
        gap: "0m",
        storage,
      });

    const first = open();

    first.draw();
    await first.tact.start("ada");
    first.tact.show("premium");
    await first.tact.dispose();
    expect(all.get("tact:ada")).toContain('"times":1');
    // The app was killed before it could say that somebody signed in.
    all.delete("tact-signed-in");

    const { tact, draw, say } = open();
    let started = Promise.resolve();

    draw();
    await tact.start();
    onceWritten("premium", () => {
      started = tact.start("ada");
    });
    await say("saved");
    await settle();
    await started;
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"times":1');
  });

  test("the second one starts anew, also when a deaf storage did not hear of the first", async () => {
    const { all, ...inner } = createTestStorage();
    let isDeaf = true;

    const { tact } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      storage: {
        ...inner,
        setItem: (key, value) => {
          if (!isDeaf || key !== "tact-signed-in") {
            inner.setItem(key, value);
          }
        },
      },
    });

    await tact.start();
    await tact.start("ada");
    isDeaf = false;
    await tact.flush();
    expect(all.get("tact-signed-in")).toBe("true");
  });

  test("what was said before the start goes, too", async () => {
    const { tact, all } = createFlakyPhone();

    tact.answer("premium", "no");
    await tact.forget();
    await tact.start();
    expect(all.get("tact")).toContain('"asks":{}');
  });

  test("what they did before the sign-in goes at once, also when nothing can be read or written", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("set");
    await tact.start("ada");
    broken.add("get");
    await tact.forget();
    expect(listAccounts(all)).toEqual([]);
  });

  test("what they did before the sign-in goes too, also when nothing new can be written", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("get").add("set");
    await tact.start("ada");
    await tact.forget();
    expect(listAccounts(all)).toEqual(["tact"]);
    tact.moment("saved");
    broken.delete("get");
    await tact.flush();
    expect(listAccounts(all)).toEqual([]);
  });

  test("what they did before the sign-in goes too, as soon as it can be read", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("get");
    await tact.start("ada");
    await tact.forget();
    expect(listAccounts(all)).toEqual(["tact"]);
    broken.clear();
    await tact.flush();
    expect(listAccounts(all)).toEqual([]);
  });

  test("what they did before the sign-in goes too, also when nobody comes after them", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("get");
    await tact.start("ada");
    broken.clear();
    await tact.forget();
    expect(listAccounts(all)).toEqual([]);
  });

  test("what could not be read when it was deleted is not news later", async () => {
    const { storage, broken, all } = createFlaky();

    const createSame = () =>
      createPhone({
        moments: ["saved"],
        asks: { premium: { after: { saved: 5 } } },
        storage,
      });

    const first = createSame();

    await first.tact.start("ada");
    first.tact.moment("saved");
    await first.tact.dispose();
    broken.add("get");
    broken.add("remove");

    const { tact } = createSame();

    await tact.start("ada");
    await tact.forget();
    broken.clear();
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"moments":{}');
  });

  test("a guest who signs in and out and is forgotten is gone, also when nothing could be read until then", async () => {
    const { storage, broken, all } = createFlaky();

    const createSame = () =>
      createPhone({
        moments: ["saved"],
        asks: { premium: { after: { saved: 5 } } },
        storage,
      });

    const first = createSame();

    await first.tact.start("ada");
    await first.tact.start();
    first.tact.moment("saved");
    await first.tact.dispose();
    broken.add("get");

    const { tact } = createSame();

    await tact.start("ada");
    await tact.start();
    await tact.forget();
    broken.clear();
    expect(await explainOne(tact, "premium")).toBe("saved: 0 of 5");
    await tact.flush();
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test("a guest that is forgotten leaves nothing to whoever signs in right after", async () => {
    const { tact, all } = createCounter();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    // All of it at once, before the storage did anything.
    tact.moment("saved");

    const isDone = Promise.all([tact.forget(), tact.start("ada")]);

    tact.moment("saved");
    await isDone;
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test("a guest that is forgotten takes nothing from the first account", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start();
    tact.moment("saved");
    await tact.flush();
    broken.add("get");
    await tact.start("ada");
    await tact.start();
    await tact.forget();
    broken.clear();
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test("a guest that is forgotten takes nothing from the first account, also after a restart", async () => {
    const { storage, broken, all } = createFlaky();

    const createSame = () =>
      createPhone({ moments: ["saved"], asks: { premium: {} }, storage });

    const first = createSame();

    await first.tact.start();
    first.tact.moment("saved");
    await first.tact.dispose();
    broken.add("get");

    const { tact } = createSame();

    await tact.start("ada");
    await tact.start();
    await tact.forget();
    broken.clear();
    await tact.flush();
    expect(all.get("tact:ada")).toContain('"saved":{"count":1,');
    expect(listAccounts(all)).toEqual(["tact:ada"]);
  });

  test("one that cannot be removed now is not known any more, and is written over", async () => {
    const { tact, broken, all } = createFlakyPhone();

    await tact.start("ada");
    tact.answer("premium", "no");
    await tact.flush();
    broken.add("remove");
    await tact.forget();
    expect(await explainOne(tact, "premium")).toBe(
      "somebody new is left alone",
    );
    expect(all.get("tact:ada")).toContain('"asks":{}');
  });

  test("nothing that was still on its way brings it back", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, draw, say } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start("ada");

    let forgotten = Promise.resolve();

    onceWritten("premium", () => {
      forgotten = tact.forget();
    });
    await say("saved");
    await settle();
    await forgotten;
    expect(tact.now()).toBeNull();
    expect(listAccounts(all)).toEqual([]);
  });
});
