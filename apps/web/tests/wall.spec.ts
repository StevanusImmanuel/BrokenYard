import { expect, test, type Page } from "@playwright/test";
import type { Me } from "contract";
import { samples } from "../src/lib/samples";

async function open(page: Page, account: Me) {
  await page.route("/api/me", (route) => route.fulfill({ json: account }));
  await page.goto("/app/wall");
  await expect(page.locator("[data-groups]")).toBeVisible();
}
const group = (page: Page, name: string) => page.locator(`[data-group=${name}] h3`);

test("every badge hangs in one place, sorted by how close it is", async ({ page }) => {
  await open(page, samples.done!);
  await expect(group(page, "yours")).toHaveText(["First Bolt"]);
  await expect(group(page, "reach")).toHaveText(["Hands Dirty", "Basics Done", "No Peeking", "Good Neighbor", "Halfway There", "Past the Middle"]);
  await expect(group(page, "later")).toHaveText(["Night Shift", "Workshop Chief"]);
  await expect(page.locator("[data-badge=first-bolt]")).toContainText("Yours since");
  await expect(page.locator("[data-badge=hands-dirty]")).toContainText("1 of 5");
  await expect(page.locator("[data-badge=no-peeking]")).toContainText("0 of 5");
});

test("an empty wall says how to start", async ({ page }) => {
  await open(page, samples.first!);
  await expect(page.getByText("Nothing here yet. Fix your first case and First Bolt goes up.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Pick a case" })).toHaveAttribute("href", "/app/cases");
});

test("the dashboard and the account menu both lead here", async ({ page }) => {
  await page.route("/api/me", (route) => route.fulfill({ json: samples.going }));
  await page.goto("/app");
  await page.getByRole("link", { name: "See all nine badges" }).click();
  await expect(page).toHaveURL("/app/wall");
  await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL("/app/settings");
});
