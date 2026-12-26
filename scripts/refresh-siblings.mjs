import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Those that are not on npm yet. Each one is packed from its own checkout.
const SIBLINGS = ["chime", "iris", "perk"];

const [folder] = process.argv.slice(2);

if (folder === undefined) {
  console.error("Usage: node scripts/refresh-siblings.mjs <folder of clones>");
  process.exit(2);
}

const root = fileURLToPath(new URL("../", import.meta.url));
const vendor = path.join(root, "vendor");

const run = (file, args, cwd) =>
  execFileSync(file, args, { cwd, encoding: "utf8" }).trim();

mkdirSync(vendor, { recursive: true });

const rows = SIBLINGS.map((name) => {
  const checkout = path.resolve(folder, name);
  const changes = run("git", ["status", "--porcelain"], checkout);

  if (changes !== "") {
    console.error(`${checkout} has changes that no commit names:\n${changes}`);
    process.exit(1);
  }

  run("pnpm", ["install", "--frozen-lockfile"], checkout);

  const cwd = path.join(checkout, "packages/core");

  run("pnpm", ["build"], cwd);

  const output = run("pnpm", ["pack", "--pack-destination", vendor], cwd);
  const file = `priemskiyyy-${name}.tgz`;

  renameSync(
    path.resolve(cwd, output.split("\n").at(-1)),
    path.join(vendor, file),
  );

  const commit = run("git", ["rev-parse", "HEAD"], checkout);
  const date = run("git", ["show", "-s", "--format=%cs", "HEAD"], checkout);

  return `| \`@priemskiyyy/${name}\` | \`${file}\` | \`${commit}\` of ${date} |`;
});

const readme = path.join(vendor, "README.md");
const [introduction] = readFileSync(readme, "utf8").split("\n## Packed\n");

writeFileSync(
  readme,
  [
    introduction,
    "\n## Packed\n\n",
    "| Package | File | Commit |\n| --- | --- | --- |\n",
    `${rows.join("\n")}\n`,
  ].join(""),
);

run("pnpm", ["exec", "prettier", "--write", readme], root);
run("pnpm", ["install", "--no-frozen-lockfile"], root);
console.log(`Packed ${rows.length} packages.`);
