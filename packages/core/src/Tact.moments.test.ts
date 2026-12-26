import {
  createLife,
  createPhone,
  DAY,
  explainOne,
  HOUR,
} from "src/Tact.fixture";
import { describe, expect, test } from "vitest";

describe("when somebody is asked", () => {
  test("one at a time, in your order, and the next only after the gap", async () => {
    const { life } = await createLife();

    await life.pass("1d");

    const first = await life.moment(
      "saved",
      "saved",
      "saved",
      "saved",
      "saved",
    );

    expect(first).toMatchObject({ name: "notifications" });

    await life.moment("saved");
    expect(life.now()).toBe(first);

    first?.answer("later");
    expect(await life.moment("saved")).toBeNull();
    expect(await explainOne(life.tact, "premium")).toBe(
      "something was shown less than 3d ago",
    );

    await life.pass("3d");
    expect(await life.moment("saved")).toMatchObject({ name: "premium" });
  });

  test("only a good moment opens something, and only after a pause", async () => {
    const { life } = await createLife();

    life.tact.moment("saved");
    await life.pass("3d");
    expect(life.now()).toBeNull();

    life.tact.moment("saved");
    await life.pass("900ms");
    life.tact.moment("saved");
    await life.pass("900ms");
    expect(life.now()).toBeNull();

    await life.pass("100ms");
    expect(life.now()).toMatchObject({ name: "notifications" });
  });

  test("what is urgent waits neither for the gap nor for somebody new, and takes nobody's place", async () => {
    const { life, world } = await createLife({ latest: "2.5" });
    const first = await life.moment("opened");

    expect(first).toMatchObject({ name: "update", about: "2.5" });

    first?.answer("later");
    world.latest = null;
    await life.pass("3d");

    const second = await life.moment("saved");

    expect(second).toMatchObject({ name: "notifications" });

    world.latest = "2.6";
    await life.moment("saved");
    expect(life.now()).toBe(second);

    second?.answer("no");
    expect(await life.moment("saved")).toMatchObject({ name: "update" });
  });
});

test("one that makes no sense now makes room for the next one", async () => {
  const { tact, draw, say, errors } = createPhone({
    moments: ["saved"],
    asks: { premium: { when: () => false }, survey: {} },
    grace: "0m",
  });

  draw();
  await tact.start();
  expect(await say("saved")).toMatchObject({ name: "survey" });
  expect(errors).toEqual([]);
});

describe("quiet", () => {
  test("two calls are over when both are, and an end opens nothing", async () => {
    const { life } = await createLife();

    await life.pass("1d");

    const endOne = life.tact.quiet("call");
    const endOther = life.tact.quiet("call");

    expect(await life.moment("saved")).toBeNull();
    expect(await explainOne(life.tact, "notifications")).toBe("quiet: call");

    endOne();
    endOne();
    expect(await life.moment("saved")).toBeNull();

    endOther();
    await life.pass("1h");
    expect(life.now()).toBeNull();
    expect(await life.moment("saved")).toMatchObject({ name: "notifications" });
  });

  test("the reasons are told once each", async () => {
    const { life } = await createLife();

    await life.pass("1d");
    await life.moment("streak");
    life.tact.quiet("call");
    life.tact.quiet("call");
    life.tact.quiet("game");
    await life.moment("saved");

    expect(await life.tact.explain()).toMatchObject({
      notifications: {
        status: "waits",
        rule: "quiet",
        why: "quiet: call, game",
        until: null,
      },
    });
  });

  test("after a crash it stays quiet, also when the app comes back, and a short one does not end a long one", async () => {
    const { life } = await createLife({ latest: "2.5" });

    await life.pass("1d");

    const end = life.day() * DAY;

    life.tact.quiet("crash", "1d");
    life.tact.quiet("crash", "1m");
    await life.reopen();
    expect(await life.moment("saved")).toBeNull();

    const { update } = await life.tact.explain();

    expect(update).toMatchObject({ rule: "quiet", why: "quiet: crash" });
    expect(end).toBe(2 * DAY);

    await life.pass("1d");
    expect(await life.moment("saved")).toMatchObject({ name: "update" });
  });

  test("a call that begins during the pause wins", async () => {
    const { life } = await createLife();

    await life.pass("1d");
    life.tact.moment("saved");

    const end = life.tact.quiet("call");

    await life.pass("1m");
    end();
    expect(life.now()).toBeNull();
    expect(await explainOne(life.tact, "notifications")).toBe("ready");
  });

  test("a dialog that closes just after the good moment begins the calm anew", async () => {
    const { tact, pass, draw } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
    });

    draw();
    await tact.start();

    const end = tact.quiet("dialog");

    tact.moment("saved");
    await pass(900);
    end();
    await pass(900);
    expect(tact.now()).toBeNull();
    await pass(100);
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("a dialog that comes and goes during the pause takes the moment with it", async () => {
    const { tact, pass, draw, say } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
    });

    draw();
    await tact.start();
    tact.moment("saved");
    await pass(100);
    tact.quiet("dialog")();
    await pass(HOUR);
    expect(tact.now()).toBeNull();
    expect(await say("saved")).toMatchObject({ name: "premium" });
  });

  test("a popup that is answered just after the good moment begins the calm anew", async () => {
    const { tact, pass, draw } = createPhone({
      moments: ["saved"],
      asks: {
        premium: {},
        update: { about: () => "2.5", isUrgent: true },
      },
      grace: "0m",
    });

    draw();
    await tact.start();
    tact.show("premium");
    tact.moment("saved");
    await pass(900);
    tact.now()?.answer("later");
    await pass(900);
    expect(tact.now()).toBeNull();
    await pass(100);
    expect(tact.now()).toMatchObject({ name: "update" });
  });

  test("a call goes on when somebody signs out and in again", async () => {
    const { tact, say, draw } = createPhone({
      moments: ["saved"],
      asks: { premium: {} },
      grace: "0m",
    });

    draw();
    await tact.start("ada");

    const end = tact.quiet("call");

    await tact.dispose();
    await tact.start("ada");
    expect(await say("saved")).toBeNull();

    end();
    expect(await say("saved")).toMatchObject({ name: "premium" });
  });
});

