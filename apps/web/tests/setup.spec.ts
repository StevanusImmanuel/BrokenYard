import { expect, test } from "@playwright/test";

test("each system shows its own steps", async ({ page }) => {
  await page.goto("/setup");
  for (const [name, title, terminal] of [["Windows", "Install Docker Desktop", "Git Bash"], ["macOS", "Install Docker Desktop", "Terminal app"], ["Linux", "Install Docker Engine", "Any terminal"]] as const) {
    await page.getByText(name, { exact: true }).click();
    await expect(page.getByRole("radio", { name })).toBeChecked();
    await expect(page.locator(".path h2:visible")).toHaveText([title, "Open a terminal", "Check that it works"]);
    await expect(page.locator(".path p:visible", { hasText: terminal })).toHaveCount(1);
  }
});

test("visitors can read it without signing in, and an unknown case leads home", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ status: 401, json: {} }));
  await page.goto("/setup?from=//evil.example");
  await expect(page).toHaveURL(/\/setup/);
  await expect(page.getByRole("button", { name: "Your account" })).toBeHidden();
  for (const link of await page.getByRole("link", { name: "Back to your bench" }).all()) await expect(link).toHaveAttribute("href", "/app");
});

test("it picks the system you're on", async ({ browser }) => {
  const context = await browser.newContext({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" });
  const page = await context.newPage();
  await page.goto("/setup");
  await expect(page.getByRole("radio", { name: "macOS" })).toBeChecked();
  await context.close();
});

test("the systems still switch without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/setup");
  await page.getByText("Linux", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Install Docker Engine" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Install Docker Desktop" }).first()).toBeHidden();
  await context.close();
});
