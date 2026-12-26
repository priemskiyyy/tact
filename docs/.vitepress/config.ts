import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";

const repository = "https://github.com/priemskiyyy/tact";
const site = "https://priemskiyyy.github.io/tact/";

const description =
  "Decides which popup may interrupt somebody now, or none. For React, React Native and anything else that draws.";

const sidebar = [
  { text: "What Tact is", link: "/" },
  { text: "Getting started", link: "/getting-started" },
  { text: "The rules", link: "/rules" },
  { text: "React", link: "/react" },
  { text: "Testing", link: "/testing" },
  { text: "Recipes", link: "/recipes" },
  { text: "Replacing guards", link: "/replacing-guards" },
  { text: "Troubleshooting", link: "/troubleshooting" },
  { text: "What was checked", link: "/verification" },
];

/** The whole documentation as text, for coding agents. */
const writeForAgents = async (from: string, to: string) => {
  const pages = await Promise.all(
    sidebar.map(async ({ link, text }) => {
      const file = link === "/" ? "/index" : link;
      const source = await readFile(path.join(from, `${file}.md`), "utf8");
      const [, summary = ""] = source.match(/^description: "(.+)"$/m) ?? [];

      return { text, summary, source, url: `${site}${link.slice(1)}` };
    }),
  );

  const list = pages.map(
    ({ summary, text, url }) => `- [${text}](${url}): ${summary}`,
  );

  await writeFile(
    path.join(to, "llms.txt"),
    ["# Tact", `> ${description}`, "## Docs", list.join("\n"), ""].join("\n\n"),
  );
  await writeFile(
    path.join(to, "llms-full.txt"),
    pages.map(({ source, url }) => `<!-- ${url} -->\n${source}`).join("\n\n"),
  );
};

export default defineConfig({
  // The site is served from a GitHub Pages project path, locally as well as deployed.
  base: "/tact/",
  lang: "en-US",
  title: "Tact",
  description,
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: "/tact/favicon.svg" }],
    ["meta", { name: "theme-color", content: "#be185d" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:site_name", content: "Tact" }],
  ],
  sitemap: { hostname: site },
  vite: {
    resolve: {
      alias: { src: fileURLToPath(new URL(".", import.meta.url)) },
    },
  },
  transformHead: ({ pageData }) => {
    const page = pageData.relativePath
      .replace(/\.md$/, "")
      .replace(/^index$/, "");

    const url = `${site}${page}`;

    return [
      ["link", { rel: "canonical", href: url }],
      ["meta", { property: "og:url", content: url }],
      ["meta", { property: "og:title", content: pageData.title }],
      ["meta", { property: "og:description", content: pageData.description }],
    ];
  },
  buildEnd: async ({ outDir, srcDir }) => {
    await writeFile(
      path.join(outDir, "robots.txt"),
      `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`,
    );
    await writeForAgents(srcDir, outDir);
  },
  cleanUrls: true,
  themeConfig: {
    logo: { src: "/favicon.svg", alt: "" },
    socialLinks: [{ icon: "github", link: repository }],
    editLink: { pattern: `${repository}/edit/main/docs/:path` },
    sidebar,
    search: { provider: "local" },
    outline: { level: [2, 3] },
    footer: { message: "Released under the MIT License." },
  },
});
