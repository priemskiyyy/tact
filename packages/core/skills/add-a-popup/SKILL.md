---
name: add-a-popup
description: "Use when an app with `@priemskiyyy/tact` should show something that nobody asked for: an update, a request for notifications, a paywall, a rating, a survey, news. Also when a dialog opens from a `useEffect` or a guard, when two popups open at once, or when one comes too often, too early or never. Not for a dialog that opens because somebody pressed something, and not for a screen that nobody may close."
metadata:
  purpose: "Teach that every popup is an ask in one list, how to write its rules, where to draw it, and how to test that nobody is annoyed."
  type: core
  library: "@priemskiyyy/tact"
  library_version: "0.2.0"
sources:
  - src/types/Ask.ts
  - src/types/Options.ts
  - src/Tact.ts
  - src/testing/attack.ts
  - priemskiyyy/tact:docs/rules.md
  - priemskiyyy/tact:docs/recipes.md
  - priemskiyyy/tact:docs/testing.md
requires: []
---

# Adding a popup

## Rules

- **Every popup that comes by itself is an ask** in the one `new Tact(…)` of the app. Never open one from a `useEffect`, a timer or a guard, and never keep a date of your own in the storage.
- Draw it in the component that calls `useAsk`. There is one. End its `match` with `.exhaustive()`.
- Answer always: `"yes"`, `"later"` or `"no"`. A swipe, a tap beside it and the back button are `"later"`.
- `"no"` is for ever. Use it only for a button that says so.
- Give it `every` **and** `times`, or neither. Neither is once. Only a rating has `every` alone, because Apple and Google count for you.
- A rating has a `run` and no dialog. No button for it, and no question before it: Apple and Google forbid both.
- Whatever opens over the screen calls `useQuiet("dialog")`, or a popup lands on top of it.
- With accounts, call `tact.start(id)` only when you know who it is, and `tact.start()` only when you know that nobody is signed in. For a deleted account call `tact.forget()` first, and then `tact.start()`.
- Run `attack` in a test. Change the rules until it says nothing, and not its limits.
- `times` begin anew with each version, and `every` does not. So an urgent update gets `every: "31d"`, and a test with how often the app releases: `attack(tact, { releases: "7d" })`.

## Is it an ask at all?

| What it is                                                 | Then                                |
| ---------------------------------------------------------- | ----------------------------------- |
| Somebody pressed a button, and a dialog opens              | No ask. Open it                     |
| The same dialog also comes by itself                       | An ask, and the button calls `show` |
| Nobody may close it: a forced update, a sign-in, new terms | A screen of its own                 |
| It says that something worked, and goes by itself          | A toast                             |
| Anything else that interrupts                              | An ask                              |

## Setup

Most apps have these files already. Then add to them.

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";
import { app } from "src/app";

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    update: { about: app.findUpdate, every: "31d", times: 3, isUrgent: true },
    premium: {
      after: { saved: 5 },
      when: () => app.access === "denied",
      every: "14d",
      times: 3,
    },
    rating: {
      after: { opened: "3 days" },
      when: app.canRate,
      every: "122d",
      run: app.requestRating,
    },
  },
  storage: localStorage,
  onError: (error) => console.error(error),
});

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: typeof tact;
  }
}
```

`Register` has to be an `interface`. With a `type` the hooks know no names.

## A new one, step by step

1. **Choose its place in `asks`.** The first one that may, wins. What helps the person goes before what helps you.
2. **`after`:** what they have to have done, so that it makes sense to them. `5` is five times, `"3 days"` is on three days.
3. **`when`:** whether it can still help. Compare with the state that says "ask me", such as `=== "denied"`, and never with `!== "granted"`: before it was read it is `"unknown"`.
4. **`about`:** only where something new should be asked anew, such as a version. `null` is nothing to ask.
5. **`every` and `times`.** `"14d"` and `3` are fine for an offer, `"122d"` for a rating.
6. **`isUrgent`** only for what cannot wait three days. Not for an offer.
7. Draw it, and run the tests.

`app` stands for your own code here:

```ts
// src/app.ts
export const app: {
  access: "granted" | "denied" | "unknown";
  findUpdate: () => string | null;
  canRate: () => Promise<boolean>;
  requestRating: () => Promise<void>;
} = {
  access: "unknown",
  findUpdate: () => null,
  canRate: async () => false,
  requestRating: async () => {},
};
```

## Draw it

```tsx
// src/Asks.tsx
import { useAsk } from "@priemskiyyy/tact-react";
import { match } from "ts-pattern";

export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "update" }, ({ about, answer }) => (
      <dialog open onClose={() => answer("later")}>
        <p>Version {about} is here</p>
        <button onClick={() => answer("yes")}>Update</button>
        <button onClick={() => answer("no")}>Skip this version</button>
      </dialog>
    ))
    .with({ name: "premium" }, ({ answer }) => (
      <dialog open onClose={() => answer("later")}>
        <p>Everything, without ads</p>
        <button onClick={() => answer("yes")}>Go premium</button>
      </dialog>
    ))
    .exhaustive();
```

- Mount it where a popup may appear: behind the first start, the sign-in and the paywall. Not twice.
- The answer unmounts the dialog. With an animation for closing, answer when it is over.
- If a call opens all dialogs of the app, use it: in an effect of `Asks`, `open(<AskContent ask={ask} />)` when `ask` is not `null`, and return its `close`.
- In React Native use your sheet, and answer `"later"` in its `onDismiss`.

Say what happens with `const { moment, show } = useTact()`: `moment("saved")` where something was saved, and `show("premium")` in the `onClick` of a button.

## Test it

```ts
// src/tact.test.ts
import { attack, createTestTact } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("nobody is annoyed", async () => {
  expect(await attack(tact)).toEqual([]);
});

test("the offer comes to somebody who saves something each day", async () => {
  const month = await createTestTact(tact, {
    about: { update: () => null },
    when: { premium: () => true, rating: () => false },
  });

  expect(await month.live({ days: 30, each: ["opened", "saved"] })).toEqual([
    { day: 5, ask: "premium" },
    { day: 19, ask: "premium" },
  ]);
});
```

Then draw each of `app.drawn` with `show`, press each button, and expect `app.now()` to be `null`.

`stress(tact)` gives numbers for a crowd: how many saw it, how often at most, and by which day. `attackStorage(open)` checks a storage of your own.

## Common mistakes

- **It does not come.** `await tact.explain()` says why. Mostly it is the first day (`grace`), something was shown not long ago (`gap`), or nobody calls `moment`.
- **`explain` says `shown`, and nothing is on the screen.** Something closed the dialog without `answer`: a button, a swipe, or a provider that closes dialogs by itself.
- **It comes on a screen that covers the one with `useAsk`.** A navigator keeps the screen below. Mount the component only while its screen is in front.
- **It comes again after a restart.** The storage forgets, or `start` gets another id each time. Take the id of the account, and not the one of the session.
- **`moment` when a screen appears.** That is no good thing that happened. Name the end of something: saved, finished, won.
- **A shorter `gap` because nothing comes in development.** Use `createTestTact` instead. The rules of the app stay.
