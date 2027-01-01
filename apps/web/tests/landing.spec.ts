import { expect, test, type Page } from "@playwright/test";

// The opening screen has its own tests below. Everywhere else it has already been.
const skipOpening = (page: Page) => page.addInitScript(() => sessionStorage.setItem("yard-open", "1"));
test.beforeEach(({ page }) => skipOpening(page));

test("says what BrokenYard is and offers sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/BrokenYard/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Fix broken servers before it's your job to.",
  );
  await expect(page.getByRole("link", { name: "Sign in with GitHub" })).toHaveCount(2);
});

test("keeps Setup out of the way until you're signed in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText([
    "About",
    "Sign in",
  ]);
  await expect(page.getByRole("link", { name: "Setup" })).toHaveCount(0);
});

test("lists all 20 cases and nine badges", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-case-row]")).toHaveCount(20);
  await expect(page.getByRole("region", { name: "Keep the parts you earn" }).getByRole("listitem")).toHaveCount(9);
});

test("a tag on the scrap pile points at its case", async ({ page }) => {
  await page.goto("/");
  const grep = page.getByRole("button", { name: "Grep, the yard dog. Pet him" }).first();
  await expect(grep).toHaveAttribute("data-mood", "waiting");

  // Click the label itself: the middle of the link's box is the empty space beside its string.
  await page.getByRole("link", { name: "Case 02, every deploy wipes the data" }).getByText("02").click();
  await expect(page).toHaveURL(/4321\/$/);
  await expect(page.locator("#case-02")).toBeInViewport();
  await expect(page.locator("#case-02")).not.toHaveCSS("box-shadow", "none");
  await expect(page.locator("#case-01")).toHaveCSS("box-shadow", "none");
  await expect(grep).toHaveAttribute("data-mood", "sniffing");
});

test("Grep can be petted from the keyboard, then calms down", async ({ page }) => {
  await page.goto("/");
  const grep = page.getByRole("button", { name: "Grep, the yard dog. Pet him" }).first();
  await grep.focus();
  await page.keyboard.press("Enter");
  await expect(grep).toHaveAttribute("data-mood", "happy");
  await expect(grep).toHaveAttribute("data-mood", "waiting", { timeout: 4000 });
});

test("the link in the opening scrolls to the story", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See what a case is like" }).click();
  await expect(page.getByRole("heading", { name: "What a case is like" })).toBeInViewport({ timeout: 8000 });
  await expect(page).toHaveURL(/4321\/$/);
});

test("a jump still lands when another scroll is already under way", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("banner").getByRole("link", { name: "BrokenYard" }).click();
  await page.waitForTimeout(250);
  await page.getByRole("link", { name: "See what a case is like" }).dispatchEvent("click");
  await page.waitForTimeout(2500);
  await expect(page.getByRole("heading", { name: "What a case is like" })).toBeInViewport();
});

test.describe("the opening screen", () => {
  const cover = (page: Page) => page.locator("[data-opening-screen]");
  // A new page without the "already been" mark from above.
  test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.getItem("seen-once") ?? sessionStorage.removeItem("yard-open")));

  test("goes up by itself, and only the first time", async ({ page }) => {
    await page.goto("/", { waitUntil: "commit" });
    await expect(cover(page)).toBeVisible();
    await expect(cover(page).getByText("Lights on.")).toBeVisible();
    await expect(cover(page)).toBeHidden();
    await page.evaluate(() => sessionStorage.setItem("seen-once", "1"));
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(cover(page)).toBeHidden();
  });

  test("any key skips it", async ({ page }) => {
    await page.goto("/");
    await expect(cover(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cover(page)).toBeHidden({ timeout: 1600 });
  });

  test("stays away with motion turned down, and on other pages", async ({ page }) => {
    await page.goto("/about");
    await expect(cover(page)).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(cover(page)).toBeHidden();
  });

  test("gives up by itself when its script never comes", async ({ page }) => {
    await page.route(/_astro\/.*\.js/, (route) => route.abort());
    await page.goto("/");
    await expect(cover(page)).toBeVisible();
    await expect(cover(page)).toBeHidden({ timeout: 12000 });
  });
});

test("the check fails, you plug the cable in, and the code comes out", async ({ page }) => {
  await page.goto("/");
  const scene = page.locator("[data-check]");
  await scene.scrollIntoViewIfNeeded();
  await expect(scene.getByText("1 of 3 passing. Stuck? Open hint 2.")).toBeVisible({ timeout: 8000 });
  await expect(scene.getByText("K01-418B-AE6B")).toBeHidden();
  await scene.getByRole("button", { name: "Plug the cable back in" }).click();
  await expect(scene.getByText("K01-418B-AE6B")).toBeVisible({ timeout: 8000 });
  await scene.getByRole("button", { name: "Break it again" }).click();
  await expect(scene.getByText("1 of 3 passing. Stuck? Open hint 2.")).toBeVisible({ timeout: 8000 });
});

test("the belt moves by itself until you pick a case", async ({ page }) => {
  await page.goto("/");
  const line = page.locator("[data-conveyor]");
  const now = line.locator("h4:visible");
  await line.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(now).toHaveText("The shop went down after an update");
  await expect(now).toHaveText("Every deploy wipes the data", { timeout: 9000 });

  await page.getByRole("button", { name: "20 One long night" }).click();
  await expect(now).toHaveText("One long night");
  await expect(line).toBeInViewport();
  await expect(line.getByRole("button", { name: "Start the belt" })).toBeVisible();
  // Around the corner it starts over.
  await line.getByRole("button", { name: "Next" }).click();
  await expect(now).toHaveText("The shop went down after an update");
  await line.getByRole("button", { name: "Previous" }).click();
  await line.getByRole("button", { name: "Previous" }).click();
  await expect(now).toHaveText("Bad release, roll it back");

  await line.getByRole("button", { name: "Start the belt" }).click();
  await expect(now).toHaveText("One long night");
  await expect(now).toHaveText("The shop went down after an update", { timeout: 9000 });
});
