import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { ErrorCode, Me } from "contract";
import { samples } from "../src/lib/samples";

const address = "/app/cases/shop-down-after-update";
const right = "K01-418B-AE6B";
const debrief = { lesson: "x", what: "It looked at `localhost`. <b>Not bold</b>", diff: [" environment:", "-  DB_HOST: localhost", "+  DB_HOST: db"], next: "Test in containers." };

/** A small API that remembers what it was asked. */
async function open(page: Page, account: Me, refuse: Partial<Record<string, ErrorCode>> = {}) {
  const asked: string[] = [];
  await page.route("/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/", "");
    asked.push(path);
    const code = refuse[path];
    if (code) return route.fulfill({ status: code === "SIGN_IN_REQUIRED" ? 401 : 400, json: { error: { code, message: code, requestId: "r" } } });
    if (path === "me") return route.fulfill({ json: account });
    if (path === "cases/01/session") return route.fulfill({ json: { caseId: "01", sessionCode: "XY98ZW76", download: "x" } });
    if (path === "cases/01/debrief") return route.fulfill({ json: debrief });
    if (path !== "cases/01/submit") return route.fulfill({ json: {} });
    if ((route.request().postDataJSON() as { code: string }).code === right) return route.fulfill({ json: { status: "solved", solvedCount: 1, newBadges: ["first-bolt"] } });
    return route.fulfill({ status: 400, json: { error: { code: "CODE_MISMATCH", message: "", requestId: "r" } } });
  });
  await page.goto(address);
  await expect(page.locator("[data-loading]")).toBeHidden();
  return asked;
}
const form = (page: Page) => ({ code: page.getByLabel("Code", { exact: true }), send: page.getByRole("button", { name: "Check code" }) });

test("start, open a hint, fix it and get the badge, all with the keyboard", async ({ page }) => {
  const asked = await open(page, samples.first!);
  await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Stuck?" })).toBeHidden();
  await page.getByRole("button", { name: "Start this case" }).press("Enter");
  await expect(page.locator("[data-command]")).toHaveText("./yard start --session XY98ZW76");
  await expect(page.locator("#work")).toBeFocused();
  await page.getByRole("button", { name: /^Hint 1/ }).press("Enter");
  await expect(page.getByText("Read the shop's logs.")).toBeVisible();
  await form(page).code.focus();
  await page.keyboard.type("k01 418b ae6b");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "That's fixed. Here's what was going on." })).toBeFocused();
  await expect(page.getByText("First Bolt is yours")).toBeVisible();
  await expect(page.locator("[data-diff] .new")).toHaveText("+  DB_HOST: db");
  await expect(page.locator("[data-seen]")).toHaveText("Every page loads, products included.");
  await expect(page.locator("[data-scene]")).toHaveAttribute("data-screen", "ok");
  await expect(form(page).code).toBeHidden();
  expect(asked).toEqual(["me", "cases/01/session", "cases/01/hints/1", "cases/01/submit", "cases/01/debrief"]);
});

test("a wrong code says so and stays in the box", async ({ page }) => {
  const asked = await open(page, samples.going!);
  const { code, send } = form(page);
  await code.fill("hello");
  await send.click();
  await expect(page.getByText("That doesn't look like a code. It should look like K01-XXXX-XXXX.")).toBeVisible();
  expect(asked).toEqual(["me"]);
  await code.fill("K01-0000-0000");
  await send.click();
  await expect(page.getByText("That code doesn't match this case.")).toBeVisible();
  await expect(code).toHaveValue("K01-0000-0000");
  await expect(code).toBeFocused();
  await code.press("End");
  await code.press("Backspace");
  await expect(page.getByText("That code doesn't match this case.")).toBeHidden();
});

for (const [code, text] of [["TOO_MANY_ATTEMPTS", "Too many wrong codes. Try again in 10 minutes."], ["UNAVAILABLE", "Your code is still here, so try again in a minute."], ["SIGN_IN_REQUIRED", "Your session ended."]] as const) {
  test(`sending a code while the API says ${code} explains what to do`, async ({ page }) => {
    await open(page, samples.going!, { "cases/01/submit": code });
    await form(page).code.fill(right);
    await form(page).send.click();
    await expect(page.getByText(text)).toBeVisible();
    await expect(form(page).code).toHaveValue(right);
    await expect(form(page).send).toBeEnabled();
  });
}

test("hints open in order", async ({ page }) => {
  await open(page, samples.first!);
  await page.getByRole("button", { name: "Start this case" }).click();
  const third = page.getByRole("button", { name: /^Hint 3/ });
  await expect(third).toHaveAttribute("aria-disabled", "true");
  await third.click({ force: true });
  await expect(page.getByText("can call each other by service name")).toBeHidden();
  for (const n of [1, 2, 3]) await page.getByRole("button", { name: new RegExp(`^Hint ${n}`) }).click();
  await expect(page.getByText("can call each other by service name")).toBeVisible();
});

test("the answer takes a second yes, and the case can still be solved", async ({ page }) => {
  const asked = await open(page, samples.going!);
  await page.getByRole("button", { name: "Show me the answer" }).click();
  await expect(page.getByRole("button", { name: "Keep trying" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Show me the answer" })).toBeFocused();
  expect(asked).toEqual(["me"]);
  await page.getByRole("button", { name: "Show me the answer" }).click();
  await page.getByRole("button", { name: "Show the answer" }).click();
  await expect(page.getByRole("heading", { name: "Here's what was going on" })).toBeFocused();
  await form(page).code.fill(right);
  await form(page).send.click();
  await expect(page.getByRole("heading", { name: "That's fixed." })).toBeVisible();
});

test("a visitor shows where it breaks", async ({ page }) => {
  await open(page, samples.first!);
  await page.getByRole("button", { name: "Send a visitor" }).click();
  await expect(page.getByText("The shop asked its database and nobody answered.")).toBeVisible();
  await expect(page.locator("[data-scene]")).toHaveAttribute("data-screen", "error");
  await expect(page.getByRole("button", { name: "Send a visitor" })).toBeEnabled();
});

test("coming back to a solved case shows it fixed, without the party", async ({ page }) => {
  await open(page, samples.done!);
  await expect(page.getByRole("heading", { name: "That's fixed." })).toBeVisible();
  await expect(page.getByText("First Bolt is yours")).toBeHidden();
  await expect(page.getByText("<b>Not bold</b>")).toBeVisible();
  await expect(page.locator("[data-what] code")).toHaveText("localhost");
});

test("the explanation can be loaded again", async ({ page }) => {
  const refuse: Partial<Record<string, ErrorCode>> = { "cases/01/debrief": "UNAVAILABLE" };
  await open(page, samples.done!, refuse);
  await expect(page.getByText("We couldn't load the explanation.")).toBeVisible();
  delete refuse["cases/01/debrief"];
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Test in containers.")).toBeVisible();
});

test("neither the answer nor the salt is in the page's source", async ({ request }) => {
  const source = await (await request.get(address)).text();
  for (const secret of ["corner-shop", "DB_HOST", "smoke test", "Dev only"]) expect(source).not.toContain(secret);
});

test("on a phone it sends you to your laptop", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, samples.going!);
  await expect(page.getByRole("heading", { name: "You'll need your laptop for this one" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download ZIP" })).toBeHidden();
});

for (const [name, width] of [["first", 1280], ["done", 1280], ["done", 360]] as const) {
  test(`the ${name} state has no accessibility problems and spills nothing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, samples[name]!);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}
