import eslint from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const restrictions = [
  [
    "TSAsExpression",
    "Narrow, annotate, or use satisfies instead of asserting.",
  ],
  [
    "TSTypeAssertion",
    "Narrow, annotate, or use satisfies instead of asserting.",
  ],
  ["TSNonNullExpression", "Return early when the value is absent."],
  [
    "PropertyDefinition[definite=true], VariableDeclarator[definite=true]",
    "Give it a value, or say that it can be undefined.",
  ],
  ["TSEnumDeclaration", "Use a discriminated union or typed lookup."],
  ["SwitchStatement", "Use early returns and an exhaustive never check."],
  ["UnaryExpression[operator='void']", "Handle the promise explicitly."],
  [
    "AssignmentExpression[operator=/^(\\?\\?=|\\|\\|=|&&=)$/]",
    "Use explicit assignment.",
  ],
  [
    "TSPropertySignature[readonly=true]",
    "Publish frozen values without readonly syntax.",
  ],
  [
    "TSIndexSignature[readonly=true]",
    "Publish frozen values without readonly syntax.",
  ],
  [
    ":matches(PropertyDefinition, AccessorProperty, TSAbstractPropertyDefinition, TSParameterProperty)[readonly=true]",
    "Use a private owner for mutable state.",
  ],
  [
    "TSMappedType[readonly=true], TSMappedType[readonly='+']",
    "Do not use readonly mapped modifiers.",
  ],
  ["TSTypeOperator[operator='readonly']", "Use ordinary array types."],
  [
    "TSTypeReference[typeName.name=/^(Readonly|ReadonlyArray|ReadonlyMap|ReadonlySet|DeepReadonly)$/]",
    "Use ordinary types and freeze published snapshots.",
  ],
  ["ExportAllDeclaration", "List public exports explicitly."],
  [
    ":matches(TSPropertySignature, PropertyDefinition):matches([key.name=/^[a-z].*(Id|At|Ms)$/], [key.value=/^[a-z].*(Id|At|Ms)$/])",
    "Group identifiers, timestamps and durations in their domain object.",
  ],
  [
    "ExpressionStatement > LogicalExpression",
    "Use an explicit if with braces.",
  ],
  ["ReturnStatement > ConditionalExpression", "Return early from an if."],
  [
    "ArrowFunctionExpression > ConditionalExpression.body",
    "Use a block with early returns.",
  ],
  [
    "ImportDeclaration[source.value=/^[.]/]",
    "Use src/ or public package imports.",
  ],
  [
    "ImportExpression[source.value=/^[.]/]",
    "Use src/ or public package imports for dynamic imports.",
  ],
  [
    "TSImportType[source.value=/^[.]/]",
    "Use src/ or public package imports for imported types.",
  ],
  [
    "CallExpression[callee.property.name='map'][callee.object.callee.property.name='filter'], CallExpression[callee.property.name='filter'][callee.object.callee.property.name='map']",
    "Use one flatMap with early returns.",
  ],
  [
    "ExportNamedDeclaration[source.value=/^[.]/]",
    "Use src/ imports at entry points.",
  ],
  [
    "MemberExpression[property.name='throwIfAborted']",
    "Check signal.aborted for native portability.",
  ],
  [
    "MemberExpression[object.name='AbortSignal'][property.name=/^(abort|any|timeout)$/]",
    "Use an AbortController for native portability.",
  ],
].map(([selector, message]) => ({ selector, message }));

const reexport = {
  selector:
    "ExportNamedDeclaration[source], ExportSpecifier, ExportDefaultDeclaration",
  message:
    "Export where it is declared, by name. Re-export only at public entry points.",
};

// The overloads of a function and the function itself are one export.
const oneExport = {
  selector: [
    "Program > ExportNamedDeclaration ~ ExportNamedDeclaration[declaration.type!=/^(TSDeclareFunction|FunctionDeclaration)$/]",
    "Program > ExportNamedDeclaration[declaration.type!='TSDeclareFunction'] ~ ExportNamedDeclaration",
  ].join(", "),
  message: "One export per file, in a file with its name.",
};

