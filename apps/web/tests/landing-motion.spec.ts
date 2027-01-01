import { expect, test, type Page } from "@playwright/test";

// The opening screen is tested in landing.spec.ts.
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("yard-open", "1")));

const middle = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
const bottom = (page: Page) =>
  page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

test("the logo hugs the left edge, the links hug the right, and both stay put", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/");
  const logo = page.getByRole("banner").getByRole("link", { name: "BrokenYard" });
  const signIn = page.getByRole("banner").getByRole("link", { name: "Sign in" });
  expect((await logo.boundingBox())!.x).toBeLessThanOrEqual(40);
  const box = (await signIn.boundingBox())!;
  expect(1920 - (box.x + box.width)).toBeLessThanOrEqual(40);

  await middle(page, "#badges");
  await expect(logo).toBeInViewport();
  await expect(signIn).toBeInViewport();
});

test("the story scene follows the text, forwards and back", async ({ page }) => {
  await page.goto("/");
  const scene = page.locator("[data-story]");
  await middle(page, "[data-step-text='1']");
  await expect(scene).toHaveAttribute("data-step", "1");
  await middle(page, "[data-step-text='2']");
  await expect(scene).toHaveAttribute("data-step", "2");
  await middle(page, "#check");
  await expect(scene).toHaveAttribute("data-step", "3");
  await expect(scene).toHaveAttribute("data-fixed", "yes");
  await middle(page, "[data-step-text='1']");
  await expect(scene).toHaveAttribute("data-step", "1");
  await expect(scene).toHaveAttribute("data-fixed", "no");
});

test("reaching the bottom plugs the cord in and turns the lights on", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-power", "off");
  await bottom(page);
  await expect(page.locator("html")).toHaveAttribute("data-power", "on");
  await expect(page.getByRole("contentinfo").getByText("You plugged it in.")).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Source on GitHub" })).toBeInViewport();
});

test("everything is there without waiting when motion is turned down", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hidden = await page
    .locator("[data-reveal]")
    .evaluateAll((all) => all.filter((el) => getComputedStyle(el).opacity !== "1").length);
  expect(hidden).toBe(0);
  await page.mouse.wheel(0, 600);
  await expect(page.locator("[data-drift]").first()).toHaveCSS("transform", "none");
});

test("everything can be read without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const name of ["Something's down", "Look around", "Fix it", "First Bolt", "You'll need a laptop and Docker"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-reveal]").first()).toHaveCSS("opacity", "1");
  await context.close();
});

test("scrolling the whole page reveals every hidden piece", async ({ page }) => {
  await page.goto("/");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 500) {
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(60);
  }
  await expect(page.locator("[data-reveal]:not(.seen)")).toHaveCount(0);
});
