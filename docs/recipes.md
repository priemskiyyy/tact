---
title: Recipes
description: "A rating, other storages, an update, notifications, a paywall, accounts, analytics and a panel for development."
---

# Recipes

Everything here compiles against the real libraries. Tact itself knows none of them: it asks your functions.

## A rating

With Expo:

```ts
// src/rating.ts
import type { Ask } from "@priemskiyyy/tact";
import * as StoreReview from "expo-store-review";

export const rating = {
  after: { opened: "3 days", finished: 1 },
  when: StoreReview.isAvailableAsync,
  every: "122d",
  run: StoreReview.requestReview,
} satisfies Ask<"opened" | "finished">;
```

- **`run`** has no dialog. The system shows its own card, and tells nobody what was tapped, or whether it came at all.
- **`every: "122d"`** is three times a year. [Apple](https://developer.apple.com/documentation/storekit/requesting-app-store-reviews) shows the card no more often than that.
- **`when: StoreReview.isAvailableAsync`** keeps it for a phone that can show it. TestFlight cannot.
- **Ask after a success**, such as a level that was won, and never after an error.
- **No question before it.** [Google](https://developer.android.com/guide/playcore/in-app-review) forbids "Do you like the app?" in front of the card, and both forbid a button. So `show("rating")` does not compile.

A button in your settings that opens the page of the store is something else, and is allowed. It needs no Tact.

## A storage

`localStorage` and `AsyncStorage` fit as they are. Everything else needs three lines. This is MMKV 4:

```ts
// src/storage.ts
import type { Storage } from "@priemskiyyy/tact";
import { createMMKV } from "react-native-mmkv";

export const createStorage = (): Storage => {
  const mmkv = createMMKV({ id: "tact" });

  return {
    getItem: (key) => mmkv.getString(key),
    setItem: (key, value) => mmkv.set(key, value),
    // Before version 4 it is called `delete`.
    removeItem: (key) => mmkv.remove(key),
  };
};
```

[`attackStorage`](./testing.md#a-storage-of-your-own) says whether yours remembers. The keychain of Expo, for one, refuses the colon in `tact:<id>`, and it is the wrong place anyway: nothing here is a secret.

A storage may answer in promises, so a server can be one too. Then the counts follow somebody to another phone.

## An update

`about` is the version, so a no to 2.5 says nothing about 2.6. With [Beacon](https://github.com/priemskiyyy/beacon):

```ts
// src/update.ts
import type { Ask } from "@priemskiyyy/tact";
import { beacon } from "src/libraries";

export const update = {
  about: () => {
    const { observation } = beacon.route("store").state.get();

    if (observation.status !== "available") {
      return null;
    }

    return observation.offer.release.order;
  },
  every: "31d",
  times: 3,
  isUrgent: true,
} satisfies Ask<"opened", string>;
```

`times` begin anew with each version, and `every` does not. So `"31d"` is once a month at most, however often you release. `"3d"` is [122 times a year](./testing.md#five-people-and-a-year) with a version each week.

**An update that somebody has to install is no popup.** It is a screen of its own that nobody can close, so keep it out of `asks`.

## A survey

```ts
// src/survey.ts
import type { Ask } from "@priemskiyyy/tact";

/** Stands for what your server says. */
const config: { surveyId: string | null } = { surveyId: null };

export const survey = {
  after: { opened: "5 days" },
  about: () => config.surveyId,
  every: "31d",
  times: 1,
} satisfies Ask<"opened">;
```

With `about` a new id is a new survey, and `times: 1` is once for each. `every` is the time between two different ones. Without it, a new id each week is a popup each week.

## Notifications

Ask in a dialog of your own first, because iOS asks only once. With [Chime](https://github.com/priemskiyyy/chime):

```ts
// src/notifications.ts
import type { Ask } from "@priemskiyyy/tact";
import { chime } from "src/libraries";

export const notifications = {
  after: { saved: 1 },
  when: () => {
    const { authorization, canAsk } = chime.permissions.get();

    if (authorization === "denied") {
      return canAsk !== "no";
    }

    return authorization === "not-determined";
  },
  every: "7d",
  times: 3,
} satisfies Ask<"opened" | "saved">;
```

After their yes, call `chime.permissions.request()` and then `answer("yes")`. When the permission is there, `when` is the end of it.

For the camera, photos and the others it is one line of [Iris](https://github.com/priemskiyyy/iris): `when: () => iris.permission("savePhotos").get().status === "askable"`. But ask for those where somebody needs them, and only rarely in a popup.

**Compare with what says "ask me", and never with "not granted".** Before it was read, all of these say `"unknown"`.

## A paywall

With [Perk](https://github.com/priemskiyyy/perk):

```ts
// src/premium.ts
import type { Ask } from "@priemskiyyy/tact";
import { perk } from "src/libraries";

export const premium = {
  after: { saved: 5 },
  when: () => perk.entitlement("premium").get() === "denied",
  every: "14d",
  times: 3,
} satisfies Ask<"opened" | "saved">;
```

- `=== "denied"`, because `!== "granted"` shows an offer to whoever paid while Perk is still loading.
- `answer("yes")` when they go on to the purchase. That is not the end of it, because `when` is there: whoever turns back is asked again in two weeks, and whoever pays is not.
- The button in your settings calls `show("premium")`. It counts too, so nobody sees the offer by itself the day after they looked at it.

## Accounts

`start` takes the id of whoever is signed in, and nothing for a guest. With [Anchor](https://github.com/priemskiyyy/anchor):

```ts
// src/follow.ts
import type { Tact } from "@priemskiyyy/tact";
import { anchor } from "src/libraries";
import { match } from "ts-pattern";

/** Call it once, when the app starts. */
export const follow = (tact: Pick<Tact, "start">) => {
  const read = () => {
    match(anchor.session.get())
      // Nobody is asked before it is known who is there. And whoever has to do something first keeps their account.
      .with(
        { status: "initializing" },
        { status: "unavailable" },
        { status: "action-required" },
        () => undefined,
      )
      .with({ status: "signed-out" }, () => tact.start())
      .with({ status: "signed-in" }, ({ session }) =>
        tact.start(session.principal.subject),
      )
      .exhaustive();
  };

  read();

  return anchor.session.subscribe(read);
};
```

Take `principal.subject`, and not `session.key`: a session has another key after each start, and everybody would be somebody new, for ever in their first day.

Without Anchor it is the same: say nothing until you know who is there.

When somebody deletes their account, forget them first, and go on as a guest after that:

```ts
// src/deleteAccount.ts
import { tact } from "src/tact";

export const forgetAccount = () => {
  tact.forget();
  tact.start();
};
```

## `opened` on a phone

A phone keeps an app for days, and whoever comes back to it opened it too. Nothing starts anew then, so say it yourself:

```ts
// src/followApp.ts
import { AppState } from "react-native";
import { tact } from "src/tact";

/** Call it once, when the app starts. */
export const followApp = () => {
  let wasAway = false;

  tact.moment("opened");

  return AppState.addEventListener("change", (state) => {
    if (state === "background") {
      wasAway = true;
    }

    // A dialog of the system makes it active again, and nobody was away.
    if (state === "active" && wasAway) {
      wasAway = false;
      tact.moment("opened");
    }
  });
};
```

Write `after: { opened: "3 days" }` and not `3`, or somebody who looks in three times on one day is asked on that day.

## Analytics and errors

With [Trace](https://github.com/priemskiyyy/trace) and [Flare](https://github.com/priemskiyyy/flare):

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";
import { flare, trace } from "src/libraries";
import { notifications } from "src/notifications";
import { premium } from "src/premium";
import { rating } from "src/rating";
import { createStorage } from "src/storage";
import { update } from "src/update";

export const tact = new Tact({
  moments: ["opened", "saved", "finished"],
  asks: { update, notifications, premium, rating },
  storage: createStorage(),
  onEvent: (event) => trace.track(`ask_${event.type}`, event),
  onError: (error) => flare.capture(error),
});
```

`shown` says `by: "tact"` or `by: "person"`, so you can tell an offer from somebody who went to look for it.

**Write `satisfies Ask<…>` when an ask has a file of its own**, as above, and not `: Ask<…>`. With the annotation the types forget that the rating has a `run`, and this would compile:

```ts expect-error=TS2345
import { tact } from "src/tact";

tact.show("rating");
```

## A panel for development

`explain` has everything that a panel needs:

```tsx
// src/Panel.tsx
import type { Verdict } from "@priemskiyyy/tact";
import { useState } from "react";
import { tact } from "src/tact";

export const Panel = () => {
  const [verdicts, setVerdicts] = useState<[string, Verdict][]>([]);

  const refresh = async () => {
    setVerdicts(Object.entries(await tact.explain()));
  };

  return (
    <section>
      <button onClick={refresh}>Why?</button>
      <button onClick={() => tact.forget()}>Start anew</button>
      <ul>
        {verdicts.map(([name, verdict]) => (
          <li key={name}>
            {name}: {verdict.status} {"why" in verdict ? verdict.why : null}
          </li>
        ))}
      </ul>
    </section>
  );
};
```

## The libraries of this page

::: details src/libraries.ts, with stand-ins in place of the adapters of a real app

```ts
// src/libraries.ts
import { Anchor } from "@priemskiyyy/anchor";
import { createMockAdapter as createSessions } from "@priemskiyyy/anchor/mock";
import { Beacon } from "@priemskiyyy/beacon";
import { appStore } from "@priemskiyyy/beacon-app-store";
import { Chime } from "@priemskiyyy/chime";
import { createMockAdapter as createNotifications } from "@priemskiyyy/chime/mock";
import { Flare } from "@priemskiyyy/flare";
import { createMockAdapter as createReporter } from "@priemskiyyy/flare/mock";
import { entitlement, Perk } from "@priemskiyyy/perk";
import { createMockAdapter as createShop } from "@priemskiyyy/perk/mock";
import { event, Trace } from "@priemskiyyy/trace";
import { createMockAdapter as createAnalytics } from "@priemskiyyy/trace/mock";

export const anchor = new Anchor({ adapter: createSessions().adapter });

export const chime = new Chime({
  adapter: createNotifications().adapter,
  schema: {},
});

export const perk = new Perk({
  adapter: createShop({ entitlements: { premium: "denied" } }).adapter,
  schema: { premium: entitlement() },
});

export const flare = new Flare({
  destinations: { errors: createReporter().adapter },
});

export const trace = new Trace({
  events: {
    ask_shown: event<{ ask: string; by: "tact" | "person" }>(),
    ask_answered: event<{ ask: string; answer: "yes" | "later" | "no" }>(),
  },
  destinations: { product: createAnalytics().adapter },
});

export const beacon = new Beacon({
  scope: {
    application: "com.example.quotes",
    environment: "production",
    platform: "ios",
    distribution: "app-store",
  },
  routes: {
    store: appStore({
      appId: "284882215",
      country: "de",
      linking: { openURL: async () => undefined },
    }),
  },
});
```

:::
