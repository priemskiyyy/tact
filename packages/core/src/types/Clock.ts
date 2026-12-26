/** The time, for tests. `after` gives back what stops it. */
export type Clock = {
  now: () => number;
  after: (milliseconds: number, run: () => void) => () => void;
};
