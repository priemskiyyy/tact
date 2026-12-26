import assert from "node:assert/strict";
import { unlink, writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import js from "@eslint/js";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";

const eslint = new ESLint();

const core = "packages/core/src/lint-probe.ts";
const component = "packages/react/src/lint-probe.tsx";
const phone = "packages/react/src/lint-probe.native.ts";
const test = "packages/core/src/lint-probe.test.ts";
const contract = "packages/core/src/lint-probe.contracts.ts";

const shipped = [core, component, phone];

const syntax = "no-restricted-syntax";

// The shared rules, each linted once, in a test. Below, what ships is compared with it.
const generic = [
  ["debugger;", "no-debugger"],
  ["export const value: any = 1;", "@typescript-eslint/no-explicit-any"],
  ["export const value = 1 as number;", syntax, "Narrow, annotate"],
  ["export const value = [1] as const;", syntax, "Narrow, annotate"],
  ["export const value = <number>1;", syntax, "Narrow, annotate"],
  ["export const value = document.body!;", syntax, "Return early"],
  ["export enum Value { Ready }", syntax, "discriminated union"],
  ["switch (1) { default: break; }", syntax, "exhaustive never"],
  ["void Promise.resolve();", syntax, "Handle the promise"],
  ["void Promise.resolve();", "@typescript-eslint/no-floating-promises"],
  ["export class Value { id!: string; }", syntax, "Give it a value"],
  ["let value!: string; console.log(value);", syntax, "Give it a value"],
  ["export let value = 0; value ||= 1;", syntax, "explicit assignment"],
  ["export let value = 0; value &&= 1;", syntax, "explicit assignment"],
  ["export let value; value ??= 1;", syntax, "explicit assignment"],
  ["export type Value = { readonly id: string };", syntax, "frozen values"],
  ["export type Value = { readonly [key: string]: string };", syntax, "frozen"],
  ["export class Value { readonly id = 1; }", syntax, "private owner"],
  [
    "export class Value { constructor(readonly id: string) {} }",
    syntax,
    "private owner",
  ],
  [
    "export abstract class Value { abstract readonly id: string; }",
    syntax,
    "private owner",
  ],
  ["export class Value { readonly accessor id = 1; }", syntax, "private owner"],
  ['export type Value = { readonly [K in "a"]: string };', syntax, "mapped"],
  ['export type Value = { +readonly [K in "a"]: string };', syntax, "mapped"],
  ["export type Value = readonly string[];", syntax, "ordinary array"],
  ["export type Value = ReadonlyArray<string>;", syntax, "ordinary types"],
  ["export type Value = Readonly<{ id: 1 }>;", syntax, "ordinary types"],
  ["export type Value = ReadonlyMap<1, 1>;", syntax, "ordinary types"],
  ["export type Value = ReadonlySet<1>;", syntax, "ordinary types"],
  ["export * from 'src/index';", syntax, "public exports"],
  ["export type Value = { objectId: string };", syntax, "Group identifiers"],
  ["export type Value = { createdAt: number };", syntax, "Group identifiers"],
  ["export type Value = { timeoutMs: number };", syntax, "Group identifiers"],
  ['export type Value = { "objectId": string };', syntax, "Group identifiers"],
  ['export class Value { objectId = ""; }', syntax, "Group identifiers"],
  ["export const run = () => {}; run() && run();", syntax, "explicit if"],
  [
    "export function value(flag: boolean) { return flag ? 1 : 2; }",
    syntax,
    "Return early from an if",
  ],
  [
    "export const value = (flag: boolean) => flag ? 1 : 2;",
    syntax,
    "Use a block",
  ],
  ["import { value } from './value';", syntax, "src/ or public package"],
  ["export const value = import('./value');", syntax, "dynamic imports"],
  ["export type Value = import('./value').Value;", syntax, "imported types"],
  ["export { value } from './value';", syntax, "entry points"],
  ["export const value = [1].filter(Boolean).map(String);", syntax, "flatMap"],
  ["export const value = [1].map(String).filter(Boolean);", syntax, "flatMap"],
  [
    "export const value = new AbortController().signal.throwIfAborted();",
    syntax,
    "signal.aborted",
  ],
  ["export const value = AbortSignal.timeout(1);", syntax, "AbortController"],
  ["export const value = AbortSignal.abort();", syntax, "AbortController"],
  ["export const value = AbortSignal.any([]);", syntax, "AbortController"],
  [
    "// eslint-disable-next-line no-restricted-syntax\nexport const value = 1 as number;",
    syntax,
    "Narrow, annotate",
  ],
  [
    "export interface Value { id: string }",
    "@typescript-eslint/consistent-type-definitions",
  ],
  ["Promise.resolve(1);", "@typescript-eslint/no-floating-promises"],
  [
    "export const value = () => { [1].forEach(async () => {}); };",
    "@typescript-eslint/no-misused-promises",
  ],
  [
    "declare const input: any; export const value = input;",
    "@typescript-eslint/no-unsafe-assignment",
  ],
  [
    "declare const input: any; export const value = Math.abs(input);",
    "@typescript-eslint/no-unsafe-argument",
  ],
  [
    "declare const input: any; export const value = input();",
    "@typescript-eslint/no-unsafe-call",
  ],
  [
    "declare const input: any; export const value = input.property;",
    "@typescript-eslint/no-unsafe-member-access",
  ],
  [
    "declare const input: any; export const value = () => input;",
    "@typescript-eslint/no-unsafe-return",
  ],
  ["if (true) console.log(1);", "curly"],
  [
    "export function value(flag: boolean) { if (flag) { return 1; } else { return 2; } }",
    "no-else-return",
  ],
  [
    "export function value(flag: boolean) { if (flag) { return 1; } else if (!flag) { return 2; } }",
    "no-else-return",
  ],
  ...[
    "console.log(1);\nconst value = 1;\n\nconsole.log(value);",
    "const value = 1;\nconsole.log(value);",
    "let value = 1;\nconsole.log(value);",
    "const value = {\n  id: 1,\n};\nconst other = 2;\n\nconsole.log(value, other);",
    "console.log(1);\nif (true) {\n  console.log(2);\n}",
    "if (true) {\n  console.log(1);\n}\nconsole.log(2);",
    "export const value = () => {\n  console.log(1);\n  return 2;\n};",
  ].map((code) => [code, "padding-line-between-statements"]),
];

// What each override adds, in the files it governs.
const overrides = [
  ...[
    "import { storage } from 'expo-storage';\nexport const value = storage;",
    "import type { Register } from '@priemskiyyy/tact-react';\nexport type Value = Register;",
    "export const value = import('node:fs');",
    "export type Value = import('react').ReactNode;",
  ].map((code) => [core, code, syntax, "depends on nothing"]),
  ...[
    "import { match } from 'ts-pattern';\nexport const value = match;",
    "import { attack } from '@priemskiyyy/tact/testing';\nexport const value = attack;",
    "import { AppState } from 'react-native';\nexport const value = AppState;",
  ].map((code) => [component, code, syntax, "depend on React"]),
  [
    phone,
    "import { match } from 'ts-pattern';\nexport const value = match;",
    syntax,
    "on React Native",
  ],
  [
    component,
    "import { useState } from 'react';\n\nexport const useValue = (isOn: boolean) => {\n  if (isOn) {\n    useState(1);\n  }\n};\n",
    "react-hooks/rules-of-hooks",
  ],
  [
    component,
    "import { useMemo } from 'react';\n\nexport const useValue = (value: number) => {\n  return useMemo(() => value, []);\n};\n",
    "react-hooks/exhaustive-deps",
  ],
  ...shipped.flatMap((file) => [
    // Each override replaces the shared selectors, so it must carry them.
    [file, "export const value = 1 as number;", syntax, "Narrow, annotate"],
    [file, "export { value } from 'src/value';", syntax, "entry points"],
    [file, "const value = 1;\n\nexport { value };", syntax, "entry points"],
    [file, "export default 1;", syntax, "entry points"],
    [
      file,
      "export function value() {}\n\nexport function other() {}\n",
      syntax,
      "One export per file",
    ],
    [
      file,
      "export const one = 1;\nexport const two = 2;",
      syntax,
      "One export per file",
    ],
    [
      file,
      "export type One = 1;\nexport const two = 2;",
      syntax,
      "One export per file",
    ],
    [
      file,
      "// @ts-expect-error a reason that nobody needs\nexport const value: string = 1;",
      "@typescript-eslint/ban-ts-comment",
    ],
    [
      file,
      "const value = 1;\nconsole.log(value);",
      "padding-line-between-statements",
    ],
  ]),
  [test, "export { value } from 'src/value';", syntax, "entry points"],
  [contract, "export const value = 1 as number;", syntax, "Narrow, annotate"],
  [
    contract,
    "// @ts-expect-error\nexport const value: string = 1;",
    "@typescript-eslint/ban-ts-comment",
  ],
];

const accepted = [
  [test, "export const value: unknown = 1;"],
  [test, "export const value = (input: unknown) => typeof input;"],
  [test, "export type Value = () => void;"],
  [test, "export const value = async (): Promise<void> => {};"],
  [
    test,
    "import { match } from 'ts-pattern';\n\nexport const one = match(1);\nexport const two = match(2);\n",
  ],
  [
    core,
    "import { value } from 'src/value';\n\nexport const other = (): unknown => value;\n",
  ],
  [
    core,
    "export declare function value(input: 1): 1;\nexport declare function value(input: 2): 2;\n",
  ],
  [
    core,
    "export function value(input: 1): 1;\nexport function value(input: 2): 2;\n\nexport function value(input: number) {\n  return input;\n}\n",
  ],
  [
    core,
    "export const value = (present: boolean) => {\n  if (present) {\n    return 1;\n  }\n\n  return 0;\n};\n",
  ],
  [
    component,
    "import type { ReactNode } from 'react';\nimport type { Tact } from '@priemskiyyy/tact';\n\nexport type Value = { tact: Tact; children: ReactNode };\n",
  ],
  [
    phone,
    "import { AppState } from 'react-native';\n\nexport const value = () => AppState.currentState;\n",
  ],
  ["packages/core/src/index.ts", "export { value } from 'src/value';"],
  ["packages/core/src/testing.ts", "export { value } from 'src/value';"],
  ["packages/react/src/types/Register.ts", "export interface Register {}"],
];

const lint = async (file, code) => {
  const [result] = await eslint.lintText(code, { filePath: file });

  assert.equal(
    result.messages.some((message) => message.fatal),
    false,
    `${file}: parser failure in ${code}`,
  );

  return result.messages;
};

const files = [...shipped, test, contract];
const created = [];
const noticed = new Set();
let verified = 0;

// The rules that somebody chose here, and each message of the restrictions. The two presets have one probe each.
const readChosen = async (file) => {
  const { rules } = await eslint.calculateConfigForFile(file);

  const presets = new Set(
    [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      tseslint.configs.eslintRecommended,
    ].flatMap((preset) => Object.keys(preset.rules ?? {})),
  );

  return Object.entries(rules).flatMap(([ruleId, [severity, ...options]]) => {
    if (severity === 0 || (presets.has(ruleId) && ruleId !== syntax)) {
      return [];
    }

    if (ruleId !== syntax) {
      return [ruleId];
    }

    return options.map(({ message }) => `${syntax}: ${message}`);
  });
};

try {
  for (const file of files) {
    await writeFile(file, "export {};\n", { flag: "wx" });
    created.push(file);
  }

  for (const [file, code, ruleId, text = ""] of [
    ...generic.map((probe) => [test, ...probe]),
    ...overrides,
  ]) {
    const messages = await lint(file, code);

    for (const message of messages) {
      noticed.add(message.ruleId);
      noticed.add(`${message.ruleId}: ${message.message}`);
    }

    assert.ok(
      messages.some(
        (message) =>
          message.ruleId === ruleId && message.message.includes(text),
      ),
      `${file}: ${ruleId} ${text} did not reject ${code}`,
    );
    verified += 1;
  }

  for (const [file, code] of accepted) {
    const messages = await lint(file, code);

    assert.deepEqual(
      messages.map((message) => `${message.ruleId}: ${message.message}`),
      [],
      `${file}: lint rejected the allowed construct ${code}`,
    );
    verified += 1;
  }

  // A rule that is off for everything that ships would still pass every probe above.
  const { rules: shared } = await eslint.calculateConfigForFile(test);

  for (const file of shipped) {
    const { rules } = await eslint.calculateConfigForFile(file);

    for (const [ruleId, [severity, ...options]] of Object.entries(shared)) {
      const [strictness, ...own] = rules[ruleId] ?? [0];

      assert.ok(strictness >= severity, `${file}: ${ruleId} is off or softer`);

      assert.deepEqual(
        severity === 0
          ? []
          : options.filter(
              (option) => !own.some((mine) => isDeepStrictEqual(mine, option)),
            ),
        [],
        `${file}: ${ruleId} allows more than in a test`,
      );
    }
  }

  const chosen = new Set((await Promise.all(files.map(readChosen))).flat());

  assert.deepEqual(
    [...chosen].filter((rule) => !noticed.has(rule)),
    [],
    "a rule without a probe",
  );

  console.log(`Verified ${verified} lint probes.`);
} finally {
  for (const file of created) {
    await unlink(file);
  }
}
