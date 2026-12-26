/** Calls the app at once. It may throw, and an `async` function that breaks later is the same problem. */
export const callOut = async (run: () => unknown) => {
  await run();
};
