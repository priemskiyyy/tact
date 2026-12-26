import fc from "fast-check";
import { match } from "ts-pattern";
import { createBadStorage, LIFE } from "src/laws/late.fixture";
import { LIVES, SEED } from "src/laws/lives.fixture";
import { createTruth, EVERYBODY, readLives } from "src/laws/people.fixture";
import { Tact } from "src/Tact";
import { createTestClock } from "src/testing/createTestClock";
import { expect, test } from "vitest";

const SECOND = 1_000;
const SAVED = /^saved: (\d+) of/;

test(
  "nothing is lost and nothing counts twice, whatever the storage does and whoever is there",
  { timeout: 60_000 + LIVES * 50 },
  async () => {
    await fc.assert(
      fc.asyncProperty(LIFE, async ({ steps, isSlow }) => {
        const { all, net, storage, arrive, arriveAll } = createBadStorage();
        const { clock, pass } = createTestClock();
        const truth = createTruth();
        const errors: string[] = [];

        const open = () => {
          const app = new Tact({
            moments: ["saved"],
            asks: {
              premium: { after: { saved: 1_000 } },
              // It comes as often as it may, also when nothing can be written.
              update: {
                about: () => "2.5",
                isUrgent: true,
                every: "1m",
              },
            },
            grace: "0m",
            gap: "0m",
            storage,
            clock,
            onError: (error) => {
              errors.push(String(error));
            },
            onEvent: (event) => {
              if (event.type === "shown") {
                // Whoever said no or yes is not asked again. Only they can open it.
                expect(event.by === "tact" && truth.isOver()).toBe(false);
                truth.see();
              }
            },
          });

          app.subscribe(() => {});

          return app;
        };

        // Nothing waits for `flush`, because that waits for the storage.
        const idle = () =>
          new Promise<void>((resolve) => {
            setImmediate(resolve);
          });

        const goOn = () => {};

        let tact = open();

        /** It works again, and whatever was on its way is there. Then the storage has the truth, also about whoever is not here now. */
        const settle = async () => {
          net.health = "well";
          arriveAll();
          await pass(20 * SECOND, idle);
          arriveAll();
          await tact.flush();
          expect(readLives(all)).toEqual(truth.list());
        };

        tact.start().catch(goOn);

        for (const one of steps) {
          await match(one)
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
            .with({ act: "storage" }, ({ health }) => {
              net.health = health;
            })
            .with({ act: "pass" }, ({ span }) => pass(span, idle))
            .with({ act: "arrive" }, ({ which }) => {
              arrive(which);
            })
            .with({ act: "flush" }, () => {
              tact.flush().catch(goOn);
            })
            .with({ act: "restart" }, async () => {
              await settle();
              await tact.dispose();
              tact = open();
              tact.start(truth.now()).catch(goOn);
            })
            .exhaustive();

          if (isSlow) {
            await idle();
          }
        }

        await settle();

        for (const who of EVERYBODY) {
          await tact.start(who);
          truth.change(who);

          const { premium } = await tact.explain();
          const why = "why" in premium ? premium.why : "";

          expect([who, Number(SAVED.exec(why)?.[1])]).toEqual([
            who,
            truth.find(who).saved,
          ]);
        }

        await settle();
        expect(
          errors.filter(
            (error) => !/locked|full|closed|lying|10s|keeps what/.test(error),
          ),
        ).toEqual([]);
      }),
      { numRuns: LIVES, seed: SEED },
    );
  },
);
