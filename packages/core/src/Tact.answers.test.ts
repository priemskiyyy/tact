import {
  createLife,
  createPhone,
  createSlowStorage,
  DAY,
  explainOne,
  listAccounts,
} from "src/Tact.fixture";
import { createTestTact } from "src/testing/createTestTact";
import type { Answer } from "src/types/Answer";
import { describe, expect, test } from "vitest";

const BACK: Answer[] = ["later", "yes"];
const ON: Answer[] = ["yes", "later"];

describe("what an answer does", () => {
  test("no is final, and for an update it is final for this version", async () => {
    const { life, world } = await createLife({ latest: "2.5" });
    const update = await life.moment("opened");

    update?.answer("no");
    await life.pass("9d");
    expect(await life.moment("opened")).toBeNull();
    expect(await life.tact.explain()).toMatchObject({
      update: { status: "over", rule: "answer", why: "the answer was no" },
    });

    world.latest = "2.6";
    expect(await life.moment("opened")).toMatchObject({
      name: "update",
      about: "2.6",
    });
  });

  test("a no stays a no, whatever somebody says who opens it with a button later", async () => {
    const { life } = await createLife({ canAsk: false });

    await life.pass("1d");
    await life.moment("saved", "saved", "saved", "saved", "saved");
    life.now()?.answer("no");

    for (const said of BACK) {
      life.tact.show("premium");
      life.now()?.answer(said);
      await life.pass("30d");
      expect(await life.moment("saved")).toBeNull();
      expect(await explainOne(life.tact, "premium")).toBe("the answer was no");
    }
  });

  test("a yes that is the end stays one, and a no after it counts", async () => {
    const { tact, draw, pass } = createPhone({
      moments: ["saved"],
      asks: { mail: { every: "7d" } },
    });

    draw();
    await tact.start();

    for (const said of ON) {
      tact.answer("mail", said);
      await pass(9 * DAY);
      expect(await explainOne(tact, "mail")).toBe("the answer was yes");
    }

    tact.answer("mail", "no");
    expect(await explainOne(tact, "mail")).toBe("the answer was no");
  });

  test("something new still waits for `every`", async () => {
    const { life, world } = await createLife({ latest: "2.5" });
    const update = await life.moment("opened");

    update?.answer("later");
    world.latest = "2.6";
    expect(await life.moment("opened")).toBeNull();
    expect(await explainOne(life.tact, "update")).toBe(
      "it was asked less than 3d ago",
    );
  });

  test("a yes to premium without a purchase is asked again, and after a purchase never", async () => {
    const { life, world } = await createLife({ canAsk: false });

    await life.pass("1d");

    const first = await life.moment(
      "saved",
      "saved",
      "saved",
      "saved",
      "saved",
    );

    first?.answer("yes");
    await life.pass("14d");

    const again = await life.moment("saved");

    expect(again).toMatchObject({ name: "premium" });

    again?.answer("yes");
    world.hasPremium = true;
    await life.pass("60d");
    expect(await life.moment("saved")).toBeNull();
    expect(await explainOne(life.tact, "premium")).toBe(
      "it makes no sense now",
    );
  });

  test("a yes without `when` is the end, and so is once", async () => {
    const { tact } = createPhone({
      moments: ["opened"],
      gap: "1d",
      asks: { mail: { every: "2d" }, once: {} },
    });

    const life = await createTestTact(tact);

    const seen = await life.live({
      days: 20,
      each: ["opened"],
      says: (_, day) => {
        if (day > 5) {
          return "yes";
        }

        return "later";
      },
    });

    expect(seen).toEqual([
      { day: 2, ask: "mail" },
      { day: 3, ask: "once" },
      { day: 4, ask: "mail" },
      { day: 6, ask: "mail" },
    ]);
    expect(await life.tact.explain()).toEqual({
      mail: { status: "over", rule: "answer", why: "the answer was yes" },
      once: { status: "over", rule: "once", why: "it was asked once" },
    });
  });

  test("an old answer changes nothing", async () => {
    const { life } = await createLife();

    await life.pass("1d");

    const first = await life.moment("saved");

    first?.answer("later");
    first?.answer("no");
    await life.pass("1s");
    expect(await explainOne(life.tact, "notifications")).toBe(
      "it was asked less than 7d ago",
    );
    expect(life.events).toEqual([
      { type: "shown", ask: "notifications", by: "tact" },
      { type: "answered", ask: "notifications", answer: "later" },
    ]);
  });
});

