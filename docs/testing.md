---
title: Testing
description: "A month in a moment, five people who complain, a crowd with numbers, and a check for your storage."
---

# Testing

Rules about days are hard to try by hand. `@priemskiyyy/tact/testing` lives through them in a moment, with **your** Tact: the same popups, another clock and another storage. Nothing is written to your storage, and no `run` of yours is called. `createTestTact` does ask your own `when` and `about`, unless you give it others.

These are the rules on this page:

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";

export const account = { isPremium: false };
export const latest: { version: string | null } = { version: null };

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    update: {
      about: () => latest.version,
      every: "3d",
      times: 3,
      isUrgent: true,
    },
    premium: {
      after: { saved: 5 },
      when: () => !account.isPremium,
      every: "14d",
      times: 3,
    },
    rating: { after: { opened: "3 days" }, every: "122d", run: () => {} },
  },
  storage: localStorage,
});
```

## Five people and a year

`attack` lives a year with your rules as five people. One always says later, and one closes the app instead of answering. One says no, and gets something new to ask about each week. One comes once a week, and for one the urgent stays urgent. An empty list is good:

```ts
// src/attack.test.ts
import { attack } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("nobody is annoyed", async () => {
  expect(await attack(tact)).toEqual([]);
});
```

Otherwise it says what to change:

- `somebody who always says later sees "premium" 52 times in a year. Give it times, or a longer every.`
- `"survey" never comes for somebody who always says later. Something before it always wins, or it waits for what does not happen.`
- `"rating" runs 13 times in a year, and an iPhone shows a rating 3 times. Write every: "122d".`
- `somebody who always says later sees 4 in one week. Write a longer gap.`
- `somebody who always says later sees 3 on one day. Write a gap of a day or longer.`
- `"news" comes on the first day. Leave grace as it is.`

One popup on a day, three in a week and twelve of one kind in a year are fine for it. `attack(tact, { week: 1, year: 4 })` is stricter. What is urgent does not count for the day, because it waits for no `gap`.

**Do you release often? Then tell it how often.** What is urgent does not wait for the `gap`, and `times` begin anew with each version. An update with `every: "3d"` and `times: 3` sounds polite. With a version each week it comes 122 times a year to somebody who always says "later", and nothing else ever has its turn:

```ts
// src/releases.test.ts
import { attack } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("a version each week is too much for the rules on this page", async () => {
  const [first] = await attack(tact, { releases: "7d" });

  expect(first).toContain('sees "update" 122 times in a year');
});
```

A longer `every` helps, such as `"31d"`, because it counts from one version to the next too. Then the test may say `toEqual([])`.

**Write this test first.** It is one line, and it stays true when somebody adds the next popup.

## A month in a moment

`live` says who sees what on which day:

```ts
// src/month.test.ts
import { createTestTact } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("the first month of somebody who always says later", async () => {
  const month = await createTestTact(tact);

  const seen = await month.live({
    days: 30,
    each: ["opened", "saved"],
    says: "later",
  });

  expect(seen).toEqual([
    { day: 3, ask: "rating" },
    { day: 6, ask: "premium" },
    { day: 20, ask: "premium" },
  ]);
});
```

- `each` is what happens on each day. It may be a function: `(day) => (day % 7 < 5 ? ["saved"] : [])`.
- Each `live` begins today, and its days begin with 1. For a second one that begins tomorrow, call `pass("1d")` in between.
- `says` is `"yes"`, `"later"`, `"no"` or `"leaves"`, for somebody who closes the app instead of answering. It may be a function too: `(name, day) => …`.

## Step by step

```ts
// src/steps.test.ts
import { createTestTact } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("a version that somebody skipped stays away, and the next one comes", async () => {
  let version = "2.5";

  const app = await createTestTact(tact, { about: { update: () => version } });
  const update = await app.moment("opened");

  expect(update).toMatchObject({ name: "update", about: "2.5" });

  update?.answer("no");
  await app.pass("30d");

  expect(await app.moment("opened")).not.toMatchObject({ name: "update" });

  version = "2.6";
  await app.pass("3d");

  expect(await app.moment("opened")).toMatchObject({ about: "2.6" });
});
```

| Of a test              | Does                                                              |
| ---------------------- | ----------------------------------------------------------------- |
| `moment("saved")`      | Something good happens, and the pause goes by. Gives what is open |
| `pass("7d")`           | So much time goes by                                              |
| `reopen()`             | The app is closed and opened again, by whoever was signed in      |
| `live({ days, each })` | Many days, as above                                               |
| `now()`, `day()`       | What is open, and which day it is                                 |
| `events`, `errors`     | What `onEvent` and `onError` got                                  |
| `names`, `drawn`       | All popups, and those that a component draws                      |
| `tact`, `storage`      | The Tact of this test, for a component, and what it has written   |

`when` and `about` take the place of yours, and only where yours are there. So a test cannot check other rules than your app has. Each one gets the day of the test: ``about: { update: (day) => `2.${Math.floor(day / 14)}` }`` is a version every two weeks.

## Every popup on the screen

Hand the Tact of the test to your component, open them all, and press each button. This finds the one that crashes before somebody sees it in half a year. It also finds the button that forgets to answer. That one is worse: its popup stays open for Tact, and nothing else ever comes.

```tsx
// src/Asks.test.tsx
import { TactProvider, useAsk } from "@priemskiyyy/tact-react";
import { createTestTact } from "@priemskiyyy/tact/testing";
import { act, render } from "@testing-library/react";
import { tact } from "src/tact";
import { expect, test } from "vitest";

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: typeof tact;
  }
}

