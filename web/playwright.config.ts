import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:8080",
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
    channel: process.env.CHROME_PATH ? undefined : "chrome",
  },
});
