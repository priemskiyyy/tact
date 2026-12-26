import fc from "fast-check";
import { LIVES, SEED } from "src/laws/lives.fixture";
import { PLANS } from "src/laws/plans.fixture";
import { World } from "src/laws/World.fixture";
import { expect, test } from "vitest";

test(
  "the rules and the diary say the same after every step of a random life",
  { timeout: 60_000 + LIVES * 50 },
  async () => {
    const seen = new Map<string, number>();

    await fc.assert(
      fc.asyncProperty(PLANS, async (plan) => {
        const world = new World(plan);

        await world.live();

        for (const [what, count] of world.seen) {
          seen.set(what, (seen.get(what) ?? 0) + count);
        }
      }),
      { numRuns: LIVES, seed: SEED },
    );

    // A proof in which nothing happens proves nothing.
    for (const what of [
      "shown",
      "said no",
      "said yes",
      "a guest signs in",
      "trouble before a sign-in",
    ]) {
      expect(seen.get(what), what).toBeGreaterThan(LIVES / 50);
    }

    if (process.env["TACT_LIVES"] !== undefined) {
      console.info(
        LIVES,
        "lives, and no difference.",
        Object.fromEntries(seen),
      );
    }
  },
);
