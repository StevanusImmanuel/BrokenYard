import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Discussion, ErrorCode, Pass, QuestionSummary } from "contract";
import { sampleQuestions } from "../src/lib/pretend-community";
import { samples } from "../src/lib/samples";

const [waiting, answered] = sampleQuestions as [Discussion, Discussion, Discussion];
const summary = ({ id, caseId, title, author, createdAt, replies, acceptedReplyId }: Discussion): QuestionSummary => ({ id, caseId, title, author, createdAt, replies: replies.length, isAnswered: acceptedReplyId !== null });

/** Answers from `questions`, and writes down every request that isn't a plain read of the account. */
async function api(page: Page, questions: Discussion[], refuse: Partial<Record<string, ErrorCode>> = {}) {
  const asked: { call: string; body?: unknown }[] = [];
  await page.route("/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const call = `${request.method()} ${url.pathname.replace("/api/", "")}${url.search}`;
    if (call === "GET me") return route.fulfill({ json: samples.done });
    asked.push(request.method() === "GET" || request.method() === "DELETE" ? { call } : { call, body: request.postDataJSON() });
    const code = refuse[call];
    if (code) return route.fulfill({ status: code === "NOT_FOUND" ? 404 : 429, json: { error: { code, message: "", requestId: "r" } } });
    if (url.pathname === "/api/discussions" && request.method() === "GET") return route.fulfill({ json: { questions: questions.map(summary), next: null } });
    if (url.pathname === "/api/discussions") return route.fulfill({ json: { id: "new" } });
    const question = questions.find((q) => url.pathname === `/api/discussions/${q.id}`);
    if (request.method() === "GET") return question ? route.fulfill({ json: question }) : route.fulfill({ status: 404, json: { error: { code: "NOT_FOUND", message: "", requestId: "r" } } });
    return route.fulfill({ json: {} });
  });
  return asked;
}
const post = (page: Page, id: string) => page.locator(`[data-id="${id}"]`);
const copy = (question: Discussion) => structuredClone(question);

test("the list shows what's answered, and filters stay in the address", async ({ page }) => {
  const asked = await api(page, sampleQuestions);
  await page.goto("/app/community");
  await expect(page.getByText("3 questions")).toBeVisible();
  await expect(page.locator("[data-questions] li").nth(0)).toContainText("Needs an answer");
  await expect(page.locator("[data-questions] li").nth(1)).toContainText("Answered");
  await expect(page.locator("[data-questions] li").nth(2)).toContainText("Deleted user");
  await page.getByLabel("Search the questions").fill("port & 8080");
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("combobox", { name: "Case" }).click();
  await page.getByRole("option", { name: "The shop went down" }).click();
  await page.getByLabel("Only questions without an answer").check();
  await expect(page).toHaveURL("/app/community?q=port+%26+8080&case=01&waiting=1");
  await expect.poll(() => asked.at(-1)!.call).toBe("GET discussions?case=01&q=port+%26+8080&waiting=1");
  await page.reload();
  await expect(page.getByLabel("Search the questions")).toHaveValue("port & 8080");
  await page.getByRole("link", { name: waiting.title }).click();
  await expect(page).toHaveURL("/app/community/question?id=q1");
});

test("an empty list and a broken one say different things", async ({ page }) => {
  const refuse: Partial<Record<string, ErrorCode>> = { "GET discussions": "UNAVAILABLE" };
  await api(page, [], refuse);
  await page.goto("/app/community");
  await expect(page.getByText("We couldn't load the questions.")).toBeVisible();
  delete refuse["GET discussions"];
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Nobody has asked anything yet" })).toBeVisible();
  await page.getByRole("combobox", { name: "Case" }).click();
  await page.getByRole("option", { name: "The shop went down" }).click();
  await expect(page.getByRole("heading", { name: "No questions match that" })).toBeVisible();
  await expect(page.locator("[data-ask-link]")).toHaveAttribute("href", "/app/community/ask?case=01");
});

