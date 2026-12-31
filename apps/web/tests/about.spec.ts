import { expect, test } from "@playwright/test";

test("About opens from the front page without signing in", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page).toHaveTitle(/About BrokenYard/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A place to practice fixing things");
  await expect(nav.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Setup" })).toHaveCount(0);
});

test("says what's stored, what isn't, and how long copies last", async ({ page }) => {
  await page.goto("/about#data");
  const data = page.getByRole("region", { name: "What we store about you" });
  await expect(data.getByRole("heading", { name: "What we store about you" })).toBeInViewport();
  await expect(data.getByRole("term")).toHaveText([
    "Your GitHub ID",
    "Name, username and photo",
    "Email",
    "Your progress",
    "Login details",
  ]);
  await expect(data.getByText("Your GitHub password")).toBeVisible();
  await expect(data.getByText("Server logs are kept for 3 days.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Leaving" }).getByText("Within 7 days")).toBeVisible();
});

test("links to the source and to the issues page", async ({ page }) => {
  await page.goto("/about");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "open on GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/StevanusImmanuel/BrokenYard",
  );
  await expect(main.getByRole("link", { name: "open an issue" })).toHaveAttribute(
    "href",
    "https://github.com/StevanusImmanuel/BrokenYard/issues",
  );
});

test("the code slides through the slot as you scroll", async ({ page }) => {
  await page.goto("/about");
  const slip = page.locator("[data-scrub]");
  const progress = () => slip.evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--p")));
  expect(await progress()).toBe(0);
  await slip.evaluate((el) => scrollBy({ top: el.getBoundingClientRect().top - 90, behavior: "instant" }));
  await expect.poll(progress).toBe(1);
});

test("About can be read without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/about");
  await expect(page.getByText("Cleared within a day of your login ending.")).toBeVisible();
  await expect(page.locator("[data-reveal]").first()).toHaveCSS("opacity", "1");
  await context.close();
});
