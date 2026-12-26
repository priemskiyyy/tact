---
title: The rules
description: "What each word means, in which order they are asked, and why a popup does not come."
---

# The rules

```ts
import { Tact } from "@priemskiyyy/tact";

const account = { isPremium: false, version: "2.5" };

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    update: {
      about: () => account.version,
      every: "31d",
      times: 3,
      isUrgent: true,
    },
    premium: {
      after: { saved: 5 },
      when: () => !account.isPremium,
      every: "14d",
      times: 3,
    },
    survey: { after: { opened: "3 days" } },
  },
  storage: localStorage,
});
```

## For one popup

| Word       | Says                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `after`    | What has to happen first: `5` times, or on `"3 days"`. With two of them, both                                                         |
| `when`     | Whether it makes sense at all. It may be a promise, and is asked last                                                                 |
| `about`    | What it is about: a version, a survey. Something new begins at zero, and a no to the old one does not count. `null` is nothing to ask |
| `every`    | Again at the earliest after this long. Without it, once and never again                                                               |
| `times`    | So often at most. Without it, for ever                                                                                                |
| `isUrgent` | Does not wait for `gap` and `grace`. It needs a `when` or an `about`, because what is always urgent is not                            |
| `run`      | The system shows it, and nobody hears an answer: the rating of a store                                                                |

Tact keeps the answer to the newest thing only. An `about` that goes from the second survey back to the first is asked anew, so let it only go forward.

A time is written as `"30s"`, `"10m"`, `"12h"` or `"3d"`. Days in `after` are days of the calendar on the device, so three starts on one day are one day.

## For all of them

| Word    | Without it | Says                                                                                     |
| ------- | ---------- | ---------------------------------------------------------------------------------------- |
| `gap`   | `"3d"`     | So long nobody sees another one, whichever it was                                        |
| `grace` | `"1d"`     | So long somebody new is left alone                                                       |
| `pause` | `"1s"`     | So long it is calm after a good moment. Something that happens in between starts it anew |

A `gap` of two days sounds polite, and is four popups in a week for somebody who always says "later". [`attack`](./testing.md#five-people-and-a-year) found that.

## What no rule can change

- **One at a time.** Nothing that comes by itself takes the place of what is open. Only a button of yours does, with `show`, and then the one before it was a `"later"`.
- **Only after a good moment.** There is no popup because of the time, or because a screen appeared.
- **Quiet is quiet**, also for what is urgent.
- **It counts when somebody saw it.** It is written down first, and only then shown. If a call begins in between, it is taken back. If the storage cannot write, nobody is asked at all, or they would be asked each day. What is urgent comes all the same. But not where the storage cannot even be read: they may have said no.

The order of `asks` is the order in which they win. Names that are numbers are refused, because JavaScript would sort them first.

## Quiet

```ts
import { Tact } from "@priemskiyyy/tact";

const tact = new Tact({
  moments: ["saved"],
  asks: { survey: { after: { saved: 3 } } },
  storage: localStorage,
});

// Until you say so. Whoever closes the app ends it too.
const end = tact.quiet("call");

end();

// For so long, also after the app was closed. Somebody who just saw an error is in no mood.
tact.quiet("error", "10m");
```

Two reasons can be there at once, and both have to end. Neither ends when somebody signs in: they are still the same person.

## How long a good moment is good

A second after the moment Tact looks. When a dialog, a call or a popup closes within that second, a new one begins. When one opens, the moment is over.

If nothing that draws is on the screen yet, as when the app starts, the moment waits for it. A new second begins when it appears. The same goes for one that is hidden: it still loads, its tab is in the background, or the phone is locked or shows another app.

Then Tact asks `about` and `when`, and writes down what it chose. All of it together, also the wait for a screen, may take eleven seconds. Whatever would come later than that does not come: the moment is over, and they do something else by now. So does a phone that was locked in between.

## What the system shows

A popup with `run` has no component. Three things are different about it:

- **It needs a screen all the same.** It comes only while something with `useAsk` is mounted, or something listens with `tact.subscribe`. That is your word that a popup is fine here.
- **It holds the place for ten seconds.** Nobody tells Tact when the card of a store closes. So for that long nothing else comes, and after that the `gap` keeps the next one away.
- **A `run` that fails uses nothing up.** It goes to `onError`, and is left alone for an hour. `explain` says `it broke less than 1h ago`.

## Somebody asked for it

`show` opens a popup because somebody pressed a button. No rule holds it back, not even quiet, and it counts as shown. A popup with `run` has no `show`: Apple and Google forbid a button for a rating, because the card may not come.

`answer` tells Tact about a question that somebody answered on another screen, such as one of the first start. It counts as shown, so the `gap` begins too:

```ts
import { Tact } from "@priemskiyyy/tact";

const tact = new Tact({
  moments: ["saved"],
  asks: { notifications: { every: "7d", times: 3 } },
  storage: localStorage,
});

tact.answer("notifications", "later");
```

## Why it does not come

`explain` says it for each of them:

```ts
import { Tact } from "@priemskiyyy/tact";

const tact = new Tact({
  moments: ["saved"],
  asks: { survey: { after: { saved: 3 } } },
  storage: localStorage,
});

const { survey } = await tact.explain();

if (survey.status === "waits") {
  console.log(survey.rule, survey.why, survey.until);
}
```

| `status` | Means                   | `rule`                                                                                                  |
| -------- | ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `shown`  | It is on the screen     |                                                                                                         |
| `ready`  | At the next good moment |                                                                                                         |
| `waits`  | Not now                 | The word that says so: `about`, `when`, `after`, `every`, `quiet`, `grace`, `gap`, `subscribe`, `start` |
| `over`   | Never again, about this | `answer`, `once` or `times`                                                                             |

`subscribe` means that nothing that draws is on the screen, and `start` that `tact.start()` was not called. `until` is a date, or `null` where it waits for something that has no time. Where several rules say no, you see one of them.

What it says is about the next good moment, and not about a button. `show` opens also what is `over`.

## What is kept

One small text for each account, under `tact:<id>`: how often each moment happened, on how many days, and for each popup when it was last shown, how often, and the answer. It does not grow with time. Nothing leaves the device.

- `tact.start(id)` with another id is another account. Its counts are its own, and what was open is closed.
- The first account on a device takes over the counts from before it signed in. That this has happened stands under `tact-signed-in`, so the second account does not get them.
- `tact.start()` without an id is somebody who signed out. They are a guest again. This guest has counts of their own, and no account takes those over.
- `tact.forget()` is for a deleted account. It deletes what is kept about whoever is here now, so call it **before** `tact.start()`. The other way round it deletes the guest, and the account stays on the device.
- What you say before the first `tact.start()` is kept, and counts for whoever that names.
- `tact.flush()` waits until everything is written, and `tact.dispose()` is the end.
- Tact reads each write once more, so a storage has to give back at once what it was given.
- A storage that cannot write is told to `onError` once. Tact keeps what it did not take, for each account, and tries again with everything that comes next. Until then nobody is asked, except about what is urgent.

Nobody waits for years because the clock was wrong for a day: whatever is said to be later than now counts as now. A phone that thinks it is before 2020 has not found its time yet, so nothing comes until it has.
