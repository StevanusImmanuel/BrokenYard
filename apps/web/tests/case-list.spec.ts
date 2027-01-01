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

test("a first visit points at case 01, and only cases that are ready can be opened", async ({ page }) => {
  await open(page, samples.first!);
  await expect(next(page)).toContainText("Start here");
  await expect(next(page).getByRole("link")).toHaveAttribute("href", "/app/cases/shop-down-after-update");
  await expect(row(page, "01")).toContainText("Not started");
  await expect(row(page, "05")).toContainText("Being built");
  await expect(row(page, "05").getByRole("link")).toHaveCount(0);
  await expect(page.getByText("0 of 7 fixed")).toBeVisible();
});

test("a case in progress comes first", async ({ page }) => {
  await open(page, samples.going!);
  await expect(next(page)).toContainText("You're working on this one");
  await expect(row(page, "01")).toContainText("In progress");
  await page.getByRole("link", { name: "Keep going, case 01, The shop went down after an update" }).click();
  await expect(page).toHaveURL("/app/cases/shop-down-after-update");
});

test("with everything open fixed, it says what's coming", async ({ page }) => {
  const [shop] = samples.done!.progress;
  await open(page, { ...samples.done!, progress: ["01", "02", "03", "04"].map((caseId) => ({ ...shop!, caseId })) });
  await expect(page.getByText("You've fixed every case that's open")).toBeVisible();
  await expect(page.getByText("Case 05 is being built.")).toBeVisible();
  await expect(next(page)).toBeHidden();
  await expect(page.getByText("4 of 7 fixed")).toBeVisible();
  await expect(row(page, "01")).toContainText("Fixed");
});

test("the harder containers open and close", async ({ page }) => {
  await open(page, samples.first!);
  const title = page.getByText("One long night");
  const box = page.locator("[data-container=advanced]");
  await expect(title).toBeHidden();
  await box.getByRole("button", { name: "Look inside" }).press("Enter");
  await expect(title).toBeVisible();
  await expect(box.getByRole("button", { name: "Close the doors" })).toHaveAttribute("aria-expanded", "true");
  await box.getByRole("button", { name: "Close the doors" }).click();
  await expect(title).toBeHidden();
  // Clicking the doors works too.
  await box.locator(".door.left").click({ position: { x: 10, y: 20 } });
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
