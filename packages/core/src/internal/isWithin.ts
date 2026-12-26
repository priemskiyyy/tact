/** Whether it is not that long ago. A clock that was wrong in between says no, instead of making somebody wait for years. */
export const isWithin = (since: number, span: number, now: number) =>
  now >= since && now < since + span;
