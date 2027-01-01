import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Me } from "contract";
import { samples } from "../src/lib/samples";

const answer = (page: Page, account: Me) => page.route("/api/me", (route) => route.fulfill({ json: account }));
const at = (hour: number) => new Date(2027, 0, 12, hour);

test("a first visit shows the three steps, starting at case 01", async ({ page }) => {
  await answer(page, samples.first!);
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, Rani");
  await expect(page.getByRole("heading", { name: "Your first fix" })).toBeVisible();
  for (const link of await page.getByRole("link", { name: "Open case 01" }).all()) await expect(link).toHaveAttribute("href", "/app/cases/shop-down-after-update");
  await expect(page.getByText("The shop went down after an update.", { exact: true })).toBeVisible();
  await expect(page.getByText("Fix case 01 to fill this in")).toBeVisible();
  await expect(page.getByText("0 of 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Nothing yet. Your first line shows up when you start a case.")).toBeVisible();
});

test("a case in progress shows how to start it again", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await answer(page, samples.going!);
  await page.goto("/app");
  await expect(page.getByText("1 of 3 opened")).toBeVisible();
  await expect(page.getByText("You started case 01")).toBeVisible();
  await page.getByRole("button", { name: "Copy the start command" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("./yard start --session AB12CD34");
  await expect(page.getByRole("link", { name: "Keep going" })).toHaveAttribute("href", "/app/cases/shop-down-after-update");
});

test("a solved case leaves a lesson, a badge and a line in the log", async ({ page }) => {
  await answer(page, samples.done!);
  await page.goto("/app");
  await expect(page.locator("[data-notes]")).toContainText("Inside a container, localhost means that container.");
  await expect(page.getByText("It's yours")).toBeVisible();
  await expect(page.getByText("1 of 20", { exact: true }).first()).toBeVisible();
  await expect(page.locator("[data-log] li")).toHaveText([/You earned First Bolt/, /You fixed case 01/, /You started case 01/]);
  await expect(page.locator("[data-part][data-on]")).toHaveCount(1);
});

test("a case you gave up on says so, and doesn't count as fixed", async ({ page }) => {
  const [solved] = samples.done!.progress;
  await answer(page, { ...samples.done!, badges: [], progress: [{ ...solved!, status: "gave_up" }] });
  await page.goto("/app");
  await expect(page.locator("[data-notes]")).toContainText("The shop went down after an update. You looked at the answer.");
  // Case 02 is next on the bench, but this one is still on the rail.
  await page.locator('[data-pick="01"]').click();
  await expect(page.getByRole("link", { name: "Try it yourself" })).toBeVisible();
  await expect(page.getByText("0 of 20", { exact: true }).first()).toBeVisible();
});

const onRail = (page: Page, id: string) => page.locator(`[data-pick="${id}"]`);
const onBench = (page: Page, id: string) => page.locator(`[data-slot] [data-item="${id}"]`);

test("picking a case brings it to the bench and prints its work order", async ({ page }) => {
  await answer(page, samples.going!);
  await page.goto("/app");
  await expect(onBench(page, "01")).toBeVisible();
  await page.getByRole("button", { name: /^Case 05\s?, Two services, one port, Open$/ }).click();
  await expect(onRail(page, "05")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Work order 05")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open case 05" })).toHaveAttribute("href", "/app/cases/two-services-one-port");
  await expect(page.getByRole("link", { name: "Keep going" })).toBeHidden();
  await expect(onBench(page, "05")).toBeVisible();
  await expect(onBench(page, "01")).toBeHidden();
  await expect(page.locator("[data-hoist]")).toBeHidden();
});

