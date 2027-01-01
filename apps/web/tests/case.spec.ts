import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { completionCode, type ErrorCode, type Me } from "contract";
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
    if (path === "cases/01/clock") {
      const { isRunning } = route.request().postDataJSON() as { isRunning: boolean };
      return route.fulfill({ json: { ms: isRunning ? 1000 : 62_000, isRunning } });
    }
    if (path !== "cases/01/submit") return route.fulfill({ json: {} });
    if ((route.request().postDataJSON() as { code: string }).code === right) return route.fulfill({ json: { status: "solved", solvedCount: 1, newBadges: account.badges.length ? [] : ["first-bolt"], ms: 125_000, isBest: true, hints: 0 } });
    return route.fulfill({ status: 400, json: { error: { code: "CODE_MISMATCH", message: "", requestId: "r" } } });
  });
  await page.goto(address);
  await expect(page.locator("[data-loading]")).toBeHidden();
  return asked;
}
const step = (page: Page, n: number) => page.locator(`[data-step="${n}"]`);
const openStep = (page: Page, n: number) => page.locator(`[data-open-step="${n}"]`).click();
const form = (page: Page) => ({ code: page.getByLabel("Your code", { exact: true }), send: page.getByRole("button", { name: "Check code" }) });

test("start, open a hint, fix it and get the badge, all with the keyboard", async ({ page }) => {
  const asked = await open(page, samples.first!);
  await expect(step(page, 1)).toHaveAttribute("data-status", "now");
  for (const n of [2, 3, 4]) await expect(step(page, n).locator("[data-open-step]")).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Start this case" }).press("Enter");
  await expect(page.locator("#start-command")).toHaveText("./yard start --session XY98ZW76");
  await expect(step(page, 2).locator("[data-open-step]")).toBeFocused();
  await expect(page.getByText("This message just came in")).toBeHidden();
  await page.getByRole("button", { name: "It's running" }).press("Enter");
  await expect(step(page, 2)).toHaveAttribute("data-status", "done");
  await page.getByRole("button", { name: /^Hint 1/ }).press("Enter");
  await expect(page.getByText("Read the shop's logs.")).toBeVisible();
  await page.getByRole("button", { name: "I think I fixed it" }).press("Enter");
  await form(page).code.focus();
  await page.keyboard.type("k01 418b ae6b");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "That's fixed. Here's what was going on." })).toBeFocused();
  await expect(page.getByText("First Bolt is yours")).toBeVisible();
  await expect(page.locator("[data-diff] .new")).toHaveText("+  DB_HOST: db");
  await expect(page.locator("[data-scene]")).toHaveAttribute("data-screen", "ok");
  await expect(form(page).code).toBeHidden();
  await expect(page.locator("[data-debrief] [data-scene]")).toBeVisible();
  expect(asked).toEqual(["me", "cases/01/session", "cases/01/clock", "cases/01/hints/1", "cases/01/submit", "cases/01/debrief"]);
});

test("half a code, a wrong code and another case's code each get their own answer", async ({ page }) => {
  const asked = await open(page, samples.going!);
  await openStep(page, 4);
  const { code, send } = form(page);
  const says = page.locator("#code-says");
  for (const typed of ["hello", "K01-418B", ""]) {
    await code.fill(typed);
    await send.click();
    await expect(says).toContainText("That isn't a full code yet.");
  }
  await code.fill("K02-418B-AE6B");
  await send.click();
  await expect(says).toHaveText("That code is for case 02. The one for this case starts with K01.");
  expect(asked).toEqual(["me"]);
  // The right shape, so it's wrong and not incomplete. Letters past F never show up in real codes.
  for (const typed of ["K01-0000-0000", "K01-WXYZ-1234", "k01 abcd efgh"]) {
    await code.fill(typed);
    await expect(says).toBeEmpty();
    await send.click();
    await expect(says).toContainText("That's not the right code.");
  }
  await expect(code).toHaveValue("K01-ABCD-EFGH");
  await expect(code).toBeFocused();
});

