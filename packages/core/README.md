# @priemskiyyy/tact

The core of [Tact](https://github.com/priemskiyyy/tact): decides which popup may interrupt somebody now, or none. It depends on nothing and draws nothing.

> Not published yet, and not seen on a real phone or on iOS. [What was checked](https://github.com/priemskiyyy/tact/blob/main/docs/verification.md).

```ts
import { Tact } from "@priemskiyyy/tact";

const tact = new Tact({
  moments: ["opened", "saved"],
  asks: {
    survey: { after: { opened: "3 days" } },
    premium: { after: { saved: 5 }, every: "14d", times: 3 },
  },
  storage: localStorage,
});

// Whoever draws it. Without one nothing comes by itself, because nobody would see it.
tact.subscribe(() => {
  const ask = tact.now();

  if (ask !== null && confirm(ask.name)) {
    ask.answer("yes");
  }
});

await tact.start();

// Something good happened. A second later a popup may come, and mostly none does.
tact.moment("saved");
```

`@priemskiyyy/tact/testing` lives through months in a moment, with your own rules:

```ts
import { attack, createTestTact, stress } from "@priemskiyyy/tact/testing";
import { Tact } from "@priemskiyyy/tact";

const tact = new Tact({
  moments: ["saved"],
  asks: { premium: { after: { saved: 5 }, every: "14d", times: 3 } },
  storage: localStorage,
});

// What five people would complain about after a year. Empty is good.
const complaints = await attack(tact);

// What one person sees, and on which day.
const month = await createTestTact(tact);
const seen = await month.live({ days: 30, each: ["saved"] });

// What becomes of a hundred random people.
const { asks } = await stress(tact);

console.log(complaints, seen, asks.premium.reach);
```

[The rules](https://github.com/priemskiyyy/tact/blob/main/docs/rules.md) word by word, [testing](https://github.com/priemskiyyy/tact/blob/main/docs/testing.md) and [recipes](https://github.com/priemskiyyy/tact/blob/main/docs/recipes.md). For React there is [`@priemskiyyy/tact-react`](https://github.com/priemskiyyy/tact/tree/main/packages/react).

Coding agents find a skill in `skills/add-a-popup`.
