import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4321";

export default defineConfig({
  testDir: "tests",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: url,
    // Only needed where Playwright can't download its own browser.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // --ignore-lock keeps the server in the foreground, so Playwright can stop it.
    command: "pnpm build && pnpm exec astro preview --ignore-lock",
    url,
    // Always test a fresh build, never whatever is still running from earlier.
    reuseExistingServer: false,
  },
});
