import {
  createApp,
  createPhone,
  DAY,
  explainOne,
  HOUR,
  loosen,
  SECOND,
} from "src/Tact.fixture";
import { describe, expect, test } from "vitest";

const createPremium = async () => {
  const phone = createPhone({
    moments: ["saved"],
    asks: { premium: { every: "7d" } },
    grace: "0m",
  });

  await phone.tact.start();

  return phone;
};

type Phone = Awaited<ReturnType<typeof createPremium>>;

describe("who draws it", () => {
  test("where nobody draws, nothing is used up", async () => {
    const { tact, say, draw, events } = await createPremium();

    expect(await say("saved")).toBeNull();
    expect(await tact.explain()).toEqual({
      premium: {
        status: "waits",
        rule: "subscribe",
        why: "nobody draws it",
        until: null,
      },
    });
    expect(events).toEqual([]);

    draw();
    expect(await say("saved")).toMatchObject({ name: "premium" });
    expect(await explainOne(tact, "premium")).toBe("shown");
  });

  test("a screen that comes a few seconds after the good moment is in time, and has its calm first", async () => {
    const { tact, say, draw, pass } = await createPremium();

    await say("saved");
    await pass(10 * SECOND);
    draw();
    await pass(SECOND - 1);
    expect(tact.now()).toBeNull();

    await pass(1);
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("one that comes later opens nothing, until something good happens again", async () => {
    const { tact, say, draw, pass, events } = await createPremium();

    await say("saved");
    await pass(10 * SECOND + 1);
    draw();
    await pass(DAY);
    expect(tact.now()).toBeNull();
    expect(events).toEqual([]);
    expect(await say("saved")).toMatchObject({ name: "premium" });
  });

  test.each<[string, (tact: Phone["tact"]) => unknown]>([
    ["another account", (tact) => tact.start("bob")],
    ["a deleted account", (tact) => tact.forget()],
    ["another start", (tact) => tact.dispose().then(() => tact.start())],
    ["a call", (tact) => tact.quiet("call")()],
    ["a popup behind a button", (tact) => tact.answer("premium", "later")],
  ])("%s in between takes the moment with it", async (_, interrupt) => {
    const { tact, say, draw, pass } = await createPremium();

    await say("saved");
    await interrupt(tact);
    draw();
    await pass(5 * SECOND);
    expect(tact.now()).toBeNull();
  });

  test("whoever draws may leave and come back at once, and whoever is gone said later", async () => {
    const { tact, say, draw, pass } = await createPremium();
    const leave = draw();

    await say("saved");
    leave();

    const leaveAgain = draw();

    await pass(5 * SECOND);
    expect(tact.now()).toMatchObject({ name: "premium" });

    leaveAgain();
    expect(tact.now()).toMatchObject({ name: "premium" });
    await pass(0);
    expect(tact.now()).toBeNull();
    expect(await explainOne(tact, "premium")).toBe(
      "it was asked less than 7d ago",
    );
  });

  test("while it is hidden nothing comes by itself, and what is open stays", async () => {
    const { tact, say, pass, events } = await createPremium();
    const screen = { isHidden: true };

    tact.subscribe(() => {}, { isHidden: () => screen.isHidden });
    expect(await say("saved")).toBeNull();
    expect(await explainOne(tact, "premium")).toBe("nobody draws it");
    expect(events).toEqual([]);

    screen.isHidden = false;
    expect(await say("saved")).toMatchObject({ name: "premium" });

    screen.isHidden = true;
    await pass(DAY);
    expect(tact.now()).toMatchObject({ name: "premium" });

    // The button is on another part of the screen, and what it opens is there when the rest is.
    tact.now()?.answer("later");
    tact.show("premium");
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("a good moment waits for a screen that is hidden, and then for the calm", async () => {
    const { tact, say, pass, idle } = await createPremium();
    const screen = { isHidden: true };

    tact.subscribe(() => {}, { isHidden: () => screen.isHidden });
    await say("saved");
    await pass(4 * SECOND);
    screen.isHidden = false;

    // Nobody says that it is back. So Tact looks each second, and waits for the calm after that.
    await pass(SECOND);
    await idle();
    expect(tact.now()).toBeNull();
    await pass(SECOND);
    await idle();
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("a screen that is hidden for too long uses nothing up, and nothing goes on looking", async () => {
    const { tact, say, pass, idle, events } = await createPremium();
    const screen = { isHidden: true, looks: 0 };

    tact.subscribe(() => {}, {
      isHidden: () => {
        screen.looks += 1;

        return screen.isHidden;
      },
    });
    await say("saved");
    await pass(HOUR);

    const { looks } = screen;

    expect(looks).toBeLessThan(15);
    await pass(DAY);
    expect(screen.looks).toBe(looks);

    screen.isHidden = false;
    await pass(HOUR);
    await idle();
    expect(events).toEqual([]);
    expect(await say("saved")).toMatchObject({ name: "premium" });
  });

  test.each(["hidden", "gone"])(
    "a screen that is %s while `when` is asked uses nothing up, for a popup and for a rating",
    async (what) => {
      for (const more of [{}, { run: () => {} }]) {
        const screen = { isHidden: false };

        let answer = (_: boolean) => {};

        const { tact, say, idle, events, all } = createPhone({
          moments: ["saved"],
          asks: {
            premium: {
              when: () =>
                new Promise<boolean>((resolve) => {
                  answer = resolve;
                }),
              ...more,
            },
          },
          grace: "0m",
        });

        const leave = tact.subscribe(() => {}, {
          isHidden: () => screen.isHidden,
        });

        await tact.start();
        await say("saved");

        if (what === "hidden") {
          screen.isHidden = true;
        } else {
          leave();
        }

        answer(true);
        await idle();
        expect(tact.now()).toBeNull();
        expect(events).toEqual([]);
        expect(all.get("tact")).toContain('"asks":{}');
      }
    },
  );

  test("whoever leaves does not close what somebody else has, also when that is hidden", async () => {
    const { tact, draw, pass } = await createPremium();
    const leave = draw();

    tact.subscribe(() => {}, { isHidden: () => true });
    tact.show("premium");
    leave();
    await pass(0);
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("one that cannot say whether it is hidden is hidden, and `show` does not break", async () => {
    const { tact, errors, pass } = await createPremium();

    tact.subscribe(() => {}, {
      isHidden: () => {
        throw new Error("no such page");
      },
    });

    tact.moment("saved");
    await pass(SECOND);
    expect(tact.now()).toBeNull();
    expect(await explainOne(tact, "premium")).toBe("nobody draws it");

    tact.show("premium");
    expect(tact.now()).toMatchObject({ name: "premium" });
    expect(errors).toContain("Error: no such page");
  });

  test("one that is hidden is no crowd", async () => {
    const { tact, draw, errors } = await createPremium();

    draw();
    tact.subscribe(() => {}, { isHidden: () => true });
    tact.show("premium");
    expect(errors).toEqual([]);
  });

  test("the same listener twice is two, and one that leaves takes only itself", async () => {
    const { tact, say } = await createPremium();

    let calls = 0;

    const listener = () => {
      calls += 1;
    };

    const leave = tact.subscribe(listener);

    tact.subscribe(listener);
    leave();
    leave();
    await say("saved");
    expect(calls).toBe(1);
  });

  test("two that draw are told once, because the popup is there twice", async () => {
    const { tact, draw, errors } = await createPremium();

    draw();
    draw();
    tact.show("premium");
    tact.now()?.answer("later");
    tact.show("premium");
    expect(errors).toEqual([
      'Error: Tact: 2 components draw, so "premium" is there more than once. Call useAsk in one.',
    ]);
  });

  test("a listener that breaks does not keep the others from hearing", async () => {
    const { tact, say, errors, events } = await createPremium();
    const seen: unknown[] = [];

    tact.subscribe(() => {
      throw new Error("listener");
    });
    tact.subscribe(() => {
      seen.push(tact.now()?.name);
    });

    const premium = await say("saved");

    premium?.answer("no");
    expect(seen).toEqual(["premium", undefined]);
    expect(errors).toContain("Error: listener");
    expect(events).toEqual([
      { type: "shown", ask: "premium", by: "tact" },
      { type: "answered", ask: "premium", answer: "no" },
    ]);
    expect(await explainOne(tact, "premium")).toBe("the answer was no");
  });

  test("what happened is told and written before the listeners hear, because one of them may answer at once", async () => {
    const { tact, say, events, all } = await createPremium();

    tact.subscribe(() => {
      tact.now()?.answer("later");
    });

    await say("saved");
    expect(events.map(({ type }) => type)).toEqual(["shown", "answered"]);
    expect(all.get("tact")).toContain('"times":1,"end":"later"');
  });

  test("methods work without their Tact", async () => {
    const { tact, draw } = await createPremium();
    const { show, now, answer, explain, quiet, moment, subscribe } = tact;

    draw();
    subscribe(() => {})();
    moment("saved");
    quiet("call")();
    show("premium");
    expect(now()).toMatchObject({ name: "premium" });

    answer("premium", "no");
    expect(await explain()).toMatchObject({ premium: { status: "over" } });
  });
});

describe("what the system shows", () => {
  test("no component hears of the rating of a store, and it runs", async () => {
    let runs = 0;

    const { tact, pass, events, draw } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          every: "122d",
          run: () => {
            runs += 1;
          },
        },
      },
    });

    draw();
    await tact.start();

    for (let day = 0; day < 366; day += 1) {
      tact.moment("streak");
      await pass(DAY);
    }

    expect(runs).toBe(3);
    expect(tact.now()).toBeNull();
    expect(events[0]).toEqual({ type: "shown", ask: "rating", by: "tact" });
  });

  test("it comes only where a popup may appear", async () => {
    let runs = 0;

    const { tact, say, draw } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          run: () => {
            runs += 1;
          },
        },
      },
      grace: "0m",
    });

    await tact.start();
    await say("streak");
    expect(runs).toBe(0);
    expect(await explainOne(tact, "rating")).toBe("nobody draws it");

    draw();
    await say("streak");
    expect(runs).toBe(1);
  });

  test("a card that could not come uses nothing up, and is left alone for an hour", async () => {
    const store = { isReady: false, runs: 0 };

    const { tact, say, draw, errors, events, all, pass, now } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          every: "122d",
          run: async () => {
            store.runs += 1;

            if (!store.isReady) {
              throw new Error("no window");
            }
          },
        },
        news: {},
      },
      grace: "0m",
      gap: "0m",
    });

    draw();
    await tact.start();
    await say("streak");
    expect({ events, errors }).toEqual({
      events: [],
      errors: ["Error: no window"],
    });
    expect(all.get("tact")).toContain('"asks":{}');
    expect(await tact.explain()).toMatchObject({
      rating: {
        status: "waits",
        rule: "every",
        why: "it broke less than 1h ago",
        until: new Date(now() + HOUR),
      },
    });

    // Whoever comes after it does not wait for it.
    store.isReady = true;
    expect(await say("streak")).toMatchObject({ name: "news" });
    tact.now()?.answer("later");
    expect(store.runs).toBe(1);

    await pass(HOUR);
    await say("streak");
    expect(store.runs).toBe(2);
    expect(events.at(-1)).toEqual({ type: "shown", ask: "rating", by: "tact" });
    expect(await explainOne(tact, "rating")).toBe(
      "it was asked less than 122d ago",
    );
  });

  test("another start tries it again at once", async () => {
    let runs = 0;

    const { tact, say, draw } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          run: () => {
            runs += 1;
            throw new Error("no window");
          },
        },
      },
      grace: "0m",
    });

    draw();
    await tact.start();
    await say("streak");
    await say("streak");
    expect(runs).toBe(1);

    await tact.dispose();
    await tact.start();
    await say("streak");
    expect(runs).toBe(2);
  });

  test("while its card is there nothing else comes, and nobody waits for ever", async () => {
    let finish = () => {};

    const { tact, say, draw, pass } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          every: "122d",
          run: () =>
            new Promise<void>((resolve) => {
              finish = resolve;
            }),
        },
        update: { about: () => "2.5", isUrgent: true, every: "1d" },
      },
      grace: "0m",
    });

    draw();
    await tact.start();
    expect(await say("streak")).toBeNull();
    expect(await say("streak")).toBeNull();

    // A store is done at once, and its card is still there.
    finish();
    expect(await say("streak")).toBeNull();
    await pass(8_000);
    expect(await say("streak")).toMatchObject({ name: "update" });

    tact.now()?.answer("later");
    await pass(122 * DAY);
    await say("streak");
    await pass(9_000);
    expect(tact.now()).toBeNull();

    await pass(1_000);
    expect(await say("streak")).toMatchObject({ name: "update" });
  });

  test.each(["another account", "another start"])(
    "%s does not take the place of its card",
    async (what) => {
      let isThere = false;

      const { tact, say, draw, pass } = createPhone({
        moments: ["streak"],
        asks: {
          rating: {
            when: () => !isThere,
            run: () => {
              isThere = true;
            },
          },
          update: { about: () => "2.5", isUrgent: true, every: "1d" },
        },
        grace: "0m",
      });

      draw();
      await tact.start();
      await tact.start("ada");
      expect(await say("streak")).toBeNull();
      expect(isThere).toBe(true);

      if (what === "another start") {
        await tact.dispose();
      }

      await tact.start("bob");
      expect(await say("streak")).toBeNull();
      await pass(9 * SECOND);
      expect(await say("streak")).toMatchObject({ name: "update" });
    },
  );

  test("one that breaks after twelve seconds is told too, and uses nothing up", async () => {
    const { tact, say, draw, pass, clock, events, errors, all } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          every: "122d",
          run: () =>
            new Promise((_, reject) => {
              clock.clock.after(12 * SECOND, () => {
                reject(new Error("no window"));
              });
            }),
        },
        news: {},
      },
      grace: "0m",
      gap: "0m",
    });

    draw();
    await tact.start();
    await say("streak");
    await pass(10 * SECOND);
    expect(await say("streak")).toMatchObject({ name: "news" });

    await pass(SECOND);
    expect(errors).toEqual(["Error: no window"]);
    expect(events).toEqual([{ type: "shown", ask: "news", by: "tact" }]);
    expect(all.get("tact")).not.toContain("rating");
    // The place is not its own any more.
    expect(tact.now()).toMatchObject({ name: "news" });
  });

  test("what broke while the clock was in 2030 is not left alone until 2030", async () => {
    let runs = 0;

    const { tact, say, draw, set, now } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          run: () => {
            runs += 1;
            throw new Error("no window");
          },
        },
      },
      grace: "0m",
    });

    draw();
    await tact.start();

    const right = now();

    set(new Date(2030, 0, 1).getTime());
    await say("streak");
    set(right + DAY);
    await say("streak");
    expect(runs).toBe(2);
  });

  test("a button may take the place of the card", async () => {
    let finish = () => {};

    const { tact, say, draw, idle, pass } = createPhone({
      moments: ["streak"],
      asks: {
        rating: {
          run: () =>
            new Promise<void>((resolve) => {
              finish = resolve;
            }),
        },
        premium: { after: { streak: 9 } },
      },
      grace: "0m",
    });

    draw();
    await tact.start();
    await say("streak");
    tact.show("premium");
    finish();
    await idle();
    expect(tact.now()).toMatchObject({ name: "premium" });

    // The card was gone, so its end is not the end of this one.
    await pass(DAY);
    expect(tact.now()).toMatchObject({ name: "premium" });
  });

  test("it is no thing for a button", async () => {
    const { tact } = createApp();
    const errors: unknown[] = [];

    const phone = createPhone({
      ...tact.options,
      onError: (error) => {
        errors.push(String(error));
      },
    });

    phone.draw();
    await phone.tact.start();
    loosen(phone.tact).show("rating");
    expect(phone.tact.now()).toBeNull();
    expect(errors).toEqual([
      'Error: Tact: "rating" is shown by the system, and by no button.',
    ]);
  });
});
