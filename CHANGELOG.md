# Changelog

## Unreleased

- A `pause` of 25 days or more is refused. No timer can wait that long, so it fired at once and the popup came in the middle of what somebody did. `gap`, `grace`, `every` and the time of `quiet` may be as long as before.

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
