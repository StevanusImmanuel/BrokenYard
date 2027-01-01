import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Me } from "contract";
import { samples } from "../src/lib/samples";

async function open(page: Page, account: Me) {
  await page.route("/api/me", (route) => route.fulfill({ json: account }));
  await page.goto("/app/cases");
  await expect(page.getByRole("button", { name: "Your account" })).toBeVisible();
}
const row = (page: Page, id: string) => page.locator(`[data-case-row="${id}"]`);
const next = (page: Page) => page.locator("[data-next]");

test("a first visit points at case 01, and every case that exists can be opened", async ({ page }) => {
  await open(page, samples.first!);
  await expect(next(page)).toContainText("Start here");
  await expect(next(page).getByRole("link")).toHaveAttribute("href", "/app/cases/shop-down-after-update");
  await expect(row(page, "01")).toContainText("Not started");
  await expect(page.locator("[data-case-row] a[data-action]")).toHaveCount(11);
  await expect(page.getByText("0 of 7 fixed")).toBeVisible();
});

test("a case in progress comes first", async ({ page }) => {
  await open(page, samples.going!);
  await expect(next(page)).toContainText("You're working on this one");
  await expect(row(page, "01")).toContainText("In progress");
  await page.getByRole("link", { name: "Keep going, case 01, The shop went down after an update" }).click();
  await expect(page).toHaveURL("/app/cases/shop-down-after-update");
});

test("with everything fixed, it says what comes next", async ({ page }) => {
  const [shop] = samples.done!.progress;
  await open(page, { ...samples.done!, progress: Array.from({ length: 11 }, (_, i) => String(i + 1).padStart(2, "0")).map((caseId) => ({ ...shop!, caseId })) });
  await expect(page.getByText("You've fixed every case that's open")).toBeVisible();
  await expect(page.getByText("Case 12 is being built.")).toBeVisible();
  await expect(next(page)).toBeHidden();
  await expect(page.getByText("7 of 7 fixed")).toBeVisible();
  await expect(page.getByText("4 of 4 fixed")).toBeVisible();
  await expect(row(page, "01")).toContainText("Fixed");
});

test("the container your next case is in opens by itself", async ({ page }) => {
  const [shop] = samples.done!.progress;
  await open(page, { ...samples.done!, progress: ["01", "02", "03", "04", "05", "06", "07"].map((caseId) => ({ ...shop!, caseId })) });
  await expect(page.locator("[data-container=intermediate]")).toHaveAttribute("data-doors", "open");
  await expect(row(page, "08").getByRole("link")).toBeVisible();
  await expect(page.locator("[data-container=advanced]")).toHaveAttribute("data-doors", "shut");
  await expect(next(page).getByRole("link")).toHaveAttribute("href", "/app/cases/shop-gives-up-too-early");
});

test("the harder containers open and close", async ({ page }) => {
  await open(page, samples.first!);
  const title = page.getByText("One long night");
  const box = page.locator("[data-container=advanced]");
  await expect(title).toBeHidden();
  await box.getByRole("button", { name: "Look inside" }).press("Enter");
  await expect(title).toBeVisible();
  await expect(box.getByRole("button", { name: "Roll it down" })).toHaveAttribute("aria-expanded", "true");
  await box.getByRole("button", { name: "Roll it down" }).click();
  await expect(title).toBeHidden();
  // Pulling up the shutter works too, and so does changing your mind halfway.
  await box.locator("[data-shutter]").click({ position: { x: 40, y: 20 } });
  await expect(title).toBeVisible();
  await page.waitForTimeout(300);
  await box.getByRole("button", { name: "Roll it down" }).click();
  await expect(title).toBeHidden();
  await expect(box).toHaveAttribute("data-doors", "shut");
  await box.getByRole("button", { name: "Look inside" }).click();
  await expect(title).toBeVisible();
});

test("without the API you can still open a case", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/app/cases");
  await expect(page.getByText("We couldn't load your progress, but you can still open the cases.")).toBeVisible();
  await expect(next(page).getByRole("link", { name: "Open case 01" })).toBeVisible();
});

for (const [name, width] of [["going", 1280], ["done", 1280], ["done", 360]] as const) {
  test(`${name} at ${width}px, with every door open, has no accessibility problems and spills nothing`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, samples[name]!);
    for (const button of await page.locator("[data-doors-button]").all()) await button.click();
    await expect(page.locator("[data-doors=shut]")).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}
