import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: false,
  retries: 0,
  workers: undefined,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3010",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: [
    {
      command: "MOCK_CHAT=1 pnpm --filter api dev",
      url: "http://127.0.0.1:8000/api/health",
      reuseExistingServer: true,
      timeout: 120000,
    },
    {
      command: "PORT=3010 pnpm --filter web dev",
      url: "http://127.0.0.1:3010",
      reuseExistingServer: true,
      timeout: 120000,
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
