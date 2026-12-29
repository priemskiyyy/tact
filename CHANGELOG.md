# Changelog

## @priemskiyyy/tact 0.2.0 - 2026-12-30

- A `pause` of 25 days or more is refused. No timer can wait that long, so it fired at once and the popup came in the middle of what somebody did. `gap`, `grace`, `every` and the time of `quiet` may be as long as before.
- Tact reads a duration with [Noon](https://github.com/priemskiyyy/noon). Noon is built into the package with its license, so nothing more is installed. Texts such as `"2s"`, `"12h"` and `"7d"` mean what they did, and the messages are the same. Three things differ:
  - A length is in whole milliseconds. `"2.01s"` is 2010 and no longer 2009.9999999999998, `"0.5ms"` is 1, and `"0.4ms"` is 0.
  - More than 9,007,199,254,740,991 milliseconds, about 285,000 years, is no time and is refused. Beyond that a computer cannot count each one.
  - JavaScript that gives a list with a text in it, as in `["2s"]`, is refused. It was read as the text.

## @priemskiyyy/tact-react 0.2.0 - 2026-12-30

- No change of its own. It has the version of the others, and asks for `@priemskiyyy/tact` 0.2.0 or later.

## @priemskiyyy/tact 0.1.0 - 2026-12-28

The first version.

- `new Tact({ moments, asks, storage })` decides which popup may come after a good moment, or none.
- `after`, `when`, `about`, `every`, `times`, `isUrgent` and `run` for one popup, and `gap`, `grace` and `pause` for all of them.
- `moment`, `quiet`, `show`, `answer`, and `explain`, which says why each one does not come.
- `/testing`: `createTestTact` with a month in a moment, `attack` with five people, a year, and how often you release, `stress` with a crowd, and `attackStorage` for a storage of your own.
- A skill for coding agents, `add-a-popup`.

## @priemskiyyy/tact-react 0.1.0 - 2026-12-28

The first version.

- `TactProvider`, `useAsk`, `useTact` and `useQuiet`, for the web and for React Native.
- Nobody is asked while a tab is in the background, or while a phone is locked or shows another app.