const foreign = (allowed, message) => ({
  selector: ["ImportDeclaration", "ImportExpression", "TSImportType"]
    .map((node) => `${node}[source.value!=/${allowed}/]`)
    .join(", "),
  message,
});

const entries = ["**/src/index.ts", "packages/core/src/testing.ts"];

// What never ships: it may use the packages that a real app uses.
const unshipped = [
  "**/*.test.{ts,tsx}",
  "**/*.contracts.{ts,tsx}",
  "**/*.fixture.{ts,tsx}",
];

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      ".artifacts/**",
      "docs/.vitepress/cache/**",
      // scripts/verify-packages.mjs compiles these, where the packages are installed.
      "scripts/consumer/**",
    ],
  },
  { linterOptions: { noInlineConfig: true } },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
        URL: "readonly",
        Buffer: "readonly",
        setTimeout: "readonly",
        clearTimeout: "readonly",
      },
    },
  },
  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    rules: {
      curly: ["error", "all"],
      "no-else-return": ["error", { allowElseIf: false }],
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "*", next: ["const", "let"] },
        { blankLine: "always", prev: ["const", "let"], next: "*" },
        {
          blankLine: "any",
          prev: ["singleline-const", "singleline-let"],
          next: ["singleline-const", "singleline-let"],
        },
        { blankLine: "always", prev: "*", next: "block-like" },
        { blankLine: "always", prev: "block-like", next: "*" },
        { blankLine: "always", prev: "*", next: "return" },
      ],
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      // tsc has noUnusedLocals and noUnusedParameters.
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-floating-promises": [
        "error",
        { ignoreVoid: false },
      ],
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "no-restricted-syntax": ["error", ...restrictions],
    },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: entries,
    rules: { "no-restricted-syntax": ["error", ...restrictions, reexport] },
  },
  {
    files: ["packages/**/src/**/*.{ts,tsx}"],
    ignores: [...entries, ...unshipped],
    rules: {
      // Whoever has to silence the compiler in what ships would ship the mistake.
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true },
      ],
      "no-restricted-syntax": ["error", ...restrictions, reexport, oneExport],
    },
  },
  {
    files: ["packages/core/src/**/*.{ts,tsx}"],
    ignores: [...entries, ...unshipped],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...restrictions,
        reexport,
        oneExport,
        foreign(
          "^(src\\u002F|@priemskiyyy\\u002Fnoon$)",
          "The core depends on nothing. Only Noon is built into it.",
        ),
      ],
    },
  },
  {
    files: ["packages/react/src/**/*.{ts,tsx}"],
    ignores: [...entries, ...unshipped],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...restrictions,
        reexport,
        oneExport,
        foreign(
          "^(src\\u002F|react$|@priemskiyyy\\u002Ftact$)",
          "The hooks depend on React and on the core.",
        ),
      ],
    },
  },
  {
    // Only the build for phones has these files. Anywhere else this import would break every website.
    files: ["packages/react/src/**/*.native.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...restrictions,
        reexport,
        oneExport,
        foreign(
          "^(src\\u002F|react$|react-native$|@priemskiyyy\\u002Ftact$)",
          "The hooks depend on React, on React Native and on the core.",
        ),
      ],
    },
  },
  {
    files: ["packages/react/src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    // An app adds its Tact to it, and only an interface can be extended.
    files: [
      "packages/react/src/types/Register.ts",
      "tests/browser/src/client.tsx",
      "tests/browser/src/tact.ts",
      "examples/expo/src/createTact.ts",
      "**/*.contracts.{ts,tsx}",
      "**/*.fixture.{ts,tsx}",
    ],
    rules: {
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/no-empty-object-type": "off",
    },
  },
  {
    // Contracts are wrong on purpose and never run. scripts/verify-contracts.mjs reads what TypeScript says about them.
    files: ["**/*.contracts.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
    },
  },
);
