import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { ReportedPost } from "contract";
import { sampleQuestions } from "../src/lib/pretend-community";
import { samples } from "../src/lib/samples";

const at = new Date().toISOString();
const base = { targetType: "reply" as const, questionId: "q3", questionTitle: "A question", isSuspended: false, isHidden: false, createdAt: at, reportedAt: at, decidedAt: null };
const leak: ReportedPost = { ...base, targetId: "r5", author: { username: "dimas-k", displayName: "Dimas", isAdmin: false }, body: "TOKEN=1", reasons: { secret: 1 } };
const spam: ReportedPost = { ...base, targetId: "r4", author: { username: "cheap", displayName: "Cheap", isAdmin: false }, body: "<img src=x onerror=alert(1)> https://evil.example", reasons: { spam: 2, rude: 1 } };

/** A tiny moderation API that remembers what you decide. */
async function api(page: Page, posts: ReportedPost[], role: "admin" | "member" = "admin") {
  const sent: { call: string; body: unknown }[] = [];
  const broken = new Set<string>();
  let people: { username: string; displayName: string; since: string }[] = [];
  await page.route("/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/", "");
    if (path === "me") return route.fulfill({ json: { ...samples.admin!, role, reportsWaiting: role === "admin" ? 2 : 0 } });
    if (path.startsWith("discussions/")) return route.fulfill({ json: { ...sampleQuestions[2]!, replies: sampleQuestions[2]!.replies.map((r) => (r.id === "r4" ? { ...r, isHidden: true, body: role === "admin" ? r.body : "" } : r)) } });
    if (request.method() !== "GET") sent.push({ call: `${request.method()} ${path}`, body: request.postDataJSON() });
    if (broken.has(`${request.method()} ${path}`)) return route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE", message: "", requestId: "r" } } });
    if (path === "moderation/overview") return route.fulfill({ json: { waiting: posts.filter((p) => !p.decidedAt).length, hidden: 0, suspended: people.length, unanswered: 4 } });
    if (path === "moderation/reports") return route.fulfill({ json: { posts: posts.filter((p) => (p.decidedAt !== null) === (url.searchParams.get("status") === "done")), next: null } });
    if (path === "moderation/posts") {
      const { targetId, decision } = request.postDataJSON();
      const post = posts.find((p) => p.targetId === targetId)!;
      post.isHidden = decision === "hide";
      post.decidedAt = decision === "reopen" ? null : at;
    } else if (path.startsWith("moderation/users/")) {
      people = request.postDataJSON().status === "suspended" ? [{ username: path.split("/")[2]!, displayName: "Cheap", since: at }] : [];
    } else if (path === "moderation/users") return route.fulfill({ json: { people } });
    return route.fulfill({ json: {} });
  });
  return { sent, broken };
}
const fresh = () => [structuredClone(leak), structuredClone(spam)];
const cards = (page: Page) => page.locator("[data-posts] > li");

test("a member never gets to see the page, or a way to it", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => r.url().includes("/api/moderation") && calls.push(r.url()));
  await api(page, fresh(), "member");
  await page.goto("/app/moderation");
  await expect(page).toHaveURL("/errors/403");
  expect(calls).toEqual([]);
  await page.goto("/app/community");
  await expect(page.locator("[data-initials]")).not.toBeEmpty();
  await expect(page.locator('a[href="/app/moderation"]').locator("visible=true")).toHaveCount(0);
  await page.goto("/app/community/question?id=q3");
  await expect(page.locator('[data-id="r4"]').getByText("An admin hid this because it broke the rules.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Hide|Put it back)$/ })).toHaveCount(0);
});

test("an admin finds the page from the menu and the community", async ({ page }) => {
  await api(page, fresh());
  await page.goto("/app/community");
  await expect(page.getByRole("link", { name: "Community watch" })).toBeVisible();
  await page.locator("[data-initials]").click();
  await page.getByRole("link", { name: "Community watch 2 waiting" }).click();
  await expect(page).toHaveURL("/app/moderation");
  await expect(cards(page)).toHaveCount(2);
});

