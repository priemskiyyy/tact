---
title: Replacing guards
description: "From components that each open their own dialog to one list, step by step, without asking anybody twice."
---

# Replacing guards

Many apps have components that wrap a screen, look at a date and open a dialog. This page turns them into asks. It takes an afternoon, and most of it is deleting.

## How to find them

A guard has some of these:

- a `useEffect` that opens a dialog, and a `ref` that says it did
- a key in the storage with a name like `lastShown` or `dismissedAt`
- `children` that it gives back as they are
- two pages of tests with a wrong clock

```tsx
// src/ReminderGuard.tsx
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { canNotify, openReminder } from "src/app";

const WEEK = 7 * 86_400_000;

export const ReminderGuard = ({ children }: { children: ReactNode }) => {
  const wasOpened = useRef(false);

  useEffect(() => {
    const last = Number(localStorage.getItem("reminder:lastShown") ?? 0);

    if (wasOpened.current || !canNotify() || Date.now() < last + WEEK) {
      return;
    }

    wasOpened.current = true;
    localStorage.setItem("reminder:lastShown", `${Date.now()}`);
    openReminder();
  });

  return children;
};
```

It is fine alone. With a second one beside it, both open on the same start, because neither knows of the other.

## 1. Write each one as an ask

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";
import { canNotify, findUpdate } from "src/app";

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    update: { about: findUpdate, every: "31d", times: 3, isUrgent: true },
    notifications: {
      after: { saved: 1 },
      when: canNotify,
      every: "7d",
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

| In the guard                                   | In the ask                                                               |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| The condition around the dialog                | `when`                                                                   |
| The version, or whatever a no belongs to       | `about`                                                                  |
| The number of days between two dates           | `every`. For an update, [once a month](./recipes.md#an-update) is enough |
| Nothing, so it comes for ever                  | `times`                                                                  |
| The `ref`, the key in the storage, `useEffect` | Nothing. Tact does it                                                    |
| It opens when the screen appears               | A good moment. `opened` is the closest, and `saved` is kinder            |

Which one wins if both may come? That is a decision nobody has made yet. Put it into the order.

### What only a hook knows

`when` and `about` are plain functions, and Tact calls them outside of React. Often a guard knows its version from the hook of a query. Then keep it where both can see it:

```ts
// src/latestVersion.ts
const latest: { version: string | null } = { version: null };

export const findLatestVersion = () => latest.version;

export const setLatestVersion = (version: string | null) => {
  latest.version = version;
};
```

```tsx
import { useTact } from "@priemskiyyy/tact-react";
import { useEffect } from "react";
import { setLatestVersion } from "src/latestVersion";

export const useLatestVersion = (version: string | null) => {
  const { moment } = useTact();

  useEffect(() => {
    setLatestVersion(version);

    // It came after the start, so the good moment was too early for it.
    if (version !== null) {
      moment("opened");
    }
  }, [version, moment]);
};
```

`about: findLatestVersion` reads it. With `after: { opened: 5 }` somewhere that second `opened` counts too, so give it a name of its own there, such as `checked`.

### What is no ask

**What cannot be closed is no ask.** A forced update, a sign-in and new terms are screens. Leave them where they are.

## 2. Draw them in one component

The dialogs stay as they are. Only their callbacks change:

```tsx
// src/Asks.tsx
import { useAsk } from "@priemskiyyy/tact-react";
import { askForNotifications, Dialog, openStore } from "src/app";
import { match } from "ts-pattern";

export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "update" }, ({ about, answer }) => (
      <Dialog
        title={`Version ${about}`}
        onYes={() => {
          openStore();
          answer("yes");
        }}
        onClose={() => answer("later")}
      />
    ))
    .with({ name: "notifications" }, ({ answer }) => (
      <Dialog
        title="A quote each morning?"
        onYes={() => {
          askForNotifications();
          answer("yes");
        }}
        onClose={() => answer("later")}
      />
    ))
    .exhaustive();
```

If a call opens your dialogs, such as `showDialog(…)`, keep it. [An effect does it](./react.md#dialogs-that-a-call-opens), and the animation for closing stays.

## 3. Mount it where the guards were

Take the guards out of the tree, and put `<Asks />` beside the screen that they wrapped. Behind the first start and behind the paywall, if they were there. If other screens can cover that one, [mount it only while it is in front](./react.md#draw).

## 4. Keep it quiet under your other dialogs

Everything that opens over the screen should say so, or a popup lands on top of it. If your dialogs go through one provider, [that is one line](./react.md#be-quiet).

## 5. Say who it is, and what happens

```ts
import { tact } from "src/tact";

export const signIn = (user: { id: string }) => {
  tact.start(user.id);
  tact.moment("opened");
};
```

And call `tact.moment("saved")` where something was saved.

## 6. Ask nobody twice because of the change

The guards have dates in the storage. Whoever closed the reminder yesterday should not see it again today, only because the code is another one. Tell Tact once, before the first moment:

```ts
// src/carryOver.ts
import type { tact } from "src/tact";

const WEEK = 7 * 86_400_000;

export const carryOver = ({ answer }: Pick<typeof tact, "answer">) => {
  const last = localStorage.getItem("reminder:lastShown");

  localStorage.removeItem("reminder:lastShown");

  if (last !== null && Date.now() < Number(last) + WEEK) {
    answer("notifications", "later");
  }
};
```

It counts from now and not from yesterday, so they wait a little longer than before. Take it out again after a few releases.

- **Before `tact.start()` or after it, both work.** What you say before is kept, and counts for whoever `start` names.
- **`AsyncStorage` gives a promise.** Then wait for `carryOver`, and call `tact.start()` after it. Nothing comes before the start.
- **A number, such as recipes that somebody cooked:** say `tact.moment("cooked")` as often. Days cannot be carried over.
- **A rating that they saw:** `tact.answer("rating", "later")`.

The same call belongs at the end of a first start that has asked for notifications already: `tact.answer("notifications", "later")`, or `"yes"`, whatever they said.

## 7. Delete the guards and their tests

One test takes their place, and it covers more than they did: [five people and a year](./testing.md#five-people-and-a-year). This one holds what the change was for:

```ts
// src/tact.test.ts
import { attack, createTestTact } from "@priemskiyyy/tact/testing";
import { carryOver } from "src/carryOver";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("nobody is annoyed", async () => {
  expect(await attack(tact)).toEqual([]);
});

test("a version each week annoys nobody", async () => {
  expect(await attack(tact, { releases: "7d" })).toEqual([]);
});

test("an update and the reminder do not come together", async () => {
  const app = await createTestTact(tact, {
    about: { update: () => "2.5" },
    when: { notifications: () => true },
  });

  await app.pass("1d");

  expect(await app.moment("saved")).toMatchObject({ name: "update" });

  app.now()?.answer("later");

  expect(await app.moment("saved")).toBeNull();

  await app.pass("3d");

  expect(await app.moment("saved")).toMatchObject({ name: "notifications" });
});

test("whoever closed the old reminder yesterday does not see the new one today", async () => {
  localStorage.setItem("reminder:lastShown", `${Date.now() - 86_400_000}`);

  const app = await createTestTact(tact, {
    about: { update: () => null },
    when: { notifications: () => true },
  });

  carryOver(app.tact);
  await app.pass("5d");

  expect(await app.moment("saved")).toBeNull();

  await app.pass("2d");

  expect(await app.moment("saved")).toMatchObject({ name: "notifications" });
});
```

::: details src/app.tsx, which stands for your app

```tsx
// src/app.tsx
type DialogProps = { title: string; onYes: () => void; onClose: () => void };

export const Dialog = ({ title, onYes, onClose }: DialogProps) => (
  <dialog open>
    <h2>{title}</h2>
    <button onClick={onYes}>Yes</button>
    <button onClick={onClose}>Later</button>
  </dialog>
);

export const canNotify = () => true;
export const findUpdate = (): string | null => null;
export const openReminder = () => {};
export const openStore = () => {};
export const askForNotifications = () => {};
```

:::
