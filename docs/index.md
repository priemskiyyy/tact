---
title: What Tact is
description: "Decides which popup may interrupt somebody now, or none."
---

# Tact

**Decides which popup may interrupt somebody now, or none.** For React, React Native and anything else that draws. It draws nothing itself.

::: tip Seen on two real phones
Everything here runs in Node, in Chrome, Firefox and WebKit, on Android in an emulator, and on a Samsung Galaxy A14 and an iPhone 12 Pro. Nobody has locked a real phone in the pause, or seen another iOS than 18.3. [What was checked](./verification.md) says more.
:::

## Why it exists

Most popups are written alone, each in its own component with its own date in its own key of the storage. Then they meet:

| What happens                                                  | What it is like                                 |
| ------------------------------------------------------------- | ----------------------------------------------- |
| An update is there, and notifications were refused a week ago | Two dialogs open on top of each other           |
| The popup opens when a screen appears                         | Somebody wanted to do something, and has to tap |
| "Not now" is remembered until the app starts again            | The same question each morning                  |
| The date is written after the answer                          | Whoever closes the app is asked again each time |
| A call begins while the paywall is loading                    | The paywall lies on top of the call             |
| The rating has a button                                       | The store may show nothing, and forbids it      |

None of these is a mistake of one popup. Somebody has to know all of them, and that is all that Tact does.

## How it decides

1. Something good happens, and you say so: `tact.moment("saved")`.
2. It is calm for a second.
3. The first popup in your list that may come, comes. Most of the time that is none.

Then nothing else comes for three days.

## What it is not

It has no dialogs, no tours and no toasts, because you have a design system already. It has no targeting, no experiments and no server. It sends no push messages. It decides, and you draw.

[Get started](./getting-started.md), read [what each rule means](./rules.md), or see [how to replace what you have](./replacing-guards.md).
