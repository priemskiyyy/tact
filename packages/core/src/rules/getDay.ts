const toText = (part: number, length: number) =>
  `${part}`.padStart(length, "0");

/** The day on the calendar of whoever holds the phone, so that a later one is a greater text. Without `Intl`, because Hermes has only a part of it. */
export const getDay = (now: number) => {
  const date = new Date(now);

  return [
    toText(date.getFullYear(), 4),
    toText(date.getMonth() + 1, 2),
    toText(date.getDate(), 2),
  ].join("-");
};
