import type { About } from "src/types/About";
import type { Ask } from "src/types/Ask";

type Answers = {
  when: (() => boolean) | undefined;
  about: (() => About | null) | undefined;
  run: () => void;
};

/** The same ask, with answers of the test in place of those of the app. */
export const replaceAnswers = (
  ask: Ask,
  { when, about, run }: Answers,
): Ask => {
  const base = { ...ask, ...(ask.run && { run }) };

  if (base.when !== undefined) {
    return { ...base, when: when ?? base.when, ...(about && { about }) };
  }

  if (base.about !== undefined && about !== undefined) {
    return { ...base, about };
  }

  return base;
};
