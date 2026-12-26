import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import workspace from "../../vitest.config.ts";

// The tests that the documentation shows, as scripts/verify-snippets.mjs wrote them down. They run on the sources, as all others do.
export default defineConfig({
  plugins: workspace.plugins,
  resolve: workspace.resolve,
  root: fileURLToPath(new URL("../..", import.meta.url)),
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "https://app.test" } },
    include: [".artifacts/snippets/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**"],
  },
});
