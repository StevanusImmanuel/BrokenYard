import { expect, test } from "@playwright/test";

const headings = {
  "403": "You can't open this one",
  "429": "That's a lot of requests",
  "500": "Something broke on our side",
  "502": "This 502 isn't a case",
  "503": "We're having trouble right now",
  "504": "That took too long",
};

test("a wrong address gets our own 404, with the right status", async ({ page }) => {
  const reply = await page.goto("/no/such/page");
  expect(reply?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn't find that page");
  await page.getByRole("main").getByRole("link", { name: "Front page" }).click();
  await expect(page).toHaveURL(/4321\/$/);
});

test("the 404 page has no accessibility problems and doesn't spill over the side", async ({ page }) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/nope");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
});

test("you can dig up the whole yard from the keyboard", async ({ page }) => {
  await page.goto("/nope");
  const spots = page.getByRole("button", { name: /^Dig here/ });
  await expect(spots).toHaveCount(5);
  const said = page.getByRole("status");
  await spots.first().focus();
  await page.keyboard.press("Enter");
  await expect(said).toHaveText("An old boot. Not a page.");
  await expect(page.getByRole("button", { name: "An old boot. Not a page." })).toBeFocused();
  for (let left = 4; left > 0; left--) {
    await expect(spots).toHaveCount(left);
    await spots.first().click();
  }
  await expect(said).toContainText("That's the whole yard.");
  await expect(page.locator("[data-grep]")).toHaveAttribute("data-mood", "happy");
});

for (const [code, heading] of Object.entries(headings)) {
  test(`${code} says what happened and what to do`, async ({ page }) => {
    await page.goto(`/errors/${code}`);
    await expect(page).toHaveTitle(new RegExp(`^${code}`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByRole("main").getByRole("link", { name: "Front page" })).toBeVisible();
    await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex");
  });
}

test("nothing pale sits behind the pale text on 503", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/errors/503");
  await expect(page.locator(".moon")).toBeHidden();
});

test("Try again says so when it's still broken, and asks once per press", async ({ page }) => {
  await page.goto("/errors/503");
  let asked = 0;
  await page.route("**/errors/503", async (route) => {
    asked++;
    await new Promise((done) => setTimeout(done, 300));
    await route.fallback();
  });
  await page.getByRole("button", { name: "Try again" }).dblclick();
  await expect(page.getByRole("button", { name: "Trying…" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Still nothing. Give it another minute.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
  expect(asked).toBe(1);
});

test("Try again copes with no connection at all", async ({ page }) => {
  await page.goto("/errors/502");
  await page.route("**/errors/502", (route) => route.abort());
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("status")).toHaveText("Still nothing. Give it another minute.");
});

test("Try again opens the real page once it's back", async ({ page }) => {
  await page.goto("/errors/500");
  await page.route("**/errors/500", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Back</title><h1>Your cases</h1>" }),
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Your cases" })).toBeVisible();
});

test("500 shows the error ID when the server sends one, and never an empty box", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/errors/500");
  await expect(page.getByRole("button", { name: "Copy the error ID" })).toBeHidden();
  await expect(page.getByText("send us this ID")).toBeHidden();

  await page.route("**/errors/500", async (route) => {
    const reply = await route.fetch();
    const html = (await reply.text()).replace('data-request-id=""', 'data-request-id="req_8f2k1"');
    await route.fulfill({ response: reply, body: html });
  });
  await page.reload();
  await expect(page.getByText("req_8f2k1")).toBeVisible();
  await expect(page.getByText("send us this ID")).toBeVisible();
  await page.getByRole("button", { name: "Copy the error ID" }).click();
  await expect(page.getByText("Copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("req_8f2k1");
});
