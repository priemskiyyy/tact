import fc from "fast-check";
import { match } from "ts-pattern";
import { LIVES, SEED } from "src/laws/lives.fixture";
import { createTruth, DEED, readLives } from "src/laws/people.fixture";
import type { Life, Who } from "src/laws/people.fixture";
import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { createTestStorage } from "src/testing/createTestStorage";
import type { Storage } from "src/types/Storage";
import { expect, test } from "vitest";

const VISITS = fc.array(
  fc.record({
    deeds: fc.array(DEED, { minLength: 1, maxLength: 12, size: "max" }),
    /** So many writes and removals are done when the phone kills the app. */
    lands: fc.nat(12),
    /** Whether each deed is over before the next one, or all of them happen at once. */
    isSlow: fc.boolean(),
  }),
  { minLength: 1, maxLength: 5 },
);

const idle = () =>
  new Promise<void>((resolve) => {
    setImmediate(resolve);
  });

const goOn = () => {};

const NOBODY = JSON.stringify({ saved: 0, shown: 0, end: null });

/** Works well until so many changes are done. The next one never comes back, because nobody is there to hear it. */
const createMortalStorage = (
  { getItem, setItem, removeItem }: Storage,
  lands: number,
) => {
  let left = lands;

  const change = (land: () => unknown) => {
    left -= 1;

    if (left < 0) {
      return new Promise<never>(() => {});
    }

    land();

    return undefined;
  };

  return {
    isKilled: () => left < 0,
    kill: () => {
      left = -1;
    },
    storage: {
      getItem,
      setItem: (key: string, value: string) =>
        change(() => setItem(key, value)),
      removeItem: (key: string) => change(() => removeItem(key)),
    },
  };
};

test(
  "an app that is killed between any two writes loses only what was not written yet",
  { timeout: 60_000 + LIVES * 50 },
  async () => {
    let kills = 0;

    await fc.assert(
      fc.asyncProperty(VISITS, async (visits) => {
        const { all, ...kept } = createTestStorage();
        const { clock, pass } = createTestClock();
        const truth = createTruth();

        const visit = async ({
          deeds,
          lands,
          isSlow,
        }: Pick<(typeof visits)[number], "deeds" | "lands" | "isSlow">) => {
          const { storage, isKilled, kill } = createMortalStorage(kept, lands);
          // Whatever was true since the storage had all of it.
          let history = [readLives(all), truth.list()];

          const tact = new Tact({
            moments: ["saved"],
            asks: { update: { about: () => "2.5", every: "1m" } },
            grace: "0m",
            gap: "0m",
            storage,
            clock,
            onEvent: (event) => {
              if (event.type !== "shown" || isKilled()) {
                return;
              }

              // Whoever said no or yes is not asked again, also not after a kill. Only they can open it.
              expect(event.by === "tact" && truth.isOver()).toBe(false);
              truth.see();

              // It was written down first, or a kill would ask them twice.
              if (event.by === "tact") {
                expect(readLives(all)).toContainEqual([
                  truth.now(),
                  truth.find(truth.now()),
                ]);
              }
            },
          });

          tact.subscribe(() => {});
          tact.start(truth.now()).catch(goOn);

          for (const deed of deeds) {
            if (isKilled()) {
              break;
            }

            await match(deed)
              .with({ act: "moment" }, () => {
                tact.moment("saved");
                truth.save();
              })
              .with({ act: "show" }, () => {
                tact.show("update");
              })
              .with({ act: "answer" }, ({ said }) => {
                // Somewhere else they saw it, too.
                if (tact.now() === null) {
                  truth.see();
                }

                tact.answer("update", said);
                truth.say(said);
              })
              .with({ act: "account" }, ({ who }) => {
                tact.start(who).catch(goOn);
                truth.change(who);
              })
              .with({ act: "forget" }, () => {
                tact.forget().catch(goOn);
                truth.forget();
              })
              .with({ act: "pass" }, ({ span }) => pass(span, idle))
              .with({ act: "flush" }, async () => {
                history.push(truth.list());
                tact.flush().catch(goOn);
                await idle();

                if (!isKilled()) {
                  expect(readLives(all)).toEqual(truth.list());
                  history = [];
                }
              })
              .exhaustive();
            history.push(truth.list());

            if (isSlow) {
              await idle();
            }
          }

          await idle();
          history.push(truth.list());

          const found = readLives(all);

          found.forEach(([who, life]) => {
            expect(history.flat()).toContainEqual([who, life]);
          });

          kills += Number(isKilled());
          kill();

          return found;
        };

        for (const one of visits) {
          const found = await visit(one);

          const known = new Map<Who, Life>(
            found.filter(([, life]) => JSON.stringify(life) !== NOBODY),
          );

          const isSomebodyKnown = all.has("tact-signed-in");
          const hasAccount = all.has("tact:ada") || all.has("tact:bob");

          // In the middle of the first sign-in, and signed out already. What the guest does now goes to nobody or to somebody, and both are fine.
          if (!isSomebodyKnown && hasAccount && truth.now() === undefined) {
            return;
          }

          truth.adopt({ known, isSomebodyKnown });
        }

        await visit({
          deeds: [{ act: "flush" }],
          lands: Infinity,
          isSlow: true,
        });
      }),
      { numRuns: LIVES, seed: SEED },
    );

    // A proof that kills nobody proves nothing.
    expect(kills).toBeGreaterThan(LIVES);
  },
);
