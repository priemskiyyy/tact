import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import { workspace } from "./packages.mjs";

// The packages read the types of each other from the build, so that comes first. The probes of `test:lint` lie next to the sources for a moment, and `test:package` builds again, so nothing that reads either runs beside them.
const STEPS = [
  ["build"],
  [
    "lint:prettier",
    "lint:skills",
    "lint:typescript",
    "lint:words",
    "test:coverage",
    "test:laws",
  ],
  [
    "lint:eslint",
    "test:contracts",
    "test:any",
    "verify:release",
    "verify:snippets",
  ],
  ["test:lint", "build:docs", "test:native"],
  ["test:package"],
  ["test:metro"],
  ["test:mutation"],
];

// `pnpm check --without test:mutation` is for the second Node of the CI, as no planted bug depends on the version.
const [option, left] = process.argv.slice(2);

if (
  option !== undefined &&
  (option !== "--without" || !STEPS.flat().includes(left))
) {
  console.error(`Not known: ${process.argv.slice(2).join(" ")}`);
  process.exit(1);
}

const run = (name) =>
  new Promise((resolve) => {
    const start = performance.now();
    const output = [];
    const child = spawn("pnpm", ["--silent", "run", name], { cwd: workspace });

    child.stdout.on("data", (chunk) => output.push(chunk));
    child.stderr.on("data", (chunk) => output.push(chunk));
    child.on("close", (code) => {
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      const lines = Buffer.concat(output).toString().trimEnd().split("\n");

      if (code === 0) {
        console.log(`ok     ${name} (${seconds}s) ${lines.at(-1)}`);
      } else {
        console.log(`FAILED ${name} (${seconds}s)\n${lines.join("\n")}`);
      }

      resolve(code === 0);
    });
  });

const answers = [];

for (const names of STEPS) {
  const wanted = names.filter((name) => name !== left);

  answers.push(...(await Promise.all(wanted.map(run))));
}

if (answers.includes(false)) {
  process.exit(1);
}

console.log(
  `\nAll ${answers.length} checks passed${left === undefined ? "" : `, without ${left}`}.`,
);
