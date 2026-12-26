import { Tact } from "@priemskiyyy/tact";
import type { Storage } from "@priemskiyyy/tact";
import * as StoreReview from "expo-store-review";

type TactOptions = { storage: Storage; write: (line: string) => void };

/** The rules of an app for quotes. Real apps wait for days. Here it is seconds, so that you can watch. */
export const createTact = ({ storage, write }: TactOptions) =>
  new Tact({
    moments: ["opened", "saved"],
    asks: {
      notifications: { after: { saved: 1 }, every: "1m", times: 3 },
      premium: { after: { saved: 3 }, every: "1m", times: 3 },
      rating: {
        after: { saved: 5 },
        // An app of TestFlight has no card, and a phone without one should not use up a time.
        when: StoreReview.isAvailableAsync,
        every: "122d",
        run: StoreReview.requestReview,
      },
    },
    storage,
    grace: "10s",
    gap: "20s",
    onEvent: (event) => {
      write(JSON.stringify(event));
    },
    onError: (error) => {
      write(String(error));
    },
  });

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: ReturnType<typeof createTact>;
  }
}
