import { Tact } from "@priemskiyyy/tact";
import type { Drawn } from "@priemskiyyy/tact";
import { createTestStorage } from "@priemskiyyy/tact/testing";

// The one object of an app. TypeScript writes its type down for others, and can only use names that Tact exports.

const latest = { version: "2.5" };

export const storage = createTestStorage();

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    update: {
      about: (): string | null => latest.version,
      every: "3d",
      times: 3,
      isUrgent: true,
    },
    premium: { after: { saved: 2 }, when: () => true, every: "14d", times: 3 },
    rating: { after: { opened: "3 days" }, every: "122d", run: () => {} },
  },
  storage,
  pause: "0ms",
});

export type Name = Drawn<typeof tact.options.asks>;

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: typeof tact;
  }
}
