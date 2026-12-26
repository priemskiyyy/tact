---
title: Troubleshooting
description: "When a popup does not come, comes too often, or comes at a bad time."
---

# Troubleshooting

Ask Tact first. `await tact.explain()` says for each popup why it does not come, and [the table](./rules.md#why-it-does-not-come) says what each `rule` means. [A panel](./recipes.md#a-panel-for-development) shows it on the device.

## It never comes

| `rule`         | Look at                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `start`        | `tact.start()` was not called                                                                                                                          |
| `subscribe`    | The component with `useAsk` is not mounted, a `Suspense` around it is still loading, or the tab or the app is in the background. A rating needs it too |
| `about`        | `about` gives `null`. An update is often still loading: [say the moment again](./replacing-guards.md#what-only-a-hook-knows) when it is there          |
| `when`         | `when` gives `false`, throws, or takes longer than ten seconds. The last two go to `onError`                                                           |
| `after`        | Nobody calls `tact.moment(…)` with this name, or not often enough                                                                                      |
| `grace`        | It is the first day. In development, write `grace: "0ms"` while you look. An empty storage starts it anew                                              |
| `gap`, `every` | Something was shown not long ago. `it broke less than 1h ago` means that a `run` failed                                                                |
| `quiet`        | `why` says who is quiet. A function that `quiet` gave back was never called, or the clock of the phone is wrong                                        |
| `over`         | It was answered, or came often enough. `tact.forget()` starts anew                                                                                     |

It says `ready`, and still nothing comes? Then it waits for the next good moment. `ready` alone opens nothing.

An `about` that gives something else each time you read it, such as a random number, never comes either. What was chosen is over by the time it would be shown.

Something else wins each time? The order in `asks` is the order in which they win. [`attack`](./testing.md#five-people-and-a-year) says `never comes` when that happens for a whole year.

## `explain` says `shown`, and nothing is on the screen

Something closed the dialog, and nobody told Tact. So it is still open, and nothing else ever comes. Look for a button without `answer`, and for a provider that closes dialogs by itself: with a tap beside it, with Escape or with the back button. All of these are `answer("later")`. [A test that presses each button](./testing.md#every-popup-on-the-screen) finds the first kind.

## TypeScript complains about the component with `useAsk`

`Property 'about' does not exist`, or a `NonExhaustiveError` in a `match` that has them all? Look into the file with `new Tact` first. One wrong word there, such as `after: { opened: "5d" }`, and the types of all popups are gone. TypeScript says that too, but last.

## It comes again after a restart

- **The storage forgets.** Test it with [`attackStorage`](./testing.md#a-storage-of-your-own).
- **`start` gets another id each time.** Take the id of the account, and not the one of the session.
- **`about` gives something new each time**, such as the date of today.

## It comes at a bad time

- On top of a dialog: [be quiet while your dialogs are open](./react.md#be-quiet).
- In the middle of something: the good moment is too early. Name the end of a thing, and not its beginning.
- Some seconds after the good moment: `when` is slow. Read what you know already instead of asking a server.

## `onError` says

| Message                                                 | Means                                                                                                                                                     |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nobody draws "…". Mount the component with useAsk`     | A button called `show` where no component draws                                                                                                           |
| `"…" has nothing to ask about, and stays closed`        | A button called `show`, and `about` gave `null`                                                                                                           |
| `"…" has nothing to ask about, so nobody can answer it` | `answer` was called while `about` gave `null`. Nothing is written down                                                                                    |
| `"…" has a run that is not there`                       | `run` is `undefined`, such as on a platform without a rating. Leave the whole ask out there                                                               |
| `the storage took longer than 10s`                      | It did not answer. Tact goes on without it, and tries again with what comes next                                                                          |
| `the storage says yes, and keeps what it had`           | A write did nothing, and nobody said so. Look for a `try` with an empty `catch` around your storage, or for one that is full                              |
| `"…" is shown by the system, and by no button`          | A rating cannot be shown by hand                                                                                                                          |
| `2 components draw, so "…" is there more than once`     | Two components call `useAsk`. Call it in one                                                                                                              |
| `there is no moment "…"`                                | A name that no type checked, such as one from a server                                                                                                    |
| `"when" of "…" took longer than 10s`                    | It counts as a no this time                                                                                                                               |
| An error of your storage                                | It is full, locked or broken. You hear it once, and again after it worked in between. Nobody is asked until it can write again, except for what is urgent |

## `useTact was called outside the TactProvider`

The hook runs above the provider, or the app has two copies of `@priemskiyyy/tact-react`. `pnpm why @priemskiyyy/tact-react` says which.

In a test it means that the test renders a component with `useQuiet` or `useAsk` and no provider. Put one around it, or [be quiet without the hook](./react.md#be-quiet).

## The types know no names

`useAsk` gives `string` as the name: `Register` is missing, or it is a `type`. It has to be an `interface`. A linter that turns interfaces into types breaks it without a word, so switch `consistent-type-definitions` off for that line.

## `readonly` moments

`moments: ["opened", "saved"] as const` is refused, because the list is not `readonly` in the options. Write it without `as const`: the names are kept. A list from another file goes in as a copy, `moments: [...MOMENTS]`.