describe("quiet for a time, and somebody signs in", () => {
  const createTrouble = async () => {
    const phone = createPhone({
      moments: ["saved"],
      asks: { survey: {} },
      grace: "0m",
    });

    phone.draw();
    await phone.tact.start();

    return phone;
  };

  test("whoever just saw an error is in no mood, whoever they are now", async () => {
    const { tact, say, pass } = await createTrouble();

    tact.quiet("error", "2h");
    await pass(HOUR);
    await tact.start("ada");
    expect(await say("saved")).toBeNull();
    expect(await explainOne(tact, "survey")).toBe("quiet: error");

    await tact.start("ben");
    expect(await say("saved")).toBeNull();

    // An hour of it had gone by.
    await pass(HOUR);
    expect(await say("saved")).toMatchObject({ name: "survey" });
  });

  test("a short one after a long one does not end it", async () => {
    const { tact, pass, say } = await createTrouble();

    tact.quiet("error", "2h");
    tact.quiet("error", "1m");
    await pass(HOUR);
    await tact.start("ada");
    expect(await say("saved")).toBeNull();

    // The first account takes over the file of the guest. The second one has only what goes along.
    await tact.start("ben");
    expect(await say("saved")).toBeNull();
  });

  test("a clock that goes back does not make it longer", async () => {
    const { tact, set, now, pass, say } = await createTrouble();

    tact.quiet("error", "1h");
    set(now() - 30 * DAY);
    await tact.start("ada");
    await pass(HOUR);
    expect(await say("saved")).toMatchObject({ name: "survey" });
  });

  test("one that is over holds nobody back who signs in after it", async () => {
    const { tact, pass, say } = await createTrouble();

    tact.quiet("error", "1h");
    await pass(2 * HOUR);
    await tact.start("ada");
    expect(await say("saved")).toMatchObject({ name: "survey" });
  });

  test("a deleted account takes it along", async () => {
    const { tact, say } = await createTrouble();

    tact.quiet("error", "1h");
    await tact.forget();
    await tact.start("ada");
    expect(await say("saved")).toMatchObject({ name: "survey" });
  });
});

describe("a phone that slept", () => {
  const createSleeper = async (when: () => boolean | Promise<boolean>) => {
    const phone = createPhone({
      moments: ["saved"],
      asks: { premium: { when }, survey: {} },
      grace: "0m",
    });

    phone.draw();
    await phone.tact.start();

    return phone;
  };

  test("the pause that ends hours later opens nothing, and the next moment does", async () => {
    const { tact, set, now, pass, say } = await createSleeper(() => true);

    tact.moment("saved");
    set(now() + 3 * HOUR);
    await pass(0);
    expect(tact.now()).toBeNull();
    expect(await explainOne(tact, "premium")).toBe("ready");
    expect(await say("saved")).toMatchObject({ name: "premium" });
  });

  test.each([true, false])(
    "a `when` that answers %s hours later opens nothing, also nothing else",
    async (isSensible) => {
      let say = (_: { isSensible: boolean }) => {};

      const phone = await createSleeper(
        () =>
          new Promise((resolve) => {
            say = ({ isSensible }) => {
              resolve(isSensible);
            };
          }),
      );

      await phone.say("saved");
      phone.set(phone.now() + 3 * HOUR);
      say({ isSensible });
      await phone.idle();
      expect(phone.tact.now()).toBeNull();
      expect(phone.events).toEqual([]);
      expect(phone.all.get("tact")).toContain('"asks":{}');
    },
  );
});
