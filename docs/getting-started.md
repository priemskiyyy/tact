---
title: Getting started
description: "Write down what may be asked, draw it in one place, and say when something good happens."
---

# Getting started

> Not published yet. This is how it will be.

```sh
pnpm add @priemskiyyy/tact @priemskiyyy/tact-react
```

Without React, the core alone is enough. [Without React](./react.md#without-react) shows how.

## 1. Write down what may be asked

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";

export const access = { premium: false };

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    survey: { after: { opened: "3 days" } },
    premium: {
      after: { saved: 5 },
      when: () => !access.premium,
      every: "14d",
      times: 3,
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

- **`moments`** are good things that happen in your app: something was saved, a level was won, a friend answered. An error is none, and neither is "the screen appeared".
- **`asks`** are your popups. The order is the order in which they win.
- **`storage`** is `localStorage` or `AsyncStorage`, as they are. [Others need three lines](./recipes.md#a-storage).
- **`onError`** hears everything that went wrong. Tact never throws after it was made, so without it you would not know.

The `declare module` tells the hooks about your popups. Use `interface` there, because a `type` cannot be added to. TypeScript says that it cannot find the module until some file imports from it, and the next step does.

## 2. Draw them in one place

```tsx
// src/Asks.tsx
import { useAsk } from "@priemskiyyy/tact-react";
import { match } from "ts-pattern";

export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "survey" }, ({ answer }) => (
      <dialog open>
        <p>Do you have a minute?</p>
        <a href="/survey" onClick={() => answer("yes")}>
          Yes
        </a>
        <button onClick={() => answer("later")}>Later</button>
        <button onClick={() => answer("no")}>No</button>
      </dialog>
    ))
    .with({ name: "premium" }, ({ answer }) => (
      <dialog open>
        <p>Everything, without ads</p>
        <a href="/buy" onClick={() => answer("yes")}>
          Go premium
        </a>
        <button onClick={() => answer("later")}>Later</button>
      </dialog>
    ))
    .exhaustive();
```

| Answer    | When                                   | What happens                                                                                               |
| --------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `"yes"`   | They said yes                          | It is over. Where a `when` is there, that one and `every` decide: a tap on "Go premium" is no purchase yet |
| `"later"` | They closed it, or tapped beside it    | It may come again after `every`. Without `every`, it was the only time                                     |
| `"no"`    | They said no, or "do not ask me again" | It is over, whatever the other rules say. Only something new is asked anew, such as the next version       |

A dialog that somebody closes with a swipe is a `"later"`. Keep the `"no"` for a button that says so.

## 3. Mount it where a popup may appear

```tsx
// src/App.tsx
import { TactProvider } from "@priemskiyyy/tact-react";
import { Asks } from "src/Asks";
import { tact } from "src/tact";

tact.start();
tact.moment("opened");

export const App = () => (
  <TactProvider tact={tact}>
    <button onClick={() => tact.moment("saved")}>Save</button>
    <Asks />
  </TactProvider>
);
```

Behind the first start, behind the sign-in, and not on a checkout. While `Asks` is not mounted, or is hidden while a screen loads, nothing comes by itself and nothing is used up. That is true for a rating too, although the system draws it.

A good moment waits some seconds for that screen, so `opened` may be said before it is there. [After eleven](./rules.md#how-long-a-good-moment-is-good) it is over. If your app may load for longer, say it where the screen appears.

**With accounts, wait until you know who it is.** Take `tact.start()` out of this file. Call `tact.start(user.id)` when you know that somebody is signed in, or `tact.start()` when you know that nobody is. What you say before the start, such as `opened`, is kept until then. An app that begins as a guest each time counts each `opened` for the guest, and never for the account.

Call it again when somebody else signs in. Each account has its own counts. The first one on a device takes over what happened before it signed in, and everybody after it starts anew. [Accounts](./recipes.md#accounts) has the whole of it.

## 4. Test your rules

```ts
// src/tact.test.ts
import { attack, createTestTact } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("nobody is annoyed", async () => {
  expect(await attack(tact)).toEqual([]);
});

test("the first month of somebody who saves something each day", async () => {
  const month = await createTestTact(tact);

  const seen = await month.live({ days: 30, each: ["opened", "saved"] });

  expect(seen).toEqual([
    { day: 3, ask: "survey" },
    { day: 6, ask: "premium" },
    { day: 20, ask: "premium" },
  ]);
});
```

This `tact.ts` wants a `localStorage`, and Vitest has one with `environment: "jsdom"`. With Jest and Expo, [read this first](./testing.md#with-jest-and-expo).

You write the days down, and see at once what a change of a rule does. [Testing](./testing.md) has more.
