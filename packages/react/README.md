# @priemskiyyy/tact-react

The provider and the hooks of [Tact](https://github.com/priemskiyyy/tact), for React on the web and React Native.

> Not published yet, and not seen on a real phone or on iOS. [What was checked](https://github.com/priemskiyyy/tact/blob/main/docs/verification.md).

```tsx
import { Tact } from "@priemskiyyy/tact";
import {
  TactProvider,
  useAsk,
  useQuiet,
  useTact,
} from "@priemskiyyy/tact-react";

const tact = new Tact({
  moments: ["saved"],
  asks: { premium: { after: { saved: 5 }, every: "14d", times: 3 } },
  storage: localStorage,
});

declare module "@priemskiyyy/tact-react" {
  interface Register {
    tact: typeof tact;
  }
}

tact.start();

// Where you mount it is where a popup may appear.
const Asks = () => {
  const ask = useAsk();

  if (ask === null) {
    return null;
  }

  return <button onClick={() => ask.answer("later")}>{ask.name}</button>;
};

const Editor = ({ isCalling }: { isCalling: boolean }) => {
  const { moment } = useTact();

  // Nothing comes in a call.
  useQuiet(isCalling ? "call" : null);

  return <button onClick={() => moment("saved")}>Save</button>;
};

export const App = () => (
  <TactProvider tact={tact}>
    <Editor isCalling={false} />
    <Asks />
  </TactProvider>
);
```

- `useAsk()` is what to draw now, or `null`. Call it in one component.
- `useTact()` is the Tact of the provider: `moment`, `show`, `quiet`, `answer`.
- `useQuiet(why)` keeps it quiet while the component is mounted. `null` is not quiet.
- A server says `null`, and so does the first render of its page.

The provider starts nothing and disposes nothing. [More on React](https://github.com/priemskiyyy/tact/blob/main/docs/react.md).
