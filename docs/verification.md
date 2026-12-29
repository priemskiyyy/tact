---
title: What was checked
description: "What each check of Tact proves, what it does not, and the list for real phones."
---

# What was checked

Tact runs in Node, in three browsers, on Android in an emulator, and beside the real libraries that it is made for. It was seen on two real phones, a Samsung Galaxy A14 and an iPhone 12 Pro. **Nobody has locked a real phone in the pause or changed its clock, and nobody has seen another iOS than 18.3.**

## Two versions of the rules

A test only finds what somebody thought of. So the rules exist twice. The real ones read a small summary: how often, when last, what was said. The other ones keep a diary of everything that ever happened, and read it from the first page each time. They are slow, and so simple that one can see that they are right.

Random people then live with random rules. They save things, press buttons, start calls, fill up the storage, open a second tab, sign out and in, delete their account, and close the app in the middle. After every step both versions have to say the same about every popup. When they do not, the life is made as short as possible, and that is the bug.

Those lives let the storage finish before the next thing happens. A real phone does not. So another test takes one popup that is about to come, and lets two things happen between any two steps of the storage. A call begins, they say no somewhere else, somebody signs out, the phone sleeps: 19 things, in every order. Either the popup comes and nothing of that speaks against it, or everything looks as if it had never been chosen. It found two real bugs.

A third test has the worst storage we could think of. It refuses, it hangs, and it delivers late and in any order. It says yes and writes nothing, or says no and writes all the same. Meanwhile people sign in and out, answer, delete their account, and start the app again. Nobody who said no or yes may be asked again, whatever the storage does. When it works again, it has to hold exactly what happened to each of them, and nothing of what a deleted account did. That one found a guest who wrote an old count over the account, and a deleted account that came back.

A fourth one kills the app between any two writes, up to five times in a life, and starts it again over what the storage has by then. What is there has to be something that was true a moment before, never a mix, and nobody is asked twice because of it. It found nothing.

