import {
  attack,
  attackStorage,
  createTestTact,
  stress,
} from "@priemskiyyy/tact/testing";
import {
  TactProvider,
  useAsk,
  useQuiet,
  useTact,
} from "@priemskiyyy/tact-react";
import { renderToString } from "react-dom/server";
import { storage, tact } from "./tact.js";
import type { Name } from "./tact.js";

// An app that uses the packed packages. scripts/verify-packages.mjs compiles and runs it.

const TEXTS = {
  update: (version: string) => `There is ${version}`,
  premium: () => "Go premium",
} satisfies { [One in Name]: (about: string) => string };

const Asks = () => {
  const ask = useAsk();

  if (ask === null) {
    return <p>Nothing</p>;
  }

  if (ask.name === "update") {
    return (
      <button onClick={() => ask.answer("no")}>
        {TEXTS.update(ask.about)}
      </button>
    );
  }

  return (
    <button onClick={() => ask.answer("later")}>{TEXTS[ask.name]()}</button>
  );
};

const Screen = () => {
  const { moment, show } = useTact();

  useQuiet("call");

  return <a onClick={() => moment("saved")} onBlur={() => show("premium")} />;
};

const said: string[] = [
  renderToString(
    <TactProvider tact={tact}>
      <Asks />
      <Screen />
    </TactProvider>,
  ),
];

// The app itself, with its own timers.
const drawn = Promise.withResolvers<string>();

tact.subscribe(() => {
  const open = tact.now();

  if (open !== null) {
    drawn.resolve(open.name);
    open.answer("no");
  }
});

await tact.start("somebody");
tact.moment("opened");
said.push(await drawn.promise);
await tact.flush();

const { update, premium, rating } = await tact.explain();

said.push(update.status, premium.status, rating.status);
await tact.dispose();
said.push([...storage.all.keys()].join());

const month = await createTestTact(tact, { about: { update: () => null } });
const seen = await month.live({ days: 30, each: ["opened", "saved"] });

said.push(seen.map(({ ask, day }) => `${ask} ${day}`).join());
said.push(`${(await attack(tact)).length} complaints`);
said.push(`${(await attackStorage(() => storage)).length} about the storage`);

const { asks, findings } = await stress(tact, { people: 5, days: 30 });

said.push(`${findings.length} findings, ${asks.premium.reach > 0}`);
console.log(said.join(" | "));
