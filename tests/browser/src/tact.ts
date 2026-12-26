import { Tact } from "@priemskiyyy/tact";

/** What the app did, and how often React had something to do. For the tests. */
export const seen = { events: new Array<string>(), asks: 0, page: 0 };

/** The shop that all of these tests visit. */
export const tact = new Tact({
  moments: ["saved"],
  asks: {
    news: { after: { saved: 1 }, every: "2h" },
    premium: { after: { saved: 2 }, every: "2h" },
  },
  // A server renders this file too, and it has no `localStorage`. Nobody reads it there.
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => {
      localStorage.setItem(key, value);
    },
    removeItem: (key) => {
      localStorage.removeItem(key);
    },
  },
  grace: "0m",
  gap: "1h",
  pause: "30ms",
  onEvent: ({ type, ask }) => {
    seen.events.push(`${type} ${ask}`);
  },
  onError: (error) => {
    seen.events.push(String(error));
  },
});

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: typeof tact;
  }
}