The same simple rules are the referee of [`stress`](./testing.md#a-crowd), so you can run them over your own.

## What each check proves

| Check                                    | Command                | Proves                                                                                                                                                                     | Does not prove                                  |
| ---------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Two versions of the rules                | `pnpm test:laws`       | They agree after every step of 1,500 random lives                                                                                                                          | A life that nobody lived                        |
| Two things at once                       | `pnpm test:laws`       | The same for every pair of 19 things that can happen while a popup is written down                                                                                         | Three at once                                   |
| A storage that does anything             | `pnpm test:laws`       | Nothing is lost, nothing counts twice, a no stays a no, and a deleted account is gone, for 1,500 random lives                                                              | Two tabs with such a storage                    |
| An app that is killed                    | `pnpm test:laws`       | Only what was not written yet is lost, for 1,500 random lives with up to five kills each                                                                                   | A phone that loses what its storage said yes to |
| Many more of them                        | `pnpm test:lives`      | The same for 60,000 other lives, with another seed each time                                                                                                               | The same                                        |
| Unit tests                               | `pnpm test:coverage`   | Storages that are slow, full or locked, two tabs, two accounts, a clock that was wrong, a `when` that hangs. Every line and every branch is reached without the laws above | What a real phone does                          |
| Mistakes on purpose                      | `pnpm test:mutation`   | Each of the planted mistakes makes a test fail, twice                                                                                                                      | A mistake that nobody planted                   |
| Types                                    | `pnpm test:contracts`  | Each wrong use is refused with the message on record, on TypeScript 6 and 7                                                                                                | An older TypeScript                             |
| No `any`                                 | `pnpm test:any`        | None of the public names, their types and their answers is `any`                                                                                                           |                                                 |
| A page in a browser                      | `pnpm test:browser`    | A page from a server, StrictMode, a reload, two tabs, and the React Compiler                                                                                               | Safari itself, see below                        |
| Beside the real libraries                | `pnpm test:unit`       | One app from Tact, Chime, Iris, Perk, Beacon, Anchor, Trace and Flare                                                                                                      | Their servers and SDKs. Those are stand-ins     |
| React Native's renderer                  | `pnpm test:native`     | The example over the stand-ins that AsyncStorage and MMKV bring along                                                                                                      | A phone. The renderer runs in Node              |
| Metro and Hermes                         | `pnpm test:metro`      | Metro finds every file for iOS and for Android, and Hermes compiles them                                                                                                   | That the app runs, see below                    |
| The packages, installed from their files | `pnpm test:package`    | They install, compile on TypeScript 6 and 7, run in Node, render on a server, and are as small as they say                                                                 | A phone                                         |
| This documentation                       | `pnpm verify:snippets` | Every sample compiles, and every sample that is a test passes                                                                                                              | That the sentences around them are true         |

The core has 6.8 KB, minified and compressed, and React adds 0.5 KB.

## Which browsers

| Browser                      | What ran in it                                                                                           | When       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- | ---------- |
| Chromium, from Playwright    | All ten stories, and hidden tabs by hand                                                                 | 2026-12-25 |
| Firefox 162, from Mozilla    | All ten stories, and hidden tabs by hand                                                                 | 2026-12-25 |
| WebKit 2.52, as in GTK apps  | All ten stories, and hidden tabs by hand                                                                 | 2026-12-25 |
| Safari on a Mac or an iPhone | Nothing yet. It has the same engine as the line above, and other rules for what sleeps in the background |            |

Hidden tabs were real ones, with another tab in front. All three did the same: nothing opens while nobody looks. If somebody is back within eleven seconds, the popup comes then. If not, nothing was used up.

## Which phones

A program tapped through [the app for this](https://github.com/priemskiyyy/tact/tree/main/examples/expo), a release build, and compared the record with what was on the screen. On the two real phones it did the same on 2026-12-29, and the card of the store was looked at on 2026-12-28. There the app had its record readable for the program and other keys in the storages, and on the iPhone another bundle identifier, because of the signing.

| Step                                                     | Android 12, emulator                                                   | Android 16, emulator                | Samsung Galaxy A14, Android 15                                                           | iPhone 12 Pro, iOS 18.3                                      |
| -------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| A button opens premium while another sheet is open       | It comes 2 ms after the other one closed                               | The same                            | It comes 1 ms after the other one closed, and is on the screen                           | It comes in the same millisecond, and is on the screen       |
| Back, or a swipe down on an iPhone                       | `later`                                                                | `later`                             | `later`                                                                                  | `later`                                                      |
| Locked in the pause, and unlocked after a minute         | Nothing opens, and the next good moment does                           | The same, with a pause of 8 seconds | Not done                                                                                 | Not done                                                     |
| Away in the pause, and back after seconds                | It comes about a second after they are back, with a pause of 8 seconds | The same                            | Not done                                                                                 | Not done                                                     |
| Killed with a sheet open                                 | Counted, and asked again a minute later, over both storages            | The same, over MMKV                 | Counted, and not asked again within the minute                                           | The same                                                     |
| Ended and opened again, over both storages               |                                                                        |                                     | `Why?` says the same as before for all three                                             | The same                                                     |
| Turned, dark, and with larger text while a sheet is open | It stays, and counts once                                              | The same                            | Not done                                                                                 | Not done                                                     |
| A clock that is a year ahead for a while                 | Leaves no trace                                                        | The same                            | Not done                                                                                 | Not done                                                     |
| The card of the store                                    | No store there, so it never came                                       | The same                            | The record says `shown`, and **there is no card**: the app did not come from Google Play | It came, in a build from Xcode, and no other popup was on it |

The emulators ran on 2026-12-26. One of them was slow: it told the app seconds later that the phone is locked. So with the usual pause of one second a sheet still opened on the dark screen, and somebody who unlocks the phone finds it there.

## The list for real phones

[An app for this](https://github.com/priemskiyyy/tact/tree/main/examples/expo) waits for seconds instead of days, runs over AsyncStorage and over MMKV, and writes down everything. [Its README](https://github.com/priemskiyyy/tact/blob/main/examples/expo/README.md#what-only-a-phone-shows) says what to do on an iPhone and on an Android phone. Write down the date, the device, the version and what was seen, also when it was as expected.

What we would like to know most:

1. **What does an iPhone do with the pause while it is locked?** The timers of React Native run on there for some seconds, so Tact asks whether the app is in front. Whatever takes more than eleven seconds after the pause does not come any more. That number is a guess. It is also as long as a good moment waits for the screen that draws.
2. **Does another iOS open a sheet while another one closes?** 18.3 does. If one refuses, the record says `shown`, and nobody saw it.

## What we know, and leave

- **An `about` that goes back to an old value is asked anew.** Versions do not go back. An experiment might.
- **Each device counts for itself**, unless your storage is a server.
- **Somebody who sets the clock forward** sees the next popup earlier. So does a phone that was years in the past for a while, because what it asked before then counts as asked at that time.
- **Deleting an account while the storage hangs** can take 30 seconds. Each of three things that have to go gets its own ten seconds, because that data must not stay.
- **A phone that kills the app during the very first sign-in** can leave what the guest did in two places, for the length of one write. If somebody else signs in next, they get it, too. If the same person comes back, everything is as it should be.
- **A storage that never answers** keeps everybody from being asked, also about what is urgent. They may have said no, and nobody can know.
- **`shown` of a rating means that the store was asked.** It says nothing back. In an app that did not come from Google Play the record says `shown`, and no card is there.
- **Tact does not know when the card of a store closes.** For ten seconds nothing else comes, not even what is urgent. After that the `gap` keeps the next one away, but not one that is urgent.
- **`attack` does not know how often you release**, unless [you say so](./testing.md#five-people-and-a-year). An urgent update is asked anew for each version.
- **Two windows that somebody sees both, and a good moment in both within the same two milliseconds.** Both ask, and one count is lost, because a browser takes a moment to tell one window what the other one wrote. Tried in Chrome, 20 times each: 0 ms apart both asked 20 times, 1 ms apart 8 times, 2 ms apart twice, and from 5 ms on never. A tab in the background asks nobody.