describe("somebody was asked somewhere else", () => {
  test("the first start asked already, so nobody asks again tomorrow", async () => {
    const { life } = await createLife();

    life.tact.answer("notifications", "later");
    await life.pass("1d");
    expect(await life.moment("saved")).toBeNull();

    await life.pass("6d");
    expect(await life.moment("saved")).toMatchObject({ name: "notifications" });
  });

  test("an answer to nothing is told, and takes no no back", async () => {
    const { life, world } = await createLife({ latest: "2.5" });

    life.tact.answer("update", "no");
    // The next start, and it is still loading.
    world.latest = null;
    life.tact.answer("update", "later");
    expect(life.errors.map(String)).toEqual([
      'Error: Tact: "update" has nothing to ask about, so nobody can answer it.',
    ]);

    world.latest = "2.5";
    await life.pass("9d");
    expect(await explainOne(life.tact, "update")).toBe("the answer was no");
    expect(life.events).toHaveLength(1);
  });

  test("before the start it waits for the account", async () => {
    const { tact, idle, all, events } = createPhone({
      moments: ["saved"],
      asks: { notifications: {} },
    });

    tact.answer("notifications", "no");
    await idle();
    expect(all.size).toBe(0);

    await tact.start("ada");
    expect(await explainOne(tact, "notifications")).toBe("the answer was no");
    expect(listAccounts(all)).toEqual(["tact:ada"]);
    expect(events).toEqual([
      { type: "answered", ask: "notifications", answer: "no" },
    ]);
  });

  test("what is open is answered, and counts once", async () => {
    const { life } = await createLife();

    await life.pass("1d");
    await life.moment("saved");
    life.tact.answer("notifications", "later");
    expect(life.now()).toBeNull();
    await life.pass("1s");
    expect(life.events).toHaveLength(2);
    expect(life.storage.all.get("tact")).toContain('"times":1');
  });

  test("an answer that comes while the same ask is written down counts once, and nothing opens", async () => {
    const { storage, all, onceWritten, settle } = createSlowStorage();

    const { tact, say, draw, errors } = createPhone({
      moments: ["saved"],
      asks: { premium: { every: "1d" } },
      grace: "0m",
      storage,
    });

    draw();
    await tact.start();
    onceWritten("premium", () => {
      tact.answer("premium", "no");
    });
    await say("saved");
    await settle();
    expect(tact.now()).toBeNull();
    expect(all.get("tact")).toContain('"times":1,"end":"no"');
    expect(errors).toEqual([]);
  });
});

describe("a button", () => {
  test("shows it at once, also in a call, and then it is not shown again soon", async () => {
    const { life } = await createLife();

    life.tact.quiet("call");
    life.tact.show("premium");

    const first = life.now();

    expect(first).toMatchObject({ name: "premium" });

    life.tact.show("premium");
    expect(life.now()).toBe(first);

    life.tact.show("survey");
    expect(life.now()).toMatchObject({ name: "survey" });

    life.now()?.answer("yes");
    await life.pass("1s");
    expect(life.events).toEqual([
      { type: "shown", ask: "premium", by: "person" },
      { type: "answered", ask: "premium", answer: "later" },
      { type: "shown", ask: "survey", by: "person" },
      { type: "answered", ask: "survey", answer: "yes" },
    ]);
    expect(await explainOne(life.tact, "premium")).toBe("saved: 0 of 5");
    expect(life.storage.all.get("tact")).toContain(
      '"premium":{"about":"","times":1,"end":"later"',
    );
  });
});
