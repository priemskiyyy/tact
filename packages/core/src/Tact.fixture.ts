import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { createTestStorage } from "src/testing/createTestStorage";
import { createTestTact } from "src/testing/createTestTact";
import type { Answer } from "src/types/Answer";
import type { Asks } from "src/types/Asks";
import type { Options } from "src/types/Options";
import type { Storage } from "src/types/Storage";
import type { TactEvent } from "src/types/TactEvent";
import type { Verdict } from "src/types/Verdict";

export const SECOND = 1_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

type World = { hasPremium: boolean; latest: string | null; canAsk: boolean };

/** An app with five popups. `world` is what is so outside of Tact. */
export const createApp = (changes: Partial<World> = {}) => {
  const world: World = {
    hasPremium: false,
    latest: null,
    canAsk: true,
    ...changes,
  };

  const tact = new Tact({
    moments: ["opened", "saved", "streak"],
    storage: createTestStorage(),
    asks: {
      update: {
        about: () => world.latest,
        every: "3d",
        times: 3,
        isUrgent: true,
      },
      notifications: {
        after: { saved: 1 },
        when: () => world.canAsk,
        every: "7d",
        times: 3,
      },
      premium: {
        after: { saved: 5 },
        when: () => !world.hasPremium,
        every: "14d",
        times: 3,
      },
      rating: {
        after: { opened: "3 days", streak: 1 },
        every: "122d",
        run: () => {},
      },
      survey: { after: { saved: 20 } },
    },
  });

  return { tact, world };
};

/** The app in the test kit. */
export const createLife = async (changes: Partial<World> = {}) => {
  const { tact, world } = createApp(changes);

  return { life: await createTestTact(tact), world };
};

export const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** A storage as on a phone: everything takes a moment. `onceWritten` runs in the middle of the next write that has this text in it. */
export const createSlowStorage = () => {
  const { all } = createTestStorage();

  let watched = { text: "", run: () => {} };
  let pending = 0;

  const wait = async () => {
    pending += 1;
    await sleep(1);
    pending -= 1;
  };

  /** Until nothing is on its way any more, also nothing that began meanwhile. */
  const settle = async () => {
    await sleep(0);

    while (pending > 0) {
      await sleep(1);
    }
  };

  const storage: Storage = {
    getItem: async (key) => {
      await wait();

      return all.get(key);
    },
    setItem: async (key, value) => {
      all.set(key, value);

      const { text, run } = watched;

      if (text !== "" && value.includes(text)) {
        watched = { text: "", run: () => {} };
        run();
      }

      await wait();
    },
    removeItem: async (key) => {
      await wait();
      all.delete(key);
    },
  };

  return {
    storage,
    all,
    settle,
    onceWritten: (text: string, run: () => void) => {
      watched = { text, run };
    },
  };
};

/** A storage of which a part breaks: whatever is in `broken` throws. */
export const createFlaky = () => {
  const { all, ...storage } = createTestStorage();
  const broken = new Set<"get" | "set" | "remove">();

  const check = (what: "get" | "set" | "remove") => {
    if (broken.has(what)) {
      throw new Error(what);
    }
  };

  return {
    all,
    broken,
    storage: {
      getItem: (key: string) => {
        check("get");

        return storage.getItem(key);
      },
      setItem: (key: string, value: string) => {
        check("set");
        storage.setItem(key, value);
      },
      removeItem: (key: string) => {
        check("remove");
        storage.removeItem(key);
      },
    },
  };
};

/** A storage behind a network. While `isSlow`, what is written arrives when the test calls `arrive`. */
export const createServer = () => {
  const { all, ...storage } = createTestStorage();
  const net = { isSlow: false };
  const late: (() => void)[] = [];

  const change = (work: () => void) =>
    new Promise<void>((resolve) => {
      const land = () => {
        work();
        resolve();
      };

      if (net.isSlow) {
        late.push(land);

        return;
      }

      land();
    });

  return {
    all,
    net,
    /** So many of those that are late arrive now, the oldest first. */
    arrive: async (count = late.length) => {
      for (const land of late.splice(0, count)) {
        land();
      }

      await sleep(0);
    },
    storage: {
      ...storage,
      setItem: (key: string, value: string) =>
        change(() => {
          storage.setItem(key, value);
        }),
      removeItem: (key: string) =>
        change(() => {
          storage.removeItem(key);
        }),
    },
  };
};

/** Whose text is in the storage. Next to them it says only that somebody signed in. */
export const listAccounts = (all: Map<string, string>) =>
  [...all.keys()].filter((key) => key !== "tact-signed-in").sort();

type PhoneOptions<Moment extends string, All> = Partial<Options<Moment, All>> &
  Pick<Options<Moment, All>, "moments" | "asks">;

/** A Tact over a clock that stands still, and nothing between it and the test. */
export const createPhone = <
  const Moment extends string,
  const All extends Asks<NoInfer<Moment>>,
>(
  options: PhoneOptions<Moment, All>,
) => {
  const time = createTestClock();
  const all = createTestStorage();
  const errors: string[] = [];
  const events: TactEvent[] = [];

  const tact = new Tact<Moment, All>({
    storage: all,
    clock: time.clock,
    onError: (error) => {
      errors.push(String(error));
    },
    onEvent: (event) => {
      events.push(event);
    },
    ...options,
  });

  const idle = async () => {
    await sleep(0);
    await tact.flush();
    await sleep(0);
  };

  const draw = () => tact.subscribe(() => {});

  return {
    tact,
    clock: time,
    all: all.all,
    errors,
    events,
    idle,
    draw,
    now: time.clock.now,
    set: time.set,
    pass: (milliseconds: number) => time.pass(milliseconds, idle),
    /** A good moment, and the pause after it. */
    say: async (...moments: Moment[]) => {
      for (const moment of moments) {
        tact.moment(moment);
      }

      await time.pass(SECOND, idle);

      return tact.now();
    },
  };
};

type Loose = {
  moment(name: string): void;
  show(name: string): void;
  answer(name: string, said: Answer): void;
};

/** Tact as JavaScript sees it, with names that nobody checked. */
export const loosen = (tact: Loose) => tact;

/** The sentence of a verdict, or `ready` and `shown`. */
export const explainOne = async <Name extends string>(
  tact: { explain: () => Promise<{ [One in Name]: Verdict }> },
  name: Name,
) => {
  const all = await tact.explain();
  const verdict: Verdict = all[name];

  if ("why" in verdict) {
    return verdict.why;
  }

  return verdict.status;
};