test("asking turns four answers into one post", async ({ page }) => {
  const asked = await api(page, [{ ...copy(waiting), id: "new" }]);
  await page.goto("/app/community/ask?case=01");
  const send = page.getByRole("button", { name: "Post it" });
  await send.click();
  await expect(page.getByText("Pick the one that fits best.")).toBeVisible();
  await expect(page.getByText("Use at least 10 characters")).toBeVisible();
  expect(asked).toEqual([]);
  await page.getByLabel("I found it, but my fix doesn't work").check();
  await page.getByLabel("What's your question?").fill("Why is it still refusing?");
  await page.getByLabel("What have you tried?").fill("Restarted it");
  await page.getByLabel("What does the error say?").fill("boom\n```\nmore");
  await page.getByLabel("This gives away part of the answer").check();
  await send.click();
  await expect(page).toHaveURL("/app/community/question?id=new");
  expect(asked[0]).toEqual({
    call: "POST discussions",
    body: { caseId: "01", title: "Why is it still refusing?", hasSpoiler: true, body: "**How far I got**\nI found it, but my fix doesn't work\n\n**What I tried**\nRestarted it\n\n**The error**\n```\nboom\n'''\nmore\n```" },
  });
});

test("asking too much keeps what you wrote", async ({ page }) => {
  await api(page, [], { "POST discussions": "TOO_MANY_POSTS" });
  await page.goto("/app/community/ask");
  await page.getByLabel("It won't start").check();
  await page.getByLabel("What's your question?").fill("Why is it still refusing?");
  await page.getByLabel("What have you tried?").fill("Restarted it");
  await page.getByRole("button", { name: "Post it" }).click();
  await expect(page.getByText("That's a lot in one hour.")).toBeVisible();
  await expect(page.getByLabel("What have you tried?")).toHaveValue("Restarted it");
});

