import { execFile } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { mutants } from "./mutants.mjs";
import { packages, workspace } from "./packages.mjs";

// Plants one bug at a time and asks the tests whether they notice. Works on copies, so a run that is killed leaves no bug in the checkout.
//
// A test that fails now and then would notice every bug. So whoever notices one has to do it twice, and has to be green again without it.
//
//   pnpm test:mutation            all of them
//   pnpm test:mutation redirect   those with "redirect" in their name

const [wanted = ""] = process.argv.slice(2);
// One for each run, or the second would delete what the first one works in.
const folder = path.join(workspace, ".artifacts", `mutation-${process.pid}`);
// Which test noticed a bug the last time. It is only asked first, and has to notice it again. When it does not, all of them run, which takes many times as long.
const memory = path.join(workspace, "scripts/noticed.json");

const noticed = existsSync(memory)
  ? JSON.parse(readFileSync(memory, "utf8"))
  : {};

// Whatever takes longer says nothing about the bug.
const LONGEST = 60_000;

const createCopy = (name) => {
  const copy = path.join(folder, name);

  mkdirSync(copy, { recursive: true });

  for (const entry of ["package.json", "vitest.config.ts", "tsconfig.json"]) {
    cpSync(path.join(workspace, entry), path.join(copy, entry));
  }

  cpSync(path.join(workspace, "packages"), path.join(copy, "packages"), {
    recursive: true,
    filter: (source) => !/\/(?:node_modules|dist)$/.test(source),
  });

  // pnpm gives every package its own.
  for (const place of [".", ...packages.map(({ directory }) => directory)]) {
    const installed = path.join(workspace, place, "node_modules");

    if (existsSync(installed)) {
      symlinkSync(installed, path.join(copy, place, "node_modules"));
    }
  }

  return copy;
};

/** Runs one test again. When its name finds none, that is "missed", and never "noticed". */
const createFilter = (by) => {
  const [file, ...names] = by.split(" > ");

  const words = names.map((name) =>
    name.replace(/[$()*+.?[\\\]^{|}]/g, "\\$&"),
  );

  // Vitest joins a group and its tests with a space, and a name may have a ">" of its own.
  return [file, "--testNamePattern", `^${words.join(" (?:> )?")}$`];
};

const runVitest = (copy, options) =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [
        path.join(workspace, "node_modules/vitest/vitest.mjs"),
        "run",
        "--root",
        copy,
        // Several of these run at once, and a test that has to wait for the machine takes too long.
        "--maxWorkers=2",
        ...options,
      ],
      { cwd: copy, timeout: LONGEST, env: { ...process.env, CI: "true" } },
      (error, stdout, stderr) => {
        const output = stripVTControlCharacters(`${stdout}\n${stderr}`);
        const [, by = ""] = output.match(/^ FAIL {1,9}(\S.*)$/m) ?? [];

        if (error === null) {
          resolve({ status: "missed" });
        } else if (error.killed) {
          resolve({ status: "endless", output });
        } else if (/ReferenceError: \S+ is not defined/.test(output)) {
          // The bug names something that does not exist any more, and every test notices that.
          resolve({ status: "broken", output });
        } else if (by.includes(" > ") && /Tests +\d+ failed/.test(output)) {
          resolve({ status: "noticed", by, output });
        } else {
          // A bug that only breaks the build proves nothing about the tests.
          resolve({ status: "broken", output });
        }
      },
    );
  });

/** Stops at the first one that fails. When two fail at the same moment, Vitest names neither, and then all of them have to run. */
const runTests = async (copy, filter = []) => {
  const quick = await runVitest(copy, ["--bail=1", ...filter]);

  if (quick.status !== "broken") {
    return quick;
  }

  return runVitest(copy, filter);
};

const findWhoNotices = async (copy, name) => {
  if (noticed[name] !== undefined) {
    const answer = await runTests(copy, createFilter(noticed[name]));

    if (answer.status === "noticed") {
      return answer;
    }
  }

  return runTests(copy);
};

const plant = async (copy, { name, file, before, after }) => {
  const target = path.join(copy, file);
  const original = readFileSync(target, "utf8");

  if (original.split(before).length !== 2) {
    return { status: "moved" };
  }

  writeFileSync(
    target,
    original.replace(before, () => after),
  );

  let answer;
  let again;

  try {
    answer = await findWhoNotices(copy, name);

    if (answer.status !== "noticed") {
      return answer;
    }

    again = await runTests(copy, createFilter(answer.by));
  } finally {
    writeFileSync(target, original);
  }

  const without = await runTests(copy, createFilter(answer.by));

  if (again.status !== "noticed" || without.status !== "missed") {
    return { ...answer, status: "unclear" };
  }

  return answer;
};

rmSync(folder, { recursive: true, force: true });

const queue = mutants.filter(({ name }) => name.includes(wanted));
const total = queue.length;
const failures = [];

const work = async (_, index) => {
  const copy = createCopy(`${index}`);

  // Every one is noticed by tests that fail anyway.
  const { status, by, output } = await runTests(copy);

  if (status !== "missed") {
    failures.push(`The tests fail without any bug: ${by ?? ""}\n${output}`);

    return;
  }

  for (;;) {
    const mutant = queue.shift();

    if (mutant === undefined) {
      return;
    }

    const answer = await plant(copy, mutant);

    if (answer.status === "noticed") {
      noticed[mutant.name] = answer.by;
      console.log(`noticed  ${mutant.name}\n         by ${answer.by}`);
    } else {
      failures.push(
        `${answer.status}  ${mutant.name} (${mutant.file})\n${answer.output ?? ""}`,
      );
    }
  }
};

await Promise.all(
  Array.from(
    { length: Math.min(total, Math.max(1, availableParallelism() - 1), 6) },
    work,
  ),
);
rmSync(folder, { recursive: true, force: true });
writeFileSync(memory, `${JSON.stringify(noticed, null, 2)}\n`);

if (failures.length > 0 || total === 0) {
  console.error(failures.join("\n") || `No bug is named "${wanted}".`);
  process.exit(1);
}

console.log(`${total} planted bugs, all of them noticed.`);
