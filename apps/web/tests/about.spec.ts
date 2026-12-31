import { expect, test, type Page } from "@playwright/test";

const progress = (page: Page, name: string) =>
  page.locator(`[data-scrub="${name}"]`).evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--p")));

test("About is part of the front page, and the menu takes you there with the door open", async ({ page }) => {
  await page.goto("/");
  const about = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" });
  await expect(about).not.toHaveAttribute("aria-current", /.+/);
  expect(await progress(page, "door")).toBe(0);

  await about.click();
  await expect(page).toHaveURL(/\/#about$/);
  await expect.poll(() => progress(page, "door"), { timeout: 8000 }).toBe(1);
  await expect(page.getByRole("heading", { name: "A place to practice fixing things" })).toBeInViewport();
  await expect(about).toHaveAttribute("aria-current", "location");
});

test("the logo brings you back to the top", async ({ page }) => {
  await page.goto("/#about");
  await page.getByRole("banner").getByRole("link", { name: "BrokenYard" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

test("the old address still works", async ({ page }) => {
  await page.goto("/about");
  await expect(page).toHaveURL(/\/#about$/);
});

for (const [hash, name] of [
  ["about", "A place to practice fixing things"],
  ["data", "What we store about you"],
] as const) {
  test(`opening #${hash} directly lands on "${name}"`, async ({ page }) => {
    await page.goto(`/#${hash}`);
    await expect(page.getByRole("heading", { name })).toBeInViewport();
  });
}

test("the workshop door rolls up as you scroll, and down again on the way back", async ({ page }) => {
  await page.goto("/");
  const to = (part: number) =>
    page.locator("[data-scrub='door']").evaluate((el, share) => {
      const box = el.getBoundingClientRect();
      scrollTo({ top: scrollY + box.top + (box.height - innerHeight) * share, behavior: "instant" });
    }, part);
  await to(0.4);
  await expect.poll(() => progress(page, "door")).toBeGreaterThan(0.2);
  expect(await progress(page, "door")).toBeLessThan(0.9);
  await to(1);
  await expect.poll(() => progress(page, "door")).toBe(1);
  await to(-0.2);
  await expect.poll(() => progress(page, "door")).toBe(0);
});

test("the code slides through the slot as you scroll", async ({ page }) => {
  await page.goto("/");
  expect(await progress(page, "code")).toBe(0);
  await page
    .locator("[data-scrub='code']")
    .evaluate((el) => scrollBy({ top: el.getBoundingClientRect().top - 90, behavior: "instant" }));
  await expect.poll(() => progress(page, "code")).toBe(1);
});

test("says what's stored, what isn't, and how long copies last", async ({ page }) => {
  await page.goto("/#data");
  const data = page.getByRole("region", { name: "What we store about you" });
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
  await page.goto("/");
  const crew = page.getByRole("region", { name: "Who's behind it" });
  const source = "https://github.com/StevanusImmanuel/BrokenYard";
  await expect(crew.getByRole("link", { name: "open on GitHub" })).toHaveAttribute("href", source);
  await expect(crew.getByRole("link", { name: "open an issue" })).toHaveAttribute("href", `${source}/issues`);
});

test("the door is already open without JavaScript, or with motion turned down", async ({ browser }) => {
  for (const options of [{ javaScriptEnabled: false }, { reducedMotion: "reduce" as const }]) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(".shutter")).toBeHidden();
    await expect(page.getByRole("heading", { name: "A place to practice fixing things" })).toBeVisible();
    await expect(page.getByText("Cleared within a day of your login ending.")).toBeVisible();
    await context.close();
  }
});