test("hiding and keeping empties the list, and undo brings a post back", async ({ page }) => {
  const { sent } = await api(page, fresh());
  await page.goto("/app/moderation");
  await expect(cards(page).first()).toContainText("Look at this first");
  await expect(cards(page).nth(1)).toContainText("Spam (2)");
  // Reported text is text, never HTML.
  await expect(cards(page).nth(1).locator("img, [data-body] a")).toHaveCount(0);
  await cards(page).first().getByRole("button", { name: "Hide it" }).click();
  await expect(page.getByText("Hidden. Nobody else can see it now.")).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
  await expect(page.locator("[data-number=waiting]")).toHaveText("1");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cards(page)).toHaveCount(2);
  await cards(page).nth(1).getByRole("button", { name: "It's fine" }).click();
  await expect(cards(page)).toHaveCount(1);
  expect(sent.map((s) => s.body)).toEqual([
    { targetType: "reply", targetId: "r5", decision: "hide" },
    { targetType: "reply", targetId: "r5", decision: "reopen" },
    { targetType: "reply", targetId: "r4", decision: "keep" },
  ]);
  await page.getByRole("tab", { name: "Done" }).click();
  await expect(page).toHaveURL("/app/moderation?show=done");
  await expect(cards(page).first()).toContainText("Kept");
});

test("deleting asks first, then it's gone for good", async ({ page }) => {
  const posts = fresh();
  const { sent, broken } = await api(page, posts);
  await page.goto("/app/moderation");
  const remove = cards(page).nth(1).getByRole("button", { name: "Delete it" });
  const dialog = page.getByRole("dialog", { name: "Delete this reply?" });
  await remove.click();
  await dialog.getByRole("button", { name: "Never mind" }).click();
  expect(sent).toEqual([]);
  broken.add("DELETE replies/r4");
  await remove.click();
  await dialog.getByRole("button", { name: "Delete it" }).click();
  await expect(dialog.getByText("That didn't work.")).toBeVisible();
  broken.clear();
  posts.pop();
  await dialog.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText("Deleted for good.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();
  await expect(cards(page)).toHaveCount(1);
});

test("an admin can delete someone else's post from the question, a member can't", async ({ page }) => {
  for (const role of ["admin", "member"] as const) {
    await page.unrouteAll();
    await api(page, fresh(), role);
    await page.goto("/app/community/question?id=q3");
    await expect(page.locator('[data-id="r5"]')).toBeVisible();
    await expect(page.locator('[data-id="r5"]').getByRole("button", { name: "Delete" })).toHaveCount(role === "admin" ? 1 : 0);
  }
});

test("suspending asks first, and can be undone later", async ({ page }) => {
  const { sent } = await api(page, fresh());
  await page.goto("/app/moderation");
  await page.getByRole("button", { name: "Suspend Cheap" }).click();
  await page.getByRole("button", { name: "Never mind" }).click();
  expect(sent).toEqual([]);
  await page.getByRole("button", { name: "Suspend Cheap" }).click();
  await page.getByRole("button", { name: "Suspend", exact: true }).click();
  await expect(page.getByText("Cheap is suspended.")).toBeVisible();
  await page.getByRole("tab", { name: "Waiting" }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Let them back in" }).click();
  await expect(page.getByRole("heading", { name: "Nobody is suspended" })).toBeVisible();
  expect(sent).toEqual([
    { call: "PATCH moderation/users/cheap", body: { status: "suspended" } },
    { call: "PATCH moderation/users/cheap", body: { status: "active" } },
  ]);
});

test("when something breaks, the post stays and you can try again", async ({ page }) => {
  const { broken } = await api(page, fresh());
  broken.add("PATCH moderation/posts").add("GET moderation/reports");
  await page.goto("/app/moderation");
  await expect(page.getByText("We couldn't load this.")).toBeVisible();
  broken.delete("GET moderation/reports");
  await page.getByRole("button", { name: "Try again" }).click();
  await cards(page).first().getByRole("button", { name: "Hide it" }).click();
  await expect(cards(page).first()).toContainText("That didn't work.");
  await expect(cards(page)).toHaveCount(2);
});

test("an admin can put a hidden reply back from the question itself", async ({ page }) => {
  const { sent } = await api(page, fresh());
  await page.goto("/app/community/question?id=q3");
  await expect(page.locator('[data-id="r4"]').getByText("Hidden. Only admins can see it.")).toBeVisible();
  await page.getByRole("button", { name: "Put it back" }).click();
  await expect.poll(() => sent[0]?.body).toEqual({ targetType: "reply", targetId: "r4", decision: "keep" });
});

for (const width of [320, 768, 1280]) {
  test(`fits and stays accessible at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 800 });
    await api(page, [{ ...leak, body: "averylongword".repeat(40) }, structuredClone(spam)]);
    await page.goto("/app/moderation");
    await expect(cards(page)).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.goto("/app/community");
    await page.getByRole("combobox", { name: "Case" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
