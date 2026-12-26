import { defineConfig, devices } from "@playwright/test";

const isInCi = process.env["CI"] !== undefined;

export default defineConfig({
  testDir: "src",
  outputDir: "../../.artifacts/browser-results",
  forbidOnly: isInCi,
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4174", trace: "off" },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  webServer: {
    command: "node tests/browser/server.mjs",
    cwd: "../..",
    url: "http://127.0.0.1:4174",
    timeout: 20_000,
    reuseExistingServer: !isInCi,
  },
});
