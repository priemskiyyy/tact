import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { workspace } from "./packages.mjs";

// Every link to a file or a heading of this repository, in every page, also as an address on GitHub. VitePress checks only the pages of docs, and no headings.

const SITE = "https://priemskiyyy.github.io/tact/";

const ON_GITHUB = ["blob", "tree"].map(
  (kind) => `https://github.com/priemskiyyy/tact/${kind}/main/`,
);

const FENCE = /^( *)(`{3}|~{3}).+?^\1\2/gms;
const LINK = /\]\(([^)\s]+)\)/g;

const failures = [];

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"],
  { cwd: workspace, encoding: "utf8" },
)
  .split("\n")
  .filter((file) => file !== "" && existsSync(path.join(workspace, file)));

const read = (file) =>
  readFileSync(path.join(workspace, file), "utf8").replace(FENCE, "");

const listHeadings = (file) =>
  Array.from(read(file).matchAll(/^#{1,6} (.+)$/gm), ([, text]) =>
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replaceAll(" ", "-"),
  );

const findOwnAddress = (target) =>
  ON_GITHUB.find((address) => target.startsWith(address));

const findFile = (file, target) => {
  const own = findOwnAddress(target);

  if (own !== undefined) {
    return target.slice(own.length);
  }

  return target === "" ? file : path.join(path.dirname(file), target);
};

const findProblem = (file, target) => {
  const [address, heading] = target.split("#");
  const linked = findFile(file, address);

  if (!existsSync(path.join(workspace, linked))) {
    return `${linked} is not there`;
  }

  if (heading === undefined || !linked.endsWith(".md")) {
    return null;
  }

  return listHeadings(linked).includes(heading)
    ? null
    : `${linked} has no heading #${heading}`;
};

let checked = 0;

for (const file of files) {
  for (const [, target] of read(file).matchAll(LINK)) {
    if (/^[a-z]+:/i.test(target) && findOwnAddress(target) === undefined) {
      continue;
    }

    const problem = findProblem(file, target);

    checked += 1;

    if (problem !== null) {
      failures.push(`${file}: ${target}: ${problem}`);
    }
  }
}

const dist = "docs/.vitepress/dist";
const pages = files.filter((file) => /^docs\/[^.]/.test(file));

const expectInSite = (file, ...texts) => {
  const full = path.join(workspace, dist, file);

  if (!existsSync(full) || !statSync(full).isFile()) {
    failures.push(`${dist}/${file} is not there. Run pnpm build:docs first`);

    return;
  }

  const content = readFileSync(full, "utf8");

  for (const text of texts) {
    if (!content.includes(text)) {
      failures.push(`${dist}/${file} lacks ${text}`);
    }
  }
};

for (const page of pages) {
  const name = path.relative("docs", page).replace(/\.md$/, "");
  const url = `${SITE}${name.replace(/^index$/, "")}`;

  expectInSite(
    `${name}.html`,
    `<link rel="canonical" href="${url}">`,
    '<meta property="og:title"',
    '<meta property="og:description"',
  );
  expectInSite("sitemap.xml", `<loc>${url}</loc>`);
}

expectInSite("robots.txt", `Sitemap: ${SITE}sitemap.xml`);
expectInSite("favicon.svg", "<svg");
expectInSite("llms.txt", "# Tact");

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(
  `${checked} links in ${files.length} files lead somewhere, and ${pages.length} pages of the site name themselves.`,
);
