import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { samples } from "../src/lib/samples";

/** An account that remembers what's saved. Usernames in `taken` are refused. */
async function open(page: Page, { taken = [] as string[], down = false } = {}) {
  const sent: { method: string; body: unknown }[] = [];
  let me = { ...samples.done!, bio: "Learning." as string | null };
  await page.route("/api/me", async (route) => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: me });
    const body = route.request().postDataJSON() as Partial<typeof me>;
    sent.push({ method, body });
    if (down) return route.fulfill({ status: 503, json: {} });
    if (body.username && taken.includes(body.username)) return route.fulfill({ status: 409, json: { error: { code: "USERNAME_TAKEN", message: "", requestId: "r" } } });
    me = { ...me, ...body };
    return route.fulfill({ json: me });
  });
  await page.goto("/app/settings");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Rani Putri");
  return sent;
}
const save = (page: Page) => page.getByRole("button", { name: "Save changes" });

test("changes show on your pass while you type, and save", async ({ page }) => {
  const sent = await open(page);
  await expect(save(page)).toHaveAttribute("aria-disabled", "true");
  await page.getByLabel("Name", { exact: true }).fill("Rani <b>P</b>");
  await page.getByLabel("Username").fill("Rani-Fixes");
  await page.getByLabel("About you").fill("");
  await expect(page.locator("[data-shown-name]")).toHaveText("Rani <b>P</b>");
  await expect(page.locator("[data-shown-username]")).toHaveText("@rani-fixes");
  await expect(page.locator("[data-shown-bio]")).toHaveText("Nothing here yet.");
  await expect(page.getByText("Not saved yet")).toBeVisible();
  await save(page).click();
  await expect(page.getByText("Saved", { exact: false }).last()).toBeVisible();
  expect(sent).toEqual([{ method: "PATCH", body: { displayName: "Rani <b>P</b>", username: "rani-fixes", bio: null } }]);
  await expect(save(page)).toHaveAttribute("aria-disabled", "true");
});

test("bad and taken usernames are explained next to the box", async ({ page }) => {
  const sent = await open(page, { taken: ["grep"] });
  const username = page.getByLabel("Username");
  await username.fill("-x");
  await save(page).click();
  await expect(page.getByText("Use 3 to 30 small letters, numbers or hyphens.")).toBeVisible();
  await expect(username).toBeFocused();
  expect(sent).toEqual([]);
  await username.fill("grep");
  await save(page).click();
  await expect(page.getByText("Someone already has that username.")).toBeVisible();
  await expect(username).toHaveValue("grep");
});

test("when saving fails, nothing you typed is lost", async ({ page }) => {
  await open(page, { down: true });
  await page.getByLabel("About you").fill("Still here");
  await save(page).click();
  await expect(page.getByText("We couldn't save that. Try again in a minute.")).toBeVisible();
  await expect(page.getByLabel("About you")).toHaveValue("Still here");
  await expect(save(page)).toHaveAttribute("aria-disabled", "false");
});

test("deleting takes the word, and Escape backs out", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sent = await open(page);
  const ask = page.getByRole("button", { name: "Delete account" });
  await ask.click();
  const box = page.getByRole("dialog", { name: "Delete your account?" });
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await ask.click();
  await box.getByLabel("Type delete to confirm").fill("delet");
  await box.getByLabel("Type delete to confirm").press("Enter");
  expect(sent).toEqual([]);
  await box.getByLabel("Type delete to confirm").fill("delete");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await box.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByRole("heading", { name: "Your account is gone" })).toBeFocused();
  expect(sent.map((one) => one.method)).toEqual(["DELETE"]);
});

test("a failed delete says the account is still there", async ({ page }) => {
  await open(page, { down: true });
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Type delete to confirm").fill("delete");
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText("Your account is still here.")).toBeVisible();
});