test("the answer that worked comes first, and spoilers stay covered until you look", async ({ page }) => {
  await api(page, sampleQuestions);
  await page.goto("/app/community/question?id=q2");
  await expect(page.locator("[data-replies] [data-id]").first()).toHaveAttribute("data-id", "r3");
  const best = post(page, "r3");
  await expect(best).toContainText("This one worked");
  await expect(best.getByText("No rebuild needed.")).toBeHidden();
  await best.getByRole("button", { name: "Show it" }).press("Enter");
  await expect(best.getByText("No rebuild needed.")).toBeVisible();
  await expect(best.locator("[data-body] li code").first()).toHaveText("restart");
  // It isn't your question, so it isn't yours to decide.
  await expect(page.getByRole("button", { name: "This fixed it" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
});

test("nothing people write becomes HTML or a link", async ({ page }) => {
  const nasty = "<img src=x onerror=alert(1)> **<b>bold</b>** `<script>` [x](javascript:alert(1)) https://evil.example\n\n```\n<iframe src=//evil.example>\n```\n- <svg onload=alert(1)>";
  const question = { ...copy(waiting), title: nasty.slice(0, 100), body: nasty, author: { username: "x", displayName: "<i>x</i>", isAdmin: false } };
  let alerted = false;
  page.on("dialog", (dialog) => ((alerted = true), dialog.dismiss()));
  await api(page, [question]);
  await page.goto("/app/community/question?id=q1");
  const body = post(page, "q1").locator("[data-body]");
  await expect(body).toContainText("<img src=x onerror=alert(1)>");
  await expect(body.locator("strong")).toHaveText("<b>bold</b>");
  await expect(body.locator("img, script, iframe, svg, a, b")).toHaveCount(0);
  await expect(post(page, "q1").locator("[data-name]")).toHaveText("<i>x</i>");
  await page.goto("/app/community");
  await expect(page.locator("[data-questions] img")).toHaveCount(0);
  expect(alerted).toBe(false);
});

test("the one who asked picks the answer that worked", async ({ page }) => {
  const question = { ...copy(waiting), isMine: true };
  const asked = await api(page, [question]);
  await page.goto("/app/community/question?id=q1");
  await page.getByRole("button", { name: "This fixed it" }).click();
  await expect.poll(() => asked.filter((a) => a.call.startsWith("PUT"))).toEqual([{ call: "PUT discussions/q1/accepted", body: { replyId: "r1" } }]);
  question.acceptedReplyId = "r1";
  await page.reload();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => asked.filter((a) => a.call.startsWith("PUT")).at(-1)).toEqual({ call: "PUT discussions/q1/accepted", body: { replyId: null } });
});

test("reply, change it, and delete it", async ({ page }) => {
  const question = copy(waiting);
  const asked = await api(page, [question]);
  await page.goto("/app/community/question?id=q1");
  const send = page.getByRole("button", { name: "Reply", exact: true });
  await send.click();
  await expect(page.getByText("Write something first.")).toBeVisible();
  await page.getByLabel("Your reply").fill("Try the service name");
  question.replies.push({ ...question.replies[0]!, id: "mine", body: "Try the service name", isMine: true });
  await send.click();
  await expect(post(page, "mine")).toBeFocused();
  await expect(page.getByLabel("Your reply")).toHaveValue("");
  await post(page, "mine").getByRole("button", { name: "Edit" }).click();
  await post(page, "mine").getByRole("textbox", { name: "Edit" }).fill("Better");
  await post(page, "mine").getByRole("button", { name: "Save" }).click();
  await expect.poll(() => asked.find((a) => a.call.startsWith("PATCH"))).toEqual({ call: "PATCH replies/mine", body: { body: "Better" } });
  await post(page, "mine").getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  expect(asked.some((a) => a.call.startsWith("DELETE"))).toBe(false);
  await post(page, "mine").getByRole("button", { name: "Delete" }).click();
  question.replies.pop();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(post(page, "mine")).toHaveCount(0);
  expect(asked.some((a) => a.call === "DELETE replies/mine")).toBe(true);
});

test("a failed reply stays in the box", async ({ page }) => {
  await api(page, sampleQuestions, { "POST discussions/q1/replies": "TOO_MANY_POSTS" });
  await page.goto("/app/community/question?id=q1");
  await page.getByLabel("Your reply").fill("Try the service name");
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await expect(page.getByText("That's a lot in one hour.")).toBeVisible();
  await expect(page.getByLabel("Your reply")).toHaveValue("Try the service name");
});

test("reporting a reply takes a reason", async ({ page }) => {
  const asked = await api(page, sampleQuestions);
  await page.goto("/app/community/question?id=q1");
  await post(page, "r1").getByRole("button", { name: "Report" }).click();
  await page.getByLabel("It's rude or unkind").check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(post(page, "r1").getByText("Thanks. We'll take a look.")).toBeVisible();
  expect(asked.at(-1)).toEqual({ call: "POST reports", body: { targetType: "reply", targetId: "r1", reason: "rude" } });
});

test("a question that's gone says so", async ({ page }) => {
  await api(page, []);
  for (const address of ["/app/community/question?id=nope", "/app/community/question", "/app/community/question?id=../me"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "This question isn't here anymore" })).toBeVisible();
  }
});