test("steps open and close, and your place is kept for next time", async ({ page }) => {
  await open(page, samples.first!);
  await page.getByRole("button", { name: "Start this case" }).click();
  await page.getByRole("button", { name: "It's running" }).click();
  await openStep(page, 1);
  await expect(page.getByText("This message just came in")).toBeVisible();
  await openStep(page, 1);
  await expect(page.getByText("This message just came in")).toBeHidden();
  await page.unroute("/api/**");
  await open(page, { ...samples.going!, progress: [{ ...samples.going!.progress[0]!, hintsOpened: 0 }] });
  await expect(step(page, 3)).toHaveAttribute("data-status", "now");
  await expect(page.getByRole("button", { name: "I think I fixed it" })).toBeVisible();
});

for (const [code, text] of [["TOO_MANY_ATTEMPTS", "Too many wrong codes. Try again in 10 minutes."], ["UNAVAILABLE", "Your code is still here, so try again in a minute."], ["SIGN_IN_REQUIRED", "Your session ended."]] as const) {
  test(`sending a code while the API says ${code} explains what to do`, async ({ page }) => {
    await open(page, samples.going!, { "cases/01/submit": code });
    await openStep(page, 4);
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
  await page.getByRole("button", { name: "It's running" }).click();
  const third = page.getByRole("button", { name: /^Hint 3/ });
  await expect(third).toHaveAttribute("aria-disabled", "true");
  await third.click({ force: true });
  await expect(page.getByText("can call each other by service name")).toBeHidden();
  for (const n of [1, 2, 3]) await page.getByRole("button", { name: new RegExp(`^Hint ${n}`) }).click();
  await expect(page.getByText("can call each other by service name")).toBeVisible();
});

test("the answer takes a second yes, and the case can still be solved", async ({ page }) => {
  const asked = await open(page, samples.going!);
  await page.getByRole("button", { name: "Still stuck? Show me the answer" }).click();
  await expect(page.getByRole("button", { name: "Keep trying" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Still stuck? Show me the answer" })).toBeFocused();
  expect(asked).toEqual(["me"]);
  await page.getByRole("button", { name: "Still stuck? Show me the answer" }).click();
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

test("no Docker yet leads to setup, and back to the same case", async ({ page }) => {
  await open(page, samples.first!);
  await page.getByRole("link", { name: "I don't have Docker yet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Get your laptop ready" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to case 01" })).toHaveCount(2);
  await page.getByRole("link", { name: "Back to case 01" }).first().click();
  await expect(page).toHaveURL(address);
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
  await open(page, samples.first!);
  await page.getByRole("button", { name: "Start this case" }).click();
  await expect(page.getByRole("heading", { name: "This part needs your laptop" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download ZIP" })).toBeHidden();
});

for (const [name, width] of [["first", 1280], ["going", 1280], ["going", 360], ["done", 1280], ["done", 360]] as const) {
  test(`the ${name} state has no accessibility problems and spills nothing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, samples[name]!);
    // Look inside every step, not only the open one.
    await page.evaluate(() => document.querySelectorAll<HTMLElement>("[data-body]").forEach((body) => (body.hidden = false)));
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test("the download link gives a ZIP with the case in it", async ({ request }) => {
  const reply = await request.get("/app/downloads/01-shop-down-after-update.zip");
  expect(reply.status()).toBe(200);
  const body = await reply.body();
  expect(body.subarray(0, 2).toString()).toBe("PK");
  expect(body.includes("docker-compose.yml")).toBe(true);
  expect((await request.get("/app/downloads/21-not-a-case-yet.zip")).status()).toBe(404);
});

const clock = (page: Page) => page.locator("[data-clock]");

test("the clock starts once the shop is running, and waits while you pause it", async ({ page }) => {
  await page.clock.install();
  const asked = await open(page, samples.first!);
  await expect(clock(page)).toBeHidden();
  await page.getByRole("button", { name: "Start this case" }).click();
  await expect(clock(page)).toContainText("Not started yet");
  expect(asked).not.toContain("cases/01/clock");
  await page.getByRole("button", { name: "It's running" }).click();
  await expect(clock(page)).toContainText("Time on this case");
  await expect(clock(page).getByRole("button", { name: "Pause" })).not.toHaveAttribute("aria-disabled");
  await expect(clock(page).locator("[data-digits]")).toHaveText("0:01");
  await page.clock.runFor(61_000);
  await expect(clock(page).locator("[data-digits]")).toHaveText("1:02");
  await clock(page).getByRole("button", { name: "Pause" }).click();
  await expect(clock(page)).toContainText("Paused");
  await expect(clock(page).getByRole("button", { name: "Carry on" })).not.toHaveAttribute("aria-disabled");
  await page.clock.runFor(30_000);
  await expect(clock(page).locator("[data-digits]")).toHaveText("1:02");
  // Going on to the next step doesn't undo a pause.
  await page.getByRole("button", { name: "I think I fixed it" }).click();
  await expect(clock(page)).toContainText("Paused");
  await clock(page).getByRole("button", { name: "Carry on" }).click();
  await expect(clock(page)).toContainText("Time on this case");
});

test("a pause that doesn't get through is taken back", async ({ page }) => {
  await open(page, samples.going!, { "cases/01/clock": "INTERNAL_ERROR" });
  await expect(clock(page).locator("[data-digits]")).toHaveText(/^12:3\d$/);
  await clock(page).getByRole("button", { name: "Pause" }).click();
  await expect(clock(page)).toContainText("That didn't save. Try again.");
  await expect(clock(page).getByRole("button", { name: "Pause" })).toBeVisible();
});

test("a solved case can be done again, and shows when you were faster", async ({ page }) => {
  const asked = await open(page, samples.done!);
  await expect(page.locator("[data-time]")).toHaveText(/Fixed in 23 min 14 sec\s*1 hint/);
  await expect(clock(page)).toBeHidden();
  await page.getByRole("button", { name: "Do it again" }).click();
  await expect(step(page, 2)).toHaveAttribute("data-status", "now");
  await expect(page.locator("#reset-command")).toHaveText("./yard reset");
  await expect(page.getByRole("heading", { name: "Here's what was going on" })).toBeHidden();
  await expect(clock(page).locator("[data-digits]")).toHaveText("0:00");
  await expect(page.locator("[data-scene]")).not.toHaveAttribute("data-screen", "ok");
  await openStep(page, 3);
  for (const hint of await page.locator("[data-hint] > p").all()) await expect(hint).toBeHidden();
  await expect(page.getByRole("button", { name: "Still stuck?" })).toBeHidden();
  await page.getByRole("button", { name: "I think I fixed it" }).click();
  await form(page).code.fill(right);
  await form(page).send.click();
  await expect(page.locator("[data-time]")).toHaveText(/Fixed in 2 min 5 sec\s*No hints\s*Your fastest yet/);
  await expect(page.getByText("First Bolt is yours")).toBeHidden();
  await expect(page.getByRole("button", { name: "Do it again" })).toBeVisible();
  expect(asked).toContain("cases/01/again");
});

test("coming back in the middle of a second go carries on, and you can drop it", async ({ page }) => {
  const [shop] = samples.done!.progress;
  const asked = await open(page, { ...samples.done!, progress: [{ ...shop!, isAgain: true, clock: { ms: 65_000, isRunning: true } }] });
  await expect(clock(page).locator("[data-digits]")).toHaveText(/^1:0\d$/);
  // The hint from this go is still open, so that's the step you were on.
  await expect(page.locator("[data-hint='1'] > p")).toBeVisible();
  await page.getByRole("button", { name: "Never mind, show me what it was" }).click();
  await expect(page.getByRole("heading", { name: "That's fixed. Here's what was going on." })).toBeVisible();
  await expect(clock(page)).toBeHidden();
  expect(asked.filter((path) => path === "cases/01/again")).toHaveLength(1);
});

for (const width of [320, 1280]) {
  test(`the clock and the time card fit and stay accessible at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 800 });
    for (const account of [samples.going!, samples.done!]) {
      await open(page, account);
      await page.unroute("/api/**");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  });
}

test("a pause in another tab shows up when you come back to this one", async ({ page }) => {
  const account = structuredClone(samples.going!);
  await open(page, account);
  await expect(clock(page)).toContainText("Time on this case");
  account.progress[0]!.clock = { ms: 90_000, isRunning: false };
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(clock(page)).toContainText("Paused");
  await expect(clock(page).locator("[data-digits]")).toHaveText("1:30");
});

test("case 02 loses the products on every redeploy, until it's fixed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [shop] = samples.done!.progress;
  const account = { ...samples.first!, progress: [{ ...shop!, caseId: "02" }] };
  await page.route("/api/**", (route) => route.fulfill({ json: route.request().url().endsWith("debrief") ? debrief : samples.first! }));
  await page.goto("/app/cases/every-deploy-wipes-the-data");
  const scene = page.locator("[data-scene]");
  await expect(scene).toHaveAttribute("data-screen", "ok");
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole("button", { name: "Redeploy it" }).click();
    await expect(scene).toHaveAttribute("data-screen", "gone");
    await expect(page.locator("[data-good]").first()).toBeHidden();
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.unroute("/api/**");
  await page.route("/api/**", (route) => route.fulfill({ json: route.request().url().endsWith("debrief") ? debrief : account }));
  await page.reload();
  await expect(page.locator("[data-volume]")).toBeVisible();
  await expect(scene).toHaveAttribute("data-screen", "ok");
  await expect(page.locator("[data-good]").first()).toBeVisible();
});

test("case 03 shows a 502, then the shop once Nginx knocks on the right port", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 800 });
  const reply = (account: Me) => page.route("/api/**", (route) => route.fulfill({ json: route.request().url().endsWith("debrief") ? debrief : account }));
  await reply(samples.first!);
  await page.goto("/app/cases/site-up-but-502");
  const scene = page.locator("[data-scene]");
  await page.getByRole("button", { name: "Send a visitor" }).click();
  await expect(scene).toHaveAttribute("data-screen", "bad");
  await expect(page.getByText("So Nginx told them 502.")).toBeVisible();
  await expect(scene.getByText("3000")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // No name covers another, even on a small phone.
  const boxes = await Promise.all((await scene.locator(".names li > span").all()).map((name) => name.boundingBox()));
  for (let i = 1; i < boxes.length; i += 1) expect(boxes[i]!.x).toBeGreaterThanOrEqual(boxes[i - 1]!.x + boxes[i - 1]!.width);

  const [shop] = samples.done!.progress;
  await page.unroute("/api/**");
  await reply({ ...samples.done!, progress: [{ ...shop!, caseId: "03" }] });
  await page.reload();
  await expect(scene).toHaveAttribute("data-screen", "ok");
});

test("case 04 keeps visitors at the door until it's fixed, and doesn't give the answer away", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 800 });
  const reply = (account: Me) => page.route("/api/**", (route) => route.fulfill({ json: route.request().url().endsWith("debrief") ? debrief : account }));
  await reply(samples.first!);
  await page.goto("/app/cases/container-runs-browser-disagrees");
  const scene = page.locator("[data-scene]");
  await expect(scene.getByText("STAFF")).toBeVisible();
  await expect(scene.getByText("OPEN")).toBeHidden();
  await page.getByRole("button", { name: "Send a visitor" }).click();
  await expect(scene).toHaveAttribute("data-screen", "error");
  await expect(page.getByText("for people who are already inside")).toBeVisible();
  await expect(page.getByText("0.0.0.0")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  const [shop] = samples.done!.progress;
  await page.unroute("/api/**");
  await reply({ ...samples.done!, progress: [{ ...shop!, caseId: "04" }] });
  await page.reload();
  await expect(scene).toHaveAttribute("data-screen", "ok");
  await expect(scene.getByText("OPEN")).toBeVisible();
  await expect(scene.getByText("STAFF")).toBeHidden();
});

const scenes = [
  { id: "05", slug: "two-services-one-port", send: "Start everything", broken: "half", says: "went for the same one", fixed: "both" },
  { id: "06", slug: "database-refuses-to-start", send: "Start the database", broken: "error", says: "came out blank", fixed: "ok" },
  { id: "07", slug: "fixed-but-old-version-shows", send: "Take it down, then up", broken: "page", says: "It's version 1.0 again", fixed: "page" },
  { id: "08", slug: "shop-gives-up-too-early", send: "Boot the server", broken: "error", says: "the shop went home for good", fixed: "ok" },
  { id: "09", slug: "installed-modules-go-missing", send: "Start the shop", broken: "error", says: "slid in front of the shelf", fixed: "ok" },
  { id: "10", slug: "product-photos-wont-upload", send: "Upload a photo", broken: "error", says: "So the photo came back", fixed: "ok" },
  { id: "11", slug: "script-docker-cant-find", send: "Open the shop", broken: "error", says: "So nobody opens up", fixed: "ok" },
  { id: "12", slug: "image-got-too-big", send: "Deploy it", broken: "ok", says: "It gets there in the end", fixed: "ok" },
  { id: "13", slug: "monthly-report-kills-the-shop", send: "Open the report", broken: "error", says: "the lights go out", fixed: "ok" },
  { id: "14", slug: "shop-and-database-cant-see-each-other", send: "Send a visitor", broken: "error", says: "behind a fence", fixed: "ok" },
  { id: "15", slug: "healthy-app-unhealthy-container", send: "Start everything", broken: "error", says: "Nginx stayed shut", fixed: "ok" },
  { id: "16", slug: "secret-key-in-the-image", send: "Scan the crate", broken: "error", says: "There's a key in there", fixed: "ok" },
  { id: "17", slug: "orders-vanish-on-restart", send: "Ring the bell", broken: "error", says: "the order is gone", fixed: "ok" },
  { id: "18", slug: "new-password-locked-out", send: "Try the key", broken: "error", says: "nobody changed the lock", fixed: "ok" },
  { id: "19", slug: "bad-release-roll-it-back", send: "Start the shop", broken: "error", says: "it can't take orders", fixed: "ok" },
  { id: "20", slug: "one-long-night", send: "Do the rounds", broken: "bad", says: "Three alarms", fixed: "ok" },
];
for (const { id, slug, send, broken, says, fixed } of scenes) {
  test(`case ${id} plays what goes wrong, and fits a small phone`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 320, height: 800 });
    const reply = (account: Me) => page.route("/api/**", (route) => route.fulfill({ json: route.request().url().endsWith("debrief") ? debrief : account }));
    await reply(samples.first!);
    await page.goto(`/app/cases/${slug}`);
    const scene = page.locator("[data-scene]");
    await page.getByRole("button", { name: send }).click();
    await expect(page.getByText(says)).toBeVisible();
    await expect(scene).toHaveAttribute("data-screen", broken);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const boxes = await Promise.all((await scene.locator(".names li > span").all()).map((name) => name.boundingBox()));
    for (let i = 1; i < boxes.length; i += 1) expect(boxes[i]!.x).toBeGreaterThanOrEqual(boxes[i - 1]!.x + boxes[i - 1]!.width);

    const [shop] = samples.done!.progress;
    await page.unroute("/api/**");
    await reply({ ...samples.done!, progress: [{ ...shop!, caseId: id }] });
    await page.reload();
    await expect(scene).toHaveAttribute("data-screen", fixed);
    if (id === "07") await expect(scene.locator("[data-version]").first()).toHaveText("1.1");
  });
}

test("two badges at once hang next to each other, clear of the drawing", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [shop] = samples.going!.progress;
  const account = { ...samples.going!, progress: [{ ...shop!, caseId: "05" }] };
  await page.route("/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("submit")) return route.fulfill({ json: { status: "solved", solvedCount: 5, newBadges: ["hands-dirty", "no-peeking"], ms: null, isBest: false, hints: 0 } });
    return route.fulfill({ json: path.endsWith("debrief") ? debrief : path.endsWith("session") ? { sessionCode: shop!.sessionCode, download: "/app/downloads/05-two-services-one-port.zip" } : account });
  });
  await page.goto("/app/cases/two-services-one-port");
  await page.locator('[data-open-step="4"]').click();
  await page.getByLabel("Your code", { exact: true }).fill(await completionCode(shop!.sessionCode, "05", "corner-shop-05"));
  await page.getByRole("button", { name: "Check code" }).click();
  await expect(page.getByText("Hands Dirty is yours")).toBeVisible();
  const [one, two, laptop] = await Promise.all([page.locator("[data-prize=hands-dirty]"), page.locator("[data-prize=no-peeking]"), page.locator("[data-scene] svg").first()].map((el) => el.boundingBox()));
  expect(two!.x).toBeGreaterThanOrEqual(one!.x + one!.width);
  expect(one!.x).toBeGreaterThanOrEqual(0);
  expect(two!.x + two!.width).toBeLessThanOrEqual(360);
  // The laptop's lid starts 78 of 300 down the drawing.
  expect(two!.y + two!.height).toBeLessThanOrEqual(laptop!.y + (laptop!.height * 78) / 300 + 2);
});
