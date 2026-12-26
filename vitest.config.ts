import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

const packages = fileURLToPath(new URL("packages", import.meta.url));

const entries: { [specifier: string]: string } = {
  "@priemskiyyy/tact": path.join(packages, "core/src/index.ts"),
  "@priemskiyyy/tact/testing": path.join(packages, "core/src/testing.ts"),
  "@priemskiyyy/tact-react": path.join(packages, "react/src/index.ts"),
};

// Tests run on the sources, so that nobody tests a build of yesterday. `src/Tact` belongs to the package whose `/src/` folder holds the importer.
const sources: Plugin = {
  name: "tact-package-sources",
  enforce: "pre",
  resolveId(specifier, importer) {
    const entry = entries[specifier];

    if (entry !== undefined) {
      return entry;
    }

    const boundary = importer?.lastIndexOf("/src/") ?? -1;

    if (!specifier.startsWith("src/") || boundary < 0) {
      return null;
    }

    const file = `${importer?.slice(0, boundary)}/${specifier}`;
    const extension = [".ts", ".tsx"].find((one) => existsSync(file + one));

    if (extension === undefined) {
      return null;
    }

    return file + extension;
  },
};

export default defineConfig({
  plugins: [sources],
  resolve: { dedupe: ["react", "react-dom"] },
  test: {
    globals: false,
    allowOnly: false,
    restoreMocks: true,
    // The random ones take a second, and ten on a machine that is busy.
    testTimeout: 10_000,
    include: [
      "packages/**/src/**/*.test.{ts,tsx}",
      "tests/siblings/src/**/*.test.ts",
    ],
    coverage: {
      provider: "v8",
      reportsDirectory: ".artifacts/coverage",
      include: ["packages/**/src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.fixture.{ts,tsx}",
        "**/*.contracts.{ts,tsx}",
        "**/types/**",
      ],
      reporter: ["text", "json-summary"],
      thresholds: {
        lines: 100,
        statements: 100,
        functions: 100,
        branches: 100,
      },
    },
  },
});
