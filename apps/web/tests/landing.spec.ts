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
  // It stops where that case has come to rest.
  await expect(page.locator("[data-rider]", { has: page.locator("#case-02") })).toHaveCSS("transform", "none");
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

/** Scrolls to where the part around `selector` has held still for this much of its time. */
const holdAt = (page: Page, selector: string, p: number) =>
  page.locator(selector).first().evaluate((el, at) => {
    const pin = el.closest<HTMLElement>("[data-pin]")!;
    const body = pin.firstElementChild as HTMLElement;
    scrollTo({ top: pin.getBoundingClientRect().top + scrollY - parseFloat(body.style.top) + at * (pin.offsetHeight - body.offsetHeight), behavior: "instant" });
  }, p);

test("scrolling runs the check, plugs the cable in, and brings the code out", async ({ page }) => {
  await page.goto("/");
  const scene = page.locator("[data-check]");
  const stuck = scene.getByText("1 of 3 passing. Stuck? Open hint 2.");
  const code = scene.getByText("K01-418B-AE6B");
  await holdAt(page, "[data-check]", 0.3);
  await expect(stuck).toBeVisible();
  await expect(code).toBeHidden();
  const before = await scene.boundingBox();
  await holdAt(page, "[data-check]", 0.97);
  await expect(code).toBeVisible();
  await expect(stuck).toBeHidden();
  // It held still all that time.
  expect((await scene.boundingBox())!.y).toBeCloseTo(before!.y, 0);

  // The button takes you back and forth through the same scene.
  await scene.getByRole("button", { name: "Break it again" }).click();
  await expect(stuck).toBeVisible();
  await scene.getByRole("button", { name: "Plug the cable back in" }).click();
  await expect(code).toBeVisible();
});

test("without motion nothing holds still, and the button still works", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await page.locator("[data-pin]").evaluateAll((all) => all.filter((el) => el.style.height).length)).toBe(0);
  const scene = page.locator("[data-check]");
  await expect(scene.getByText("1 of 3 passing. Stuck? Open hint 2.")).toBeVisible();
  await scene.getByRole("button", { name: "Plug the cable back in" }).click();
  await expect(scene.getByText("K01-418B-AE6B")).toBeVisible();
  await expect(page.locator("#case-03")).toBeVisible();
});

test("the cases and badges have all arrived by the time the page moves on", async ({ page }) => {
  await page.goto("/");
  for (const thing of ["[data-rider]", "[data-medal]"]) {
    await holdAt(page, thing, 0);
    await expect(page.locator(thing).last()).not.toHaveCSS("transform", "none");
    await holdAt(page, thing, 1);
    for (const one of await page.locator(thing).all()) {
      await expect(one).toHaveCSS("transform", "none");
      await expect(one).toHaveCSS("opacity", "1");
    }
  }
});

test("scrolling pushes the belt, and it stops with a crate under the lamp", async ({ page }) => {
  await page.goto("/");
  const line = page.locator("[data-conveyor]");
  await holdAt(page, "[data-conveyor]", 0.05);
  await expect(line.locator("h4:visible")).toHaveText("The shop went down after an update");
  await page.mouse.move(20, 400);
  await page.mouse.wheel(0, 360);
  await expect(line).not.toHaveClass(/moving/);
  await expect(line.locator("h4:visible")).not.toHaveText("The shop went down after an update");
  await expect(line.locator("[data-crate].here")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
});

test("the belt moves by itself until you pick a case", async ({ page }) => {
  await page.goto("/");
  const line = page.locator("[data-conveyor]");
  const now = line.locator("h4:visible");
  await holdAt(page, "[data-conveyor]", 0);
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
