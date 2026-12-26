import { useAsk } from "@priemskiyyy/tact-react";
import { match } from "ts-pattern";

/** Draws whatever may come. */
export const Asks = () =>
  match(useAsk())
    .with(null, () => undefined)
    .with({ name: "news" }, ({ answer }) => (
      <dialog open aria-label="News">
        <button onClick={() => answer("later")}>Later</button>
      </dialog>
    ))
    .with({ name: "premium" }, ({ answer }) => (
      <dialog open aria-label="Premium">
        <button onClick={() => answer("no")}>No</button>
      </dialog>
    ))
    .exhaustive();
