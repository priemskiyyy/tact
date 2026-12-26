import { useAsk } from "@priemskiyyy/tact-react";
import { AskSheet } from "src/components/AskSheet";
import { match } from "ts-pattern";

/** Everything that may come by itself. The rating is not in the type, because the phone draws it. */
export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "notifications" }, ({ answer }) => (
      <AskSheet
        onAnswer={answer}
        title="A quote each morning?"
        yes="Yes, please"
      />
    ))
    .with({ name: "premium" }, ({ answer }) => (
      <AskSheet onAnswer={answer} title="All quotes" yes="Buy" />
    ))
    .exhaustive();
