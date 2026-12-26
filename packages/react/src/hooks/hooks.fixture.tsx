import { Tact } from "@priemskiyyy/tact";
import type { TactEvent } from "@priemskiyyy/tact";
import { createTestClock, createTestStorage } from "@priemskiyyy/tact/testing";
import { StrictMode } from "react";
import type { PropsWithChildren } from "react";
import { TactProvider } from "src/context/TactProvider";

/**
 * The app that these tests and contracts register: a survey after each good
 * moment, and a premium that only a button opens. Its clock stands still.
 */
export const createShop = () => {
  const { clock, pass } = createTestClock();
  const events: TactEvent[] = [];
  const errors: unknown[] = [];
  const latest: { version: string | null } = { version: null };

  const tact = new Tact({
    moments: ["opened", "saved"],
    asks: {
      update: { about: () => latest.version, isUrgent: true },
      survey: { after: { saved: 1 }, every: "1d" },
      premium: { after: { saved: 99 } },
      rating: { after: { opened: 99 }, run: () => undefined },
    },
    storage: createTestStorage(),
    gap: "0m",
    grace: "0m",
    clock,
    onEvent: (event) => {
      events.push(event);
    },
    onError: (error) => {
      errors.push(error);
    },
  });

  // React does everything twice in here, which finds what forgets to clean up.
  const wrapper = ({ children }: PropsWithChildren) => (
    <StrictMode>
      <TactProvider tact={tact}>{children}</TactProvider>
    </StrictMode>
  );

  /** A good moment, and the calm after it. */
  const save = async () => {
    tact.moment("saved");
    await pass(1_000);
    await tact.flush();
  };

  return { tact, latest, events, errors, wrapper, pass, save };
};
