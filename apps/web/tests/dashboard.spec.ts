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
  await expect(page.getByRole("link", { name: "Open case 01" })).toHaveAttribute("href", "/app/cases/shop-down-after-update");
  await expect(page.getByText("The shop went down after an update.", { exact: true })).toBeVisible();
  await expect(page.getByText("Fix case 01 to fill this in")).toBeVisible();
  await expect(page.getByText("Solve your first case")).toBeVisible();
});

test("a case in progress shows how to start it again", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await answer(page, samples.going!);
  await page.goto("/app");
  await expect(page.getByText("You started yesterday. 1 of 3 hints opened.")).toBeVisible();
  await page.getByRole("button", { name: "Copy the start command" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("./yard start --session AB12CD34");
  await expect(page.getByRole("link", { name: "Keep going" })).toHaveAttribute("href", "/app/cases/shop-down-after-update");
});

test("a solved case leaves a lesson, a badge and what's next", async ({ page }) => {
  await answer(page, samples.done!);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Your bench is clear" })).toBeVisible();
  await expect(page.getByText("Inside a container, localhost means that container.")).toBeVisible();
  await expect(page.getByText("It's yours")).toBeVisible();
  await expect(page.getByText("02 Every deploy wipes the data")).toBeVisible();
});

test("a case you gave up on says so", async ({ page }) => {
  const [solved] = samples.done!.progress;
  await answer(page, { ...samples.done!, badges: [], progress: [{ ...solved!, status: "gave_up" }] });
  await page.goto("/app");
  await expect(page.getByText("The shop went down after an update. You looked at the answer.")).toBeVisible();
  await expect(page.getByText("Solve your first case")).toBeVisible();
});

test("answers never sit in the page's source", async ({ request }) => {
  const source = await (await request.get("/app")).text();
  expect(source).not.toContain("localhost means");
  expect(source).not.toContain("corner-shop");
});

test("a name is only ever text", async ({ page }) => {
  await answer(page, { ...samples.first!, displayName: "<img/src=x/onerror=alert(1)>" });
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("<img/src=x");
});

test("without a session you go to sign in", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ status: 401, json: {} }));
  await page.goto("/app");
  await expect(page).toHaveURL("/sign-in/ended");
});

test("when the API is down, you can try again", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "We couldn't load your bench" })).toBeVisible();
  await answer(page, samples.going!);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "On your bench" })).toBeVisible();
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