// Yours, in an app.
const Asks = () => {
  const ask = useAsk();

  if (ask === null) {
    return null;
  }

  return (
    <dialog open>
      <p>{ask.name}</p>
      <button onClick={() => ask.answer("yes")}>Yes</button>
      <button onClick={() => ask.answer("later")}>Later</button>
    </dialog>
  );
};

test("every popup can be drawn, and every button closes it", async () => {
  const app = await createTestTact(tact, { about: { update: () => "2.5" } });

  const { container } = render(
    <TactProvider tact={app.tact}>
      <Asks />
    </TactProvider>,
  );

  const open = (name: (typeof app.drawn)[number]) => {
    act(() => app.tact.show(name));

    return Array.from(container.querySelectorAll("button"));
  };

  for (const name of app.drawn) {
    const buttons = open(name);

    expect(buttons, name).not.toHaveLength(0);

    for (const [index, { textContent }] of buttons.entries()) {
      const button = open(name)[index];

      act(() => button?.click());
      expect(app.now(), `${textContent} of ${name}`).toBeNull();
    }
  }

  expect(app.errors).toEqual([]);
});
```

The Tact of a test draws for itself, so `moment` works without a component. **As soon as yours is there, only yours counts**, as in the app: whatever is open when it goes away was a `"later"`, and where it is not mounted nothing comes.

## A crowd

`attack` says what is wrong. `stress` says what will happen: a hundred random people live ninety days with your rules, and you get numbers.

```ts
// src/stress.test.ts
import { stress } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("most people see the offer in the first weeks, and nobody sees too much", async () => {
  const { asks, busiestWeek, findings } = await stress(tact, {
    // Every other day they save something.
    habits: { opened: 1, saved: 0.5 },
    // One of five has paid already.
    when: { premium: 0.8 },
    says: { later: 3, no: 1 },
  });

  expect(findings).toEqual([]);
  // An update that is urgent waits for no gap.
  expect(busiestWeek).toBeLessThanOrEqual(3);
  expect(asks.premium.reach).toBeGreaterThan(0.6);
  expect(asks.premium.firstDay).toBeLessThan(21);
});
```

| Of the report           | Says                                                    |
| ----------------------- | ------------------------------------------------------- |
| `asks.premium.reach`    | How many of them saw it, from 0 to 1                    |
| `asks.premium.most`     | How often at most to one person                         |
| `asks.premium.firstDay` | The day by which half of those who saw it had seen it   |
| `busiestWeek`           | So many at most came to one person in seven days        |
| `findings`              | What came against your rules. It should always be empty |
| `problems`              | What `onError` heard, and how often                     |

They also start calls, press buttons, have trouble that calls for an hour of quiet, and close the app in the middle. The same `seed` is the same crowd, so a number that changed is a rule that changed. A second, much simpler version of the rules checks each popup, and what the two do not agree on is a finding.

It guesses how people behave. Give it the numbers of your analytics, and it guesses less.

## A storage of your own

Everything depends on a storage that remembers. `attackStorage` treats yours as Tact will, and says what is wrong:

```ts
// src/storage.test.ts
import { attackStorage } from "@priemskiyyy/tact/testing";
import { expect, test } from "vitest";

const disk = new Map<string, string>();

/** Opened anew each time, as when the app starts. */
const open = () => ({
  getItem: (key: string) => disk.get(key),
  setItem: (key: string, value: string) => disk.set(key, value),
  removeItem: (key: string) => disk.delete(key),
});

test("the storage remembers", async () => {
  expect(await attackStorage(open)).toEqual([]);
});
```

It tries a key with a colon, long texts, a restart, and two accounts that may not mix. `stress(tact, { storage: open() })` then runs the whole crowd over it.

## A clock

Both functions above bring their own clock. For a test of your own, `createTestClock` and `createTestStorage` go into `new Tact({ clock, storage })`.

## With Jest and Expo

- **Jest cannot read the packages as they are**, because they are ES modules only. Write `@priemskiyyy` into `transformIgnorePatterns`, where `react-native` and `expo` stand already. [The example](https://github.com/priemskiyyy/tact/blob/main/examples/expo/package.json) does it.
- **A year takes longer there.** With four popups `attack` takes less than a second in Vitest, and four to eight seconds in Jest with the preset of Expo. `stress` takes nine to fifteen.
- **React Native Testing Library 14 wants `await act(…)`**, also around `show` and `answer`.
