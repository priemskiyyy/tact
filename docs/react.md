---
title: React
description: "The provider and three hooks, for the web and for React Native, and how to go without them."
---

# React

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";

const latest = { version: "2.5" };

export const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    update: { about: () => latest.version, every: "31d", times: 3 },
    survey: { after: { saved: 3 } },
  },
  storage: localStorage,
});

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: typeof tact;
  }
}
```

`Register` tells the hooks about your popups. Without it every string is a name, and `match` cannot say that one is missing.

| Hook               | Gives                                                                        |
| ------------------ | ---------------------------------------------------------------------------- |
| `useAsk()`         | What to draw now, or `null`                                                  |
| `useTact()`        | The Tact of the provider: `moment`, `show`, `quiet`, `answer` and the others |
| `useQuiet("call")` | Nothing. It is quiet while the component is mounted, and `null` is not quiet |

The provider starts nothing and disposes nothing. Call `tact.start()` where your app starts.

## Draw

Call `useAsk` in **one** component, and draw everything there:

```tsx
// src/Asks.tsx
import { useAsk } from "@priemskiyyy/tact-react";
import { match } from "ts-pattern";

export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "update" }, ({ about, answer }) => (
      <dialog open>
        Version {about} is here.
        <button onClick={() => answer("later")}>Later</button>
      </dialog>
    ))
    .with({ name: "survey" }, ({ answer }) => (
      <dialog open>
        Do you have a minute?
        <button onClick={() => answer("no")}>No</button>
      </dialog>
    ))
    .exhaustive();
```

- `about` has the type that your `about` gives. A popup without one has no `about`.
- **The answer unmounts the dialog.** If yours has an animation for closing, play it first, and answer when it is over. Or let a provider hold it, [as below](#dialogs-that-a-call-opens).
- An `answer` that comes twice does nothing the second time.
- If the component goes away while something is open, that counts as `"later"`.
- **A screen that another one covers is still mounted.** A navigator such as React Navigation keeps the one below, and a popup would come over the one above. Mount yours only while its screen is in front: `useIsFocused() ? <Asks /> : null`. Or let the screen above be quiet.

A popup that you forgot does not compile. This one draws no survey:

```tsx expect-error=TS2349
import { useAsk } from "@priemskiyyy/tact-react";
import { match } from "ts-pattern";
import type { tact } from "src/tact";

export type Registered = typeof tact;

export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "update" }, () => <p>Update</p>)
    .exhaustive();
```

## Be quiet

```tsx
import { useQuiet } from "@priemskiyyy/tact-react";
import { useState } from "react";

export const Checkout = () => {
  const [step, setStep] = useState<"address" | "payment">("address");

  useQuiet(step === "payment" ? "payment" : null);

  return <button onClick={() => setStep("payment")}>Pay</button>;
};
```

**Your other dialogs should be quiet too**, or Tact opens a popup on top of them. If all of them go through one component, that is one line:

```tsx
import { useQuiet } from "@priemskiyyy/tact-react";
import type { PropsWithChildren } from "react";

type DialogsProps = PropsWithChildren<{ dialogs: { id: string }[] }>;

export const Dialogs = ({ children, dialogs }: DialogsProps) => {
  useQuiet(dialogs.length > 0 ? "dialog" : null);

  return children;
};
```

If your popups are drawn through the same component, its own dialog makes it quiet. That is fine: only one is open at a time anyway.

If many of your tests render that component, `useQuiet` wants a `TactProvider` in each of them. Your own `tact` needs none:

```tsx
import { useEffect } from "react";
import type { PropsWithChildren } from "react";
import { tact } from "src/tact";

type DialogsProps = PropsWithChildren<{ dialogs: { id: string }[] }>;

export const Dialogs = ({ children, dialogs }: DialogsProps) => {
  const hasDialog = dialogs.length > 0;

  useEffect(() => {
    if (!hasDialog) {
      return;
    }

    return tact.quiet("dialog");
  }, [hasDialog]);

  return children;
};
```

## Dialogs that a call opens

Many apps have one place that draws all dialogs, and a call such as `open(<Dialog />)`. It plays the animation when one closes. Then give it what Tact chose, in an effect:

```tsx
// src/dialogs.ts
import type { ReactNode } from "react";

/** Stands for your own. Both functions have to stay the same between two renders. */
export declare const useDialogs: () => {
  open: (dialog: ReactNode) => void;
  close: () => void;
};
```

```tsx
// src/asks/Asks.tsx
import { useAsk } from "@priemskiyyy/tact-react";
import { useEffect } from "react";
import { AskContent } from "src/asks/AskContent";
import { useDialogs } from "src/dialogs";

export const Asks = () => {
  const ask = useAsk();
  const { open, close } = useDialogs();

  useEffect(() => {
    if (ask === null) {
      return;
    }

    open(<AskContent ask={ask} />);

    return close;
  }, [ask, open, close]);

  return null;
};
```

`AskContent` is the `match` from above, and every button only calls `answer`:

```tsx
// src/asks/AskContent.tsx
import type { useAsk } from "@priemskiyyy/tact-react";
import { match } from "ts-pattern";

type AskContentProps = { ask: NonNullable<ReturnType<typeof useAsk>> };

export const AskContent = ({ ask }: AskContentProps) =>
  match(ask)
    .with({ name: "update" }, ({ about, answer }) => (
      <button onClick={() => answer("later")}>Version {about}</button>
    ))
    .with({ name: "survey" }, ({ answer }) => (
      <button onClick={() => answer("no")}>No survey</button>
    ))
    .exhaustive();
```

- After the answer the effect calls `close`, and your provider plays the animation. Until that is over the provider is quiet, so nothing else comes on top of it.
- It closes too when somebody else signs in, or when the screen with `Asks` is gone.
- Do not close it in the buttons yourself. The effect does it, and once is enough.
- **Can your provider close a dialog by itself**, with a tap beside it, with Escape or with the back button? Then let it tell you, and answer `"later"`. Otherwise the dialog is gone and Tact does not know. Nothing else ever comes then, and `show` opens nothing, because for Tact it is open already.

## A server

`useAsk` gives `null` on a server and in the first render of its page. Make the Tact with a `storage` that does not touch `localStorage` while the module loads:

```ts
import { Tact } from "@priemskiyyy/tact";

export const tact = new Tact({
  moments: ["saved"],
  asks: { survey: { after: { saved: 3 } } },
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  },
});
```

Call `start` only in the browser, in the entry of your client.

## Without React

`now` and `subscribe` are all that something else needs:

```ts
import { tact } from "src/tact";

const draw = () => {
  const ask = tact.now();

  document.title = ask === null ? "Quotes" : `Quotes: ${ask.name}`;
};

const stop = tact.subscribe(draw);

draw();
stop();
```

Subscribe only while you can really draw. Without a listener nothing comes by itself, because nobody would see it. When the last one stops listening and nobody else begins at once, an open popup counts as closed without an answer.

A part of the page that is only hidden for a while can say so. Then nothing comes by itself, and what is open waits:

```ts
import { tact } from "src/tact";

const page = document.querySelector("main");

tact.subscribe(() => {}, { isHidden: () => page?.hidden !== false });
```

`useAsk` does that for you in three cases:

- **A `Suspense` around it is loading.** So a popup may load its own code or its prices, however long that takes.
- **The tab is in the background.** Nobody is asked where nobody looks.
- **The phone is locked, or shows another app or a dialog of its own.** React Native calls that `background` and `inactive`.

A good moment waits up to eleven seconds for whoever is hidden. If they are back by then, the popup comes after the usual pause. If not, nothing is used up.
