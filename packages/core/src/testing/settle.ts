import type { Tact } from "src/Tact";

/** Everything that was begun is done, also in a storage that is slow: `flush` goes on for as long as something new gets into the line. */
export const settle = async (tact: Pick<Tact, "flush" | "options">) => {
  // A look has a few steps, and one more for each `when` that is a promise.
  const steps = 40 + 10 * Object.keys(tact.options.asks).length;

  const rest = async () => {
    for (let step = 0; step < steps; step += 1) {
      await Promise.resolve();
    }
  };

  await rest();
  await tact.flush();
  await rest();
};
