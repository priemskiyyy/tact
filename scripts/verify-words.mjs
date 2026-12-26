import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { workspace } from "./packages.mjs";

// Written by pnpm, and nobody chooses the words in it.
const GIVEN = /^pnpm-lock\.yaml$/;

const FORBIDDEN = [
  { name: "an em dash", pattern: /\u2014|&(?:mdash|#8212);/ },
  {
    name: "an emoji",
    pattern: /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u,
  },
  {
    name: "a generated-by line",
    pattern: /\bgenerated (?:with|by)\b|^\W*co-authored-by\b/i,
  },
];

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard"],
  { cwd: workspace, encoding: "utf8" },
)
  .split("\n")
  .filter(
    (file) =>
      file !== "" &&
      !GIVEN.test(file) &&
      // Packed, and no text.
      !file.endsWith(".tgz") &&
      // Deleted, and not committed yet.
      existsSync(path.join(workspace, file)),
  );

const findings = files.flatMap((file) =>
  readFileSync(path.join(workspace, file), "utf8")
    .split("\n")
    .flatMap((line, index) =>
      FORBIDDEN.flatMap(({ name, pattern }) => {
        if (!pattern.test(line)) {
          return [];
        }

        return [`${file}:${index + 1}: ${name}`];
      }),
    ),
);

if (findings.length > 0) {
  console.error(findings.join("\n"));
  process.exit(1);
}

console.log(`${files.length} files are free of em dashes and emojis.`);
