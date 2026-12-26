import { createStepStorage } from "src/laws/createStepStorage.fixture";
import { createPhone, DAY, HOUR, SECOND } from "src/Tact.fixture";
import type { TactEvent } from "src/types/TactEvent";
import { expect, test } from "vitest";

/** Somebody for whom premium is ready. For their twin it makes no sense, and everything else is the same. */
const createApp = async ({ isChosen }: { isChosen: boolean }) => {
  const { all, storage, rest, step, settle } = createStepStorage();
  const world = { isSensible: false };

  const { tact, clock, set, draw, errors, events } = createPhone({
    moments: ["saved"],
    asks: {
      premium: {
        after: { saved: 1 },
        when: () => world.isSensible,
        every: "14d",
        times: 3,
      },
      news: { after: { saved: 99 }, every: "7d" },
    },
    storage,
  });

  const pass = (milliseconds: number) => clock.pass(milliseconds, rest);

  const promises: Promise<void>[] = [];

  /** Nobody waits for it at once, because the storage has to move on first. */
  const goOn = (promise: Promise<void>) => {
    promises.push(promise);
  };

  goOn(tact.start("ada"));
  await settle();
  tact.moment("saved");
  await clock.pass(DAY, settle);
  world.isSensible = isChosen;

  return {
    tact,
    all,
    errors,
    events,
    drawers: [draw()],
    draw,
    pass,
    settle: async () => {
      await settle();
      await Promise.all(promises);
    },
    goOn,
    sleep: () => {
      set(clock.clock.now() + 3 * HOUR);
    },
    step,
  };
};

type App = Awaited<ReturnType<typeof createApp>>;

type Interruption = {
  happen: (app: App) => unknown;
  /** Whether Tact may still open something after it. */
  isFine?: boolean;
};

const INTERRUPTIONS: { [name: string]: Interruption } = {
  "nothing happens": { happen: () => {}, isFine: true },
  "something good happens": {
    happen: ({ tact }) => {
      tact.moment("saved");
    },
    isFine: true,
  },
  "a second goes by": { happen: ({ pass }) => pass(SECOND), isFine: true },
  "the phone sleeps": { happen: ({ sleep }) => sleep() },
  "a call begins": { happen: ({ tact }) => tact.quiet("call") },
  "a call begins and ends": { happen: ({ tact }) => tact.quiet("call")() },
  "an error says not now": { happen: ({ tact }) => tact.quiet("error", "2d") },
  "somebody else signs in": {
    happen: ({ goOn, tact }) => goOn(tact.start("ben")),
  },
  "somebody signs out": { happen: ({ goOn, tact }) => goOn(tact.start()) },
  "the same person signs in": {
    happen: ({ goOn, tact }) => goOn(tact.start("ada")),
    isFine: true,
  },
  "the account is deleted": { happen: ({ goOn, tact }) => goOn(tact.forget()) },
  "the app ends": { happen: ({ goOn, tact }) => goOn(tact.dispose()) },
  "a button opens it": { happen: ({ tact }) => tact.show("premium") },
  "a button opens another one": { happen: ({ tact }) => tact.show("news") },
  "they answer what is open": {
    happen: ({ tact }) => tact.now()?.answer("no"),
    isFine: true,
  },
  "they said no elsewhere": {
    happen: ({ tact }) => tact.answer("premium", "no"),
  },
  "they said later about another one": {
    happen: ({ tact }) => tact.answer("news", "later"),
  },
  // Fine, as long as somebody draws again before anything opens.
  "whoever draws leaves": {
    happen: ({ drawers }) => drawers.pop()?.(),
    isFine: true,
  },
  "whoever draws leaves and comes back": {
    happen: ({ draw, drawers }) => {
      drawers.pop()?.();
      drawers.push(draw());
    },
    isFine: true,
  },
};

/** Enough steps of the storage to read, to write and to take back. */
const STEPS = Array.from({ length: 6 }, (_, step) => step);

/** What happens, and before which step of the storage. */
type Plan = { name: string; step: number }[];

const isByTact = (event: TactEvent) =>
  event.type === "shown" && event.by === "tact";

/** Somebody new begins when the storage gets to them, which may be a second later. So `since` does not count. */
const readKept = (text: string): unknown =>
  JSON.parse(text.replace(/"since":\d+,/, ""));

const live = async (plan: Plan, who: { isChosen: boolean }) => {
  const app = await createApp(who);

  let isFine = true;
  let didComeAtBadTime = false;

  /** Whatever came by itself in `run` came after everything that has happened until now. */
  const watch = async (run: () => unknown) => {
    const count = app.events.length;

    await run();

    if (app.events.slice(count).some(isByTact)) {
      didComeAtBadTime =
        didComeAtBadTime || !isFine || app.drawers.length === 0;
    }
  };

  app.tact.moment("saved");
  await app.pass(SECOND);

  for (const step of STEPS) {
    for (const { name } of plan.filter((one) => one.step === step)) {
      const { happen, isFine: isStillFine = false } = INTERRUPTIONS[name] ?? {
        happen: () => {},
      };

      isFine = isFine && isStillFine;
      await watch(() => happen(app));
    }

    await watch(app.step);
  }

  await watch(app.settle);

  return {
    didComeAtBadTime,
    errors: app.errors,
    events: app.events,
    kept: Object.fromEntries(
      Array.from(app.all, ([key, text]) => [key, readKept(text)]),
    ),
  };
};

const NAMES = Object.keys(INTERRUPTIONS);

/** Any two of them, at any two steps. */
const PLANS = NAMES.flatMap((first) =>
  NAMES.flatMap((second) =>
    STEPS.flatMap((early) =>
      STEPS.slice(early).map((late): Plan => [
        { name: first, step: early },
        { name: second, step: late },
      ]),
    ),
  ),
);

test("whatever happens while a popup is written down, it comes at a good time or leaves no trace", async () => {
  let shown = 0;

  for (const plan of PLANS) {
    const real = await live(plan, { isChosen: true });
    const what = plan.map(({ name, step }) => `${name} at ${step}`).join(", ");

    expect(real.didComeAtBadTime, what).toBe(false);

    if (real.events.some(isByTact)) {
      shown += 1;
    } else {
      expect(real, what).toEqual(await live(plan, { isChosen: false }));
    }
  }

  // Both have to happen often, or this proves nothing.
  expect(shown).toBeGreaterThan(PLANS.length / 10);
  expect(shown).toBeLessThan(PLANS.length / 2);
}, 60_000);