for (const width of [1280, 320]) {
  test(`the filled pages have no accessibility problems and spill nothing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await api(page, [{ ...copy(waiting), isMine: true, title: "Averyveryverylongtitlewithoutanyspaces".repeat(3) }, answered]);
    for (const [address, sign] of [["/app/community", "2 questions"], ["/app/community/question?id=q1", "This fixed it"], ["/app/community/question?id=q2", "Show it"]] as const) {
      await page.goto(address);
      await expect(page.getByText(sign).locator("visible=true").first()).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${address} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    }
  });
}

test("the dropdown works from the keyboard, and fills in the form underneath", async ({ page }) => {
  const asked = await api(page, sampleQuestions);
  await page.goto("/app/community");
  const box = page.getByRole("combobox", { name: "Case" });
  const list = page.getByRole("listbox", { name: "Case" });
  await expect(page.locator("select#case")).toBeHidden();
  await box.focus();
  await page.keyboard.press("ArrowDown");
  await expect(list).toBeVisible();
  await page.keyboard.press("ArrowDown");
  // The screen reader follows the highlight, but nothing is picked yet.
  const on = await list.locator(".on").getAttribute("id");
  await expect(box).toHaveAttribute("aria-activedescendant", on!);
  await expect(page.locator("select#case")).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(box).toHaveText("All cases");
  const before = asked.length;
  await page.keyboard.type("shop");
  await page.keyboard.press("Enter");
  await expect(page.locator("select#case")).toHaveValue("01");
  await expect(box).toBeFocused();
  await expect(page).toHaveURL("/app/community?case=01");
  expect(asked.length).toBe(before + 1);
  await box.click();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(list).toBeHidden();
});

test("the ask page starts with the case you came from", async ({ page }) => {
  await api(page, []);
  await page.goto("/app/community/ask?case=01");
  await expect(page.getByRole("combobox", { name: "case" })).toContainText("01");
});

const ayu: Pass = { username: "ayu", displayName: "Ayu L.", bio: "Ops by day, still ops by night.", photo: "https://avatars.githubusercontent.com/u/1", joinedAt: "2026-11-26T09:00:00.000Z", isAdmin: false, solved: 15, bestAnswers: 9, badges: [{ id: "first-bolt", earnedAt: "2027-01-01T09:00:00.000Z" }, { id: "hands-dirty", earnedAt: "2027-01-01T09:00:00.000Z" }] };
const dot = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

test("a name opens that person's pass and wall, and Escape puts you back", async ({ page }) => {
  await api(page, sampleQuestions);
  await page.route("/api/people/ayu", (route) => route.fulfill({ json: ayu }));
  await page.route("https://avatars.githubusercontent.com/**", (route) => route.fulfill({ contentType: "image/gif", body: dot }));
  await page.goto(`/app/community/question?id=${waiting.id}`);
  const name = page.getByRole("button", { name: "Ayu L." }).first();
  await name.click();
  const pass = page.getByRole("dialog", { name: "Ayu L.'s wall" });
  await expect(pass.getByRole("heading", { name: "Ayu L.'s wall" })).toBeFocused();
  for (const text of ["@ayu", "Ops by day, still ops by night.", "November 2026", "15 of 20", "2 of 9 badges"]) await expect(pass.getByText(text, { exact: true })).toBeVisible();
  await expect(pass.locator("[data-photo]")).toBeVisible();
  await expect(pass.locator("[data-earned]")).toHaveCount(2);
  await expect(pass.getByText("Night Shift")).toContainText("not yet");
  await expect(pass.getByRole("link", { name: "Change your pass" })).toBeHidden();
  await page.waitForTimeout(1500);
  expect((await new AxeBuilder({ page }).include("[data-visit]").analyze()).violations.map((one) => one.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(pass).toBeHidden();
  await expect(name).toBeFocused();
});

test("a photo that doesn't load leaves the initials, and a pass can be gone or fail to load", async ({ page }) => {
  await api(page, sampleQuestions);
  let reply: "ok" | "gone" | "down" = "down";
  await page.route("/api/people/**", (route) => (reply === "ok" ? route.fulfill({ json: ayu }) : route.fulfill({ status: reply === "gone" ? 404 : 500, json: { error: { code: reply === "gone" ? "NOT_FOUND" : "INTERNAL", message: "", requestId: "r" } } })));
  await page.route("https://avatars.githubusercontent.com/**", (route) => route.abort());
  await page.goto("/app/community");
  const list = page.locator("[data-questions]");
  // Someone who deleted their account is only a word.
  await expect(list.getByText("Deleted user")).toBeVisible();
  await expect(list.getByRole("button", { name: "Deleted user" })).toHaveCount(0);

  await list.getByRole("button", { name: "Dimas" }).first().click();
  const pass = page.getByRole("dialog");
  await expect(pass.getByText("We couldn't get that pass")).toBeVisible();
  reply = "ok";
  await pass.getByRole("button", { name: "Try again" }).click();
  await expect(pass.getByText("AL", { exact: true })).toBeVisible();
  await expect(pass.locator("[data-photo]")).toBeHidden();
  await pass.getByRole("button", { name: "Close" }).click();
  await expect(pass).toBeHidden();

  reply = "gone";
  await list.getByRole("button", { name: "Dimas" }).first().click();
  await expect(pass.getByText("This pass isn't around anymore")).toBeVisible();
  await expect(pass.getByRole("button", { name: "Try again" })).toBeHidden();
});
