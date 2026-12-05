import { defineConfig, devices } from "@playwright/test";
import { liveEnvironment } from "./e2e/live/live-environment";

export default defineConfig({
  testDir: "./e2e/live",
  testMatch: "**/*.live.spec.ts",
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  timeout: 45_000,
  reporter: "list",
  outputDir: "./test-results/live",
  use: {
    baseURL: liveEnvironment.frontendUrl,
    trace: "off",
    screenshot: "off",
    video: "off",
    ignoreHTTPSErrors: false,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    {
      name: "live-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
