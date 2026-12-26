/** What a record holds under this name. Something may be called "constructor", and every object has one of those. */
export const findOwn = <Value>(
  all: { [name: string]: Value },
  name: string,
): Value | undefined => {
  if (!Object.hasOwn(all, name)) {
    return undefined;
  }

  return all[name];
};
