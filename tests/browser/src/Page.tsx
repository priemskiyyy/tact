import { useTact } from "@priemskiyyy/tact-react";
import { Profiler, Suspense, useState } from "react";
import { Asks } from "src/Asks";
import { Call } from "src/Call";
import { Loading } from "src/Loading";
import { seen } from "src/tact";

const countAsks = () => {
  seen.asks += 1;
};

/** Data that takes longer than the pause after a good moment. */
const load = () =>
  new Promise<string>((resolve) => {
    setTimeout(() => {
      resolve("Loaded");
    }, 2_500);
  });

export const Page = () => {
  const { moment, show } = useTact();
  const [isCalling, setCalling] = useState(false);
  const [hasAsks, setAsks] = useState(true);
  const [text, setText] = useState<Promise<string> | null>(null);

  return (
    <main>
      <button onClick={() => moment("saved")}>Save</button>
      <button onClick={() => show("premium")}>Go premium</button>
      <button onClick={() => setCalling((is) => !is)}>Ring</button>
      <button onClick={() => setAsks((is) => !is)}>Mount</button>
      {isCalling ? <Call /> : null}
      <button onClick={() => setText(load())}>Load</button>
      <Suspense>
        <Loading text={text} />
        {hasAsks ? (
          <Profiler id="asks" onRender={countAsks}>
            <Asks />
          </Profiler>
        ) : null}
      </Suspense>
    </main>
  );
};
