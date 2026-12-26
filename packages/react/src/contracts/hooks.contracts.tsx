// Typechecked, never run: the hooks with the Tact of an app registered.
import { match } from "ts-pattern";
import { expectTypeOf } from "vitest";
import { Tact } from "@priemskiyyy/tact";
import type { Answer } from "@priemskiyyy/tact";
import { createTestTact } from "@priemskiyyy/tact/testing";
import { TactProvider } from "src/context/TactProvider";
import { createShop } from "src/hooks/hooks.fixture";
import { useAsk } from "src/hooks/useAsk";
import { useQuiet } from "src/hooks/useQuiet";
import { useTact } from "src/hooks/useTact";
import type { RegisteredTact } from "src/types/RegisteredTact";

const { tact } = createShop();

declare module "src/types/Register" {
  interface Register {
    tact: ReturnType<typeof createShop>["tact"];
  }
}

expectTypeOf<RegisteredTact>().toEqualTypeOf<typeof tact>();

export const Asks = () => {
  const ask = useAsk();

  // The rating is not here, because no component draws it.
  expectTypeOf<NonNullable<typeof ask>["name"]>().toEqualTypeOf<
    "update" | "survey" | "premium"
  >();

  return match(ask)
    .with(null, () => undefined)
    .with({ name: "update" }, ({ about, answer }) => {
      expectTypeOf(about).toEqualTypeOf<string>();
      expectTypeOf(answer).toEqualTypeOf<(said: Answer) => void>();

      return <button onClick={() => answer("yes")}>{about}</button>;
    })
    .with({ name: "survey" }, (survey) => {
      // @ts-expect-error -- The survey is about nothing.
      expectTypeOf(survey.about).toBeAny();

      return <button onClick={() => survey.answer("later")}>Later</button>;
    })
    .with({ name: "premium" }, ({ answer }) => (
      <button onClick={() => answer("no")}>No</button>
    ))
    .exhaustive();
};

export const Forgetful = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "update" }, ({ about }) => <p>{about}</p>)
    .with({ name: "survey" }, () => <p>survey</p>)
    // @ts-expect-error -- Nobody draws premium.
    .exhaustive();

export const Page = () => {
  const { moment, show, quiet, answer } = useTact();

  useQuiet("call");
  useQuiet(null);

  moment("saved");
  show("premium");
  answer("update", "yes");

  expectTypeOf(quiet("call")).toEqualTypeOf<() => void>();

  // @ts-expect-error -- There is no such moment.
  moment("svaed");

  // @ts-expect-error -- The system shows it, and no button may.
  show("rating");

  // @ts-expect-error -- There is no such answer.
  answer("premium", "maybe");

  // @ts-expect-error -- `null` is not quiet, and nothing is no reason.
  useQuiet();

  return null;
};

export const App = () => (
  <TactProvider tact={tact}>
    <Page />
  </TactProvider>
);

const { tact: inTest } = await createTestTact(tact);

export const InTest = () => (
  <TactProvider tact={inTest}>
    <Page />
  </TactProvider>
);

const another = new Tact({
  moments: ["opened"],
  asks: { survey: {} },
  storage: localStorage,
});

export const WithAnother = () => (
  // @ts-expect-error -- It is not the Tact that the app registered.
  <TactProvider tact={another}>
    <Page />
  </TactProvider>
);
