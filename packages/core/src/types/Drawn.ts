/**
 * The names of the asks that a component draws. An ask with `run` is not one of
 * them, because the system draws it.
 *
 * @example
 * ```ts
 * type Name = Drawn<typeof asks>;
 * ```
 */
export type Drawn<All> = Extract<
  keyof {
    [
      Name in keyof All as All[Name] extends { run: unknown } ? never : Name
    ]: true;
  },
  string
>;
