# Contributing

Use Node 22.18, 24.11 or 26 and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, then `pnpm check` before you submit a change, and read its output.

## Where things are

| Folder                      | What                                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `packages/core/src/rules`   | What decides. No clock, no promise and no storage                             |
| `packages/core/src/Tact.ts` | Everything with time: the pause, the storage, whoever draws                   |
| `packages/core/src/testing` | `/testing`. `isAllowed.ts` is the second version of the rules                 |
| `packages/core/src/laws`    | The proof: random lives, and both versions of the rules have to agree         |
| `packages/react`            | The provider and the hooks                                                    |
| `tests`                     | A page in real browsers, and one app beside the real sibling libraries        |
| `examples/expo`             | The app for a real phone                                                      |
| `scripts`                   | One file for each check, and `mutants.mjs` with the mistakes that are planted |

## When you change a rule

1. Write the test first, and see it fail.
2. Change the file in `rules`.
3. Change `isAllowed.ts` too, **in its own way**. It reads the diary, and does not know the summary. Whoever copies from one into the other has one version of the rules, and the proof proves nothing.
4. Plant the mistake that you were afraid of in `scripts/mutants.mjs`.
5. `pnpm check`, and `pnpm test:lives` for a few minutes.

## When you change `internal/Memory.ts`

What goes wrong there needs a rare life. One mistake got through everything else and took 56,300 of them, so run many more, with a seed of your own:

```sh
TACT_LIVES=200000 TACT_SEED=$(date +%s) pnpm exec vitest run packages/core/src/laws/late
```

It takes little more than a minute.

A sample in the documentation that starts with `// src/….test.ts` runs, so what it expects is true.
