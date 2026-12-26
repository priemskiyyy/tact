import fc from "fast-check";
import { match } from "ts-pattern";
import { DEED } from "src/laws/people.fixture";
import type { Deed } from "src/laws/people.fixture";
import { createTestStorage } from "src/testing/createTestStorage";
import type { Storage } from "src/types/Storage";

type Health =
  "well" | "locked" | "full" | "closed" | "deaf" | "lying" | "slow" | "stuck";

type Step =
  | Deed
  | { act: "storage"; health: Health }
  | { act: "arrive"; which: number }
  | { act: "restart" };

const step: fc.Arbitrary<Step> = fc.oneof(
  { weight: 14, arbitrary: DEED },
  {
    weight: 3,
    arbitrary: fc.record<Step & { act: "storage" }>({
      act: fc.constant("storage"),
      health: fc.constantFrom<Health[]>(
        "well",
        "locked",
        "full",
        "closed",
        "deaf",
        "lying",
        "slow",
        "stuck",
      ),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record<Step & { act: "arrive" }>({
      act: fc.constant("arrive"),
      which: fc.nat(5),
    }),
  },
  { weight: 1, arbitrary: fc.constant<Step>({ act: "restart" }) },
);

/** Whatever it does while it is not well, it may do late and in any order. */
export const createBadStorage = () => {
  const { all, ...inner } = createTestStorage();
  const net: { health: Health } = { health: "well" };
  const late: (() => void)[] = [];

  const wait = <Out>(land: () => Out) =>
    new Promise<Out>((resolve) => {
      late.push(() => {
        resolve(land());
      });
    });

  const change = (land: () => void) =>
    match(net.health)
      .with("well", "locked", land)
      .with("slow", "stuck", () => wait(land))
      .with("full", "closed", (health) => {
        throw new Error(health);
      })
      // As in `try { … } catch {}` around a storage that is full.
      .with("deaf", () => {})
      .with("lying", () => {
        land();
        throw new Error("lying");
      })
      .exhaustive();

  const storage: Storage = {
    getItem: (key) => {
      if (net.health === "locked") {
        throw new Error("locked");
      }

      const read = () => all.get(key) ?? null;

      if (net.health === "stuck") {
        return wait(read);
      }

      return read();
    },
    setItem: (key, value) =>
      change(() => {
        inner.setItem(key, value);
      }),
    removeItem: (key) => {
      const land = () => {
        inner.removeItem(key);
      };

      // There is always room for less.
      if (net.health === "full") {
        land();

        return;
      }

      return change(land);
    },
  };

  return {
    all,
    net,
    storage,
    arrive: (which: number) => {
      const [land] = late.splice(which % Math.max(late.length, 1), 1);

      land?.();
    },
    arriveAll: () => {
      while (late.length > 0) {
        late.shift()?.();
      }
    },
  };
};

export const LIFE = fc.record({
  steps: fc.array(step, { minLength: 1, maxLength: 25, size: "max" }),
  /** Whether each step is over before the next one, or many of them happen at once. */
  isSlow: fc.boolean(),
});
