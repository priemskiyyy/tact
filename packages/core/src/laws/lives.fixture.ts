const { env } = process;

export const LIVES = Number(env["TACT_LIVES"] ?? 1_500);

/** The same lives each time, so that a build does not break by chance. `pnpm test:lives` takes others. */
export const SEED = Number(env["TACT_SEED"] ?? 7);
