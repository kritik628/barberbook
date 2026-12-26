import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  workers: 1, // the tests share one database, so run them one by one
  retries: 0,
  use: {
    ...devices["Pixel 7"], // most customers will use a phone
    baseURL: "http://localhost:4100",
    timezoneId: "Asia/Kolkata",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node ../backend/tests/e2e-server.js",
    url: "http://localhost:4100/api/health",
    reuseExistingServer: false,
  },
});
