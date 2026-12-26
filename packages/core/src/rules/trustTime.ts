import { EARLIEST } from "src/rules/earliest";

/** A time that cannot be right counts as now: it is later than now, or from a phone that had not found its time yet. */
export const trustTime = (time: number, now: number) => {
  // This one is wrong now, and says nothing about the others.
  if (now < EARLIEST) {
    return time;
  }

  if (time < EARLIEST) {
    return now;
  }

  return Math.min(time, now);
};