test("changing your mind halfway only lands the last case", async ({ page }) => {
  await answer(page, samples.going!);
  await page.goto("/app");
  await expect(onRail(page, "01")).toHaveAttribute("aria-pressed", "true");
  for (const id of ["07", "02", "05"]) {
    await onRail(page, id).click();
    await page.waitForTimeout(120);
  }
  await expect(onBench(page, "05")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(onBench(page, "05")).toBeVisible();
  await expect(page.locator("[data-slot] [data-item]:visible")).toHaveCount(1);
  await expect(page.locator("[data-pick][aria-pressed=true]")).toHaveCount(1);
  await expect(page.locator("[data-hoist] .load")).toBeEmpty();
});

test("the rail works with the arrow keys", async ({ page }) => {
  await answer(page, samples.going!);
  await page.goto("/app");
  await onRail(page, "01").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Work order 02")).toBeVisible();
});

test("the other level hangs on the rail once you pick it", async ({ page }) => {
  await answer(page, samples.going!);
  await page.goto("/app");
  await expect(onRail(page, "01")).toHaveAttribute("aria-pressed", "true");
  await expect(onRail(page, "08")).toBeHidden();
  const harder = page.getByRole("button", { name: "Intermediate 0 of 8" });
  await harder.click();
  await expect(harder).toHaveAttribute("aria-pressed", "true");
  await expect(onRail(page, "01")).toBeHidden();
  await onRail(page, "08").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(onRail(page, "08")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Work order 09")).toBeVisible();
});

test("the rail starts at the level you're on", async ({ page }) => {
  const [shop] = samples.going!.progress;
  await answer(page, { ...samples.going!, progress: [{ ...shop!, caseId: "10" }] });
  await page.goto("/app");
  await expect(onRail(page, "10")).toBeVisible();
  await expect(onRail(page, "10")).toHaveAttribute("aria-pressed", "true");
});

test("with motion turned down, the case is on the bench right away", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await answer(page, samples.going!);
  await page.goto("/app");
  await onRail(page, "06").click();
  await expect(onBench(page, "06")).toBeVisible({ timeout: 200 });
  await expect(page.locator("[data-hoist]")).toBeHidden();
});

test("on a phone, the case being fixed is in view on the rail", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [shop] = samples.going!.progress;
  await answer(page, { ...samples.going!, progress: [shop!, { ...shop!, status: "solved", caseId: "07", finishedAt: shop!.startedAt }] });
  await page.goto("/app");
  await expect(onRail(page, "01")).toBeInViewport();
  await onRail(page, "07").click();
  await expect(onRail(page, "07")).toBeInViewport({ ratio: 1 });
});

test("answers never sit in the page's source", async ({ request }) => {
  const source = await (await request.get("/app")).text();
  expect(source).not.toContain("localhost means");
  expect(source).not.toMatch(/corner-shop-\d/);
});

test("a name is only ever text", async ({ page }) => {
  await answer(page, { ...samples.first!, displayName: "<img/src=x/onerror=alert(1)>" });
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("<img/src=x");
});

test("without a session you go to sign in", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ status: 401, json: {} }));
  await page.goto("/app");
  await expect(page).toHaveURL("/sign-in/ended?next=%2Fapp");
});

test("when the API is down, you can try again", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "We couldn't load your bench" })).toBeVisible();
  await answer(page, samples.going!);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Work order 01")).toBeVisible();
  await expect(page.getByRole("heading", { name: "We couldn't load your bench" })).toBeHidden();
});

for (const [hour, hello, sky] of [[2, "Still up, Rani?", "night"], [9, "Morning, Rani", "day"], [14, "Afternoon, Rani", "day"], [18, "Evening, Rani", "dusk"], [21, "Evening, Rani", "night"]] as const) {
  test(`at ${hour}:00 the page says "${hello}" under a ${sky} sky, and stays readable`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(at(hour));
    await answer(page, samples.going!);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(hello);
    await expect(page.locator("[data-dashboard]")).toHaveAttribute("data-sky", sky);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
}

test("the lamp switches off and on, with the keyboard too", async ({ page }) => {
  await answer(page, samples.going!);
  await page.goto("/app");
  await page.getByRole("button", { name: "Turn the lamp off" }).press("Enter");
  await expect(page.getByRole("button", { name: "Turn the lamp on" })).toBeFocused();
});

test("the account menu closes with Escape and signs you out", async ({ page }) => {
  await answer(page, samples.going!);
  await page.goto("/app");
  const button = page.getByRole("button", { name: "Your account" });
  await expect(button).toContainText("RP");
  await button.click();
  await expect(page.getByText("Signed in with GitHub as ranip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute("aria-expanded", "false");

  let works = false;
  await page.route("/api/auth/sign-out", (route) => route.fulfill({ status: works ? 200 : 503, json: {} }));
  await button.click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("That didn't work. Try again in a minute.")).toBeVisible();
  works = true;
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
});

test("the work order shows the hints of your last go, and the first time only if that was different", async ({ page }) => {
  const [shop] = samples.done!.progress;
  await answer(page, { ...samples.done!, progress: [{ ...shop!, hintsOpened: 3, hintsThisTime: 0 }] });
  await page.goto("/app");
  await page.locator('[data-pick="01"]').click();
  await expect(page.getByText("0 of 3 opened")).toBeVisible();
  await expect(page.getByText("(3 the first time)")).toBeVisible();
});

test("the header says which account you're using", async ({ page }) => {
  await answer(page, samples.done!);
  await page.goto("/app");
  await expect(page.locator("[data-who]")).toHaveText("ranip");
});
