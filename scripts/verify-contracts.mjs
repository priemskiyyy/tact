import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { packages, workspace } from "./packages.mjs";

// An expected error may be any error, also one about something else. So this takes the directives away, reads what TypeScript really says, and compares it with `contracts.messages.txt`. In a review, that file shows what a user of the library gets to read.
//
//   pnpm test:contracts            compare
//   pnpm test:contracts --update   write the messages down again

const isUpdate = process.argv.includes("--update");
const DIRECTIVE = "@ts-expect-error";
const failures = [];
let count = 0;

const leaves = (chain) => {
  if (chain.next === undefined || chain.next.length === 0) {
    return [chain.messageText];
  }

  return chain.next.flatMap(leaves);
};

// TypeScript prints the members of a union in the order in which it met them, which any change elsewhere can turn around.
const sortUnions = (text) =>
  text.replace(/"[^"]+"(?: \| "[^"]+")+/g, (union) =>
    union.split(" | ").sort().join(" | "),
  );

const shorten = (text) => {
  const line = sortUnions(text)
    .replaceAll(workspace, "")
    // Where pnpm keeps a package changes with every version of its peers.
    .replace(/node_modules\/\.pnpm\/[^/]+\/node_modules\//g, "")
    .replace(/\s+/g, " ");

  if (line.length <= 240) {
    return line;
  }

  return `${line.slice(0, 110)} ... ${line.slice(-120)}`;
};

// The first line of an error, and the last one, which usually names the reason.
const describe = ({ code, messageText }) => {
  if (typeof messageText === "string") {
    return [`TS${code} ${shorten(messageText)}`];
  }

  return [
    `TS${code} ${shorten(messageText.messageText)}`,
    `  ${shorten(leaves(messageText).at(-1))}`,
  ];
};

// What a directive covers: the next line that is not a comment.
const readDirectives = (source) => {
  const lines = source.split("\n");

  return lines.flatMap((text, index) => {
    const [, reason] = text.split(DIRECTIVE);

    if (reason === undefined) {
      return [];
    }

    const target = lines.findIndex(
      (line, at) =>
        at > index && line.trim() !== "" && !line.trim().startsWith("//"),
    );

    return [{ line: index + 1, target: target + 1, reason: reason.trim() }];
  });
};

for (const { directory } of packages) {
  const root = path.join(workspace, directory);

  const { config } = ts.readConfigFile(
    path.join(root, "tsconfig.json"),
    ts.sys.readFile,
  );

  const { fileNames, options } = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    root,
  );

  // TypeScript cuts a long message by its length with the path of this checkout in it, so every machine would cut elsewhere.
  options.noErrorTruncation = true;

  const contracts = fileNames.filter((file) => /\.contracts\.tsx?$/.test(file));
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);

  host.getSourceFile = (file, language) => {
    const source = readFile(file);

    if (source === undefined) {
      return undefined;
    }

    if (!contracts.includes(file)) {
      return ts.createSourceFile(file, source, language);
    }

    return ts.createSourceFile(
      file,
      source.replaceAll(DIRECTIVE, "-".repeat(DIRECTIVE.length)),
      language,
    );
  };

  const program = ts.createProgram({ rootNames: fileNames, options, host });

  // The keys of a mapped type also come in the order in which TypeScript met them. With the sources first, a new contract rarely reorders the messages of the others.
  for (const file of fileNames) {
    if (!contracts.includes(file)) {
      program.getSemanticDiagnostics(program.getSourceFile(file));
    }
  }

  const report = [];

  for (const file of contracts) {
    const source = program.getSourceFile(file);
    const name = path.relative(root, file);

    const unread = new Set(
      program.getSemanticDiagnostics(source).map((diagnostic) => ({
        line:
          source.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line + 1,
        diagnostic,
      })),
    );

    const directives = readDirectives(readFileSync(file, "utf8"));

    if (directives.length > 0) {
      report.push(name);
    }

    for (const { line, target, reason } of directives) {
      const own = [...unread].filter((error) => error.line === target);

      count += 1;

      if (own.length === 0) {
        failures.push(`${name}:${line}: compiles, but should not: ${reason}`);
      }

      if (own.length > 1) {
        failures.push(`${name}:${line}: ${own.length} errors, not one`);
      }

      report.push(`  ${reason}`);

      for (const error of own) {
        unread.delete(error);
        report.push(...describe(error.diagnostic).map((text) => `    ${text}`));
      }
    }

    for (const { line, diagnostic } of unread) {
      failures.push(
        `${name}:${line}: nobody expected ${describe(diagnostic).join("\n")}`,
      );
    }
  }

  const snapshot = path.join(root, "contracts.messages.txt");

  if (contracts.length === 0 && !ts.sys.fileExists(snapshot)) {
    continue;
  }

  const text = `${report.join("\n")}\n`;

  if (isUpdate) {
    writeFileSync(snapshot, text);
    continue;
  }

  if ((ts.sys.readFile(snapshot) ?? "") !== text) {
    const before = new Set((ts.sys.readFile(snapshot) ?? "").split("\n"));
    const changed = report.filter((line) => !before.has(line));

    failures.push(
      `${path.relative(workspace, snapshot)} is out of date. Read the new messages, then run: pnpm test:contracts --update\n${changed.join("\n")}`,
    );
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`${count} mistakes are refused, each with the message on record.`);
