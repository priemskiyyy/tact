# Tact

**Decides which popup may interrupt somebody now, or none.** For React, React Native and anything else that draws. It draws nothing itself.

> Every sample on this page is compiled, and its test runs. Tact itself ran in Node, in Chrome, Firefox and WebKit, the engine of Safari, on Android in an emulator, and on a Samsung Galaxy A14 and an iPhone 12 Pro. **Nobody has locked a real phone in the pause, and nobody has seen it on another iOS than 18.3.** [What was checked, and what was not](docs/verification.md).

An app has an update to announce, wants to send notifications, sells something and would like a rating. Each of these popups is fine alone. Together they open on top of each other, on the first day, in the middle of a call, and again after somebody said no. Tact has one list for all of them, and picks one or none.

Install it:

```sh
pnpm add @priemskiyyy/tact @priemskiyyy/tact-react
```

The examples match the popup with [`ts-pattern`](https://github.com/gvergnaud/ts-pattern), and `src/` is an alias for your own folder. You need neither.

Write down what may be asked, once:

```ts
// src/tact.ts
import { Tact } from "@priemskiyyy/tact";
import { shop } from "src/shop";

export const tact = new Tact({
  // Good things that happen. Only then may somebody be asked.
  moments: ["opened", "saved"],
  // The first one that may, wins.
  asks: {
    update: { about: shop.findUpdate, every: "31d", times: 3, isUrgent: true },
    premium: {
      after: { saved: 5 },
      when: () => shop.access === "denied",
      every: "14d",
      times: 3,
    },
    rating: {
      after: { opened: "3 days" },
      when: shop.canRate,
      every: "122d",
      run: shop.requestRating,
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

Draw them in one component. A popup that nobody draws does not compile:

```tsx
// src/Asks.tsx
import { useAsk } from "@priemskiyyy/tact-react";
import { Dialog } from "src/Dialog";
import { shop } from "src/shop";
import { match } from "ts-pattern";

export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "update" }, ({ about, answer }) => (
      <Dialog
        title={`Version ${about} is here`}
        onYes={() => {
          shop.openStore();
          answer("yes");
        }}
        onNo={() => answer("no")}
        onClose={() => answer("later")}
      />
    ))
    .with({ name: "premium" }, ({ answer }) => (
      <Dialog
        title="Everything, without ads"
        onYes={() => answer("yes")}
        onNo={() => answer("no")}
        onClose={() => answer("later")}
      />
    ))
    // The rating is not in the type. The system shows it, and there is nothing to draw.
    .exhaustive();
```

**Where you mount it is where a popup may appear.** While it is not mounted, nothing comes by itself and nothing is used up, a rating included:

```tsx
// src/App.tsx
import { TactProvider } from "@priemskiyyy/tact-react";
import { Asks } from "src/Asks";
import { Editor } from "src/Editor";
import { tact } from "src/tact";

tact.start();
tact.moment("opened");

export const App = () => (
  <TactProvider tact={tact}>
    <Editor />
    <Asks />
  </TactProvider>
);
```

Then say what happens:

```tsx
// src/Editor.tsx
import { useQuiet, useTact } from "@priemskiyyy/tact-react";
import { useState } from "react";

export const Editor = () => {
  const { moment, show } = useTact();
  const [isCalling, setIsCalling] = useState(false);

  // Nothing comes in a call, not even what is urgent.
  useQuiet(isCalling ? "call" : null);

  return (
    <>
      <button onClick={() => moment("saved")}>Save</button>
      <button onClick={() => setIsCalling(!isCalling)}>Call</button>
      {/* Somebody asked for it, so no rule holds it back. It counts all the same. */}
      <button onClick={() => show("premium")}>Go premium</button>
    </>
  );
};
```

And let five people live a year with your rules, in a test:

```ts
// src/tact.test.ts
import { attack } from "@priemskiyyy/tact/testing";
import { tact } from "src/tact";
import { expect, test } from "vitest";

test("nobody is annoyed", async () => {
  expect(await attack(tact)).toEqual([]);
});
```

It complains in sentences: `somebody who always says later sees "premium" 52 times in a year. Give it times, or a longer every.`

<details>
<summary>The two files that stand for your own app</summary>

```ts
// src/shop.ts
export const shop: {
  access: "granted" | "denied" | "unknown";
  findUpdate: () => string | null;
  openStore: () => void;
  canRate: () => Promise<boolean>;
  requestRating: () => Promise<void>;
} = {
  access: "unknown",
  findUpdate: () => null,
  openStore: () => {},
  canRate: async () => false,
  requestRating: async () => {},
};
```

```tsx
// src/Dialog.tsx
type DialogProps = {
  title: string;
  onYes: () => void;
  onNo: () => void;
  onClose: () => void;
};

export const Dialog = ({ title, onYes, onNo, onClose }: DialogProps) => (
  <dialog open onClose={onClose}>
    <h2>{title}</h2>
    <button onClick={onYes}>Yes</button>
    <button onClick={onClose}>Later</button>
    <button onClick={onNo}>No</button>
  </dialog>
);
```

</details>

## What it takes care of

- **One at a time.** Only a button of yours replaces what is open, and the next one waits for days.
- **No is no.** Only something new, such as the next version, is asked anew. A button of yours still opens it, because somebody pressed it.
- **Nothing is used up unseen.** Where nobody draws, nothing comes. What comes is written down first, so whoever closes the app instead of answering was asked too.
- **Never at a bad time.** It waits for a good moment and a second of calm. You say when there is a call, a payment or another dialog, and nothing comes until that is over.
- **A rating follows the rules of the stores.** A button for it does not compile, because Apple and Google forbid it.
- **Mistakes do not compile, or fail when the app starts.** [All of them, with their messages](packages/core/contracts.messages.txt).
- **It never throws at you.** A storage that is full, locked or broken goes to `onError`. Until it works again nobody is asked, except about what is urgent. Only a wrong rule throws, when the app starts.

## Packages

| Package                                     | What it is                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [`@priemskiyyy/tact`](packages/core)        | The core. It depends on nothing. `/testing` has a clock, a year in a moment and the critics |
| [`@priemskiyyy/tact-react`](packages/react) | The provider and three hooks, for the web and for React Native                              |

Coding agents find a skill in the core: [add a popup](packages/core/skills/add-a-popup/SKILL.md).

## Documentation

- [What Tact is](docs/index.md) and [how to start](docs/getting-started.md)
- [The rules](docs/rules.md), word by word, and why a popup does not come
- [React](docs/react.md), the provider and the hooks
- [Testing](docs/testing.md), with a year in a moment and a crowd
- [Recipes](docs/recipes.md), for ratings, storages, an update, a paywall, analytics and a panel
- [Replacing guards](docs/replacing-guards.md), for an app that has popups already
- [Troubleshooting](docs/troubleshooting.md), when it does not come, or comes too often
- [What was checked](docs/verification.md), and the list for real phones

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says how the repository works.
