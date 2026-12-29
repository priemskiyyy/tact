import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/testing.ts"],
  format: ["esm"],
  target: "es2022",
  platform: "neutral",
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
  // Noon lies inside, so nobody has to install it. Any other package that gets in would be a mistake, and fails the build.
  deps: { onlyBundle: ["@priemskiyyy/noon"] },
  // Its license has to go along with every copy.
  copy: [{ from: "node_modules/@priemskiyyy/noon/LICENSE", to: "dist/noon" }],
  outputOptions: {
    // Without this it would lie in `dist/node_modules/.pnpm/@priemskiyyy_noon@0.1.0/node_modules/…`.
    entryFileNames: ({ name }) =>
      `${name.replace(/^node_modules\/.*\/noon\/dist\//, "noon/")}.js`,
  },
});
