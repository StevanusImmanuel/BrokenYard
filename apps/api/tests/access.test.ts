import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { cases } from "../src/cases";
import { app } from "../src/index";
import { securityHeaders } from "../src/middleware/basics";
import { user } from "../src/db/schema";
import { ask, db, env, errorOf, logs, signIn, signInAdmin } from "./yard";

const open = new Set(["GET /api/health", "POST /api/auth/sign-in/social", "GET /api/auth/callback/github", "POST /api/auth/sign-out"]);
const everything = [...new Set(app.routes.filter((r) => r.path.startsWith("/api") && !r.path.includes("*") && r.method !== "ALL").map((r) => `${r.method} ${r.path.replace("/:id", "/01").replace(/:no\{.+\}/, "1").replace(":username", "rani")}`))].filter((one) => !open.has(one));
const broken = { DB: new Proxy({}, { get: () => { throw new Error("D1_ERROR: Network connection lost"); } }) as D1Database };

test("there's a list of addresses to check", () => {
  expect(everything.length).toBeGreaterThan(20);
});

test.each(everything)("%s refuses visitors without touching the database", async (one) => {
  const [method, path] = one.split(" ") as [string, string];
  const reply = await ask(path, { method, env: broken });
  expect(reply.status).toBe(401);
  expect(await errorOf(reply)).toBe("SIGN_IN_REQUIRED");
});

test.each(everything.filter((one) => one.includes("moderation")))("%s doesn't exist for members", async (one) => {
  const [method, path] = one.split(" ") as [string, string];
  const rani = await signIn("rani");
  expect(await errorOf(rani(path, { method }))).toBe("NOT_FOUND");
});

test("changes have to come from our own pages", async () => {
  const rani = await signIn("rani");
  for (const origin of ["https://evil.example", "http://localhost:8787.evil.example", "null", null]) {
    expect((await rani("/api/me", { method: "DELETE", origin })).status).toBe(403);
  }
  expect(await db.$count(user)).toBe(1);
});

test("a body that's too big or isn't JSON is refused", async () => {
  const rani = await signIn("rani");
  expect(await errorOf(rani("/api/discussions", { method: "POST", body: { body: "x".repeat(40_000) } }))).toBe("INVALID_INPUT");
  const reply = await app.request("http://localhost:8787/api/me", { method: "PATCH", body: "{", headers: { origin: "http://localhost:8787", cookie: rani.cookie } }, env);
  expect(await errorOf(reply)).toBe("INVALID_INPUT");
});

test("too many requests get a 429", async () => {
  const rani = await signIn("rani");
  const reply = await rani("/api/me", { env: { API_LIMIT: { limit: async () => ({ success: false }) } } });
  expect(reply.status).toBe(429);
});

test("when the database is down, the answer is 503 and the log says why", async () => {
  const health = await ask("/api/health", { env: broken });
  expect(health.status).toBe(503);
  expect(await health.json()).toMatchObject({ error: { code: "UNAVAILABLE", requestId: expect.stringMatching(/^req_/) } });
  expect(logs.join()).toContain("Network connection lost");
  const rani = await signIn("rani");
  const page = await rani("/app", { env: broken });
  expect(page.status).toBe(503);
  expect(await page.text()).toMatch(/data-request-id="req_\w+">\/errors\/503/);
});

test("health is fine when the database is", async () => {
  expect((await ask("/api/health")).status).toBe(200);
});

test("/app is for people who are signed in, and it remembers where you were going", async () => {
  const visitor = await ask("/app/community/question?id=q1&x=/", { env: broken });
  expect(visitor.status).toBe(302);
  expect(visitor.headers.get("location")).toBe("/sign-in?next=%2Fapp%2Fcommunity%2Fquestion%3Fid%3Dq1%26x%3D%2F");
  const rani = await signIn("rani");
  expect(await (await rani("/app/cases")).text()).toContain("/app/cases");
  await rani("/api/auth/sign-out", { method: "POST" });
  expect((await rani("/app")).headers.get("location")).toBe("/sign-in/ended?next=%2Fapp");
});

test("the moderation page only exists for admins", async () => {
  const rani = await signIn("rani");
  const boss = await signInAdmin();
  const reply = await rani("/app/moderation");
  expect(reply.status).toBe(404);
  expect(await reply.text()).toContain(">/404<");
  expect((await boss("/app/moderation")).status).toBe(200);
});

test("every reply carries the security headers, and nothing private is cached", async () => {
  const rani = await signIn("rani");
  for (const reply of [await rani("/api/me"), await rani("/app"), await ask("/app"), await ask("/api/nope")]) {
    for (const [name, value] of Object.entries(securityHeaders)) expect(reply.headers.get(name)).toBe(value);
    expect(reply.headers.get("cache-control")).toBe("private, no-store");
  }
  const file = readFileSync("../web/public/_headers", "utf8").split("\n").filter((line) => line.startsWith("  "));
  expect(file.map((line) => line.trim())).toEqual(Object.entries(securityHeaders).map(([name, value]) => `${name}: ${value}`));
});

test("every case in the repo is known here", () => {
  const folders = readdirSync("../../cases").filter((name) => /^\d/.test(name)).sort();
  expect(cases.map((one) => `${one.id}-${one.slug}`)).toEqual(folders);
  for (const one of cases.filter((c) => c.published)) expect(one.debrief, one.slug).toBeDefined();
});

const settings = (path: string) => JSON.parse(readFileSync(path, "utf8").replace(/^\s*\/\/.*$/gm, ""));

test("the front door leads to the real site, and sends the same addresses there", () => {
  const { assets, env: { live } } = settings("wrangler.jsonc");
  const front = settings("../front/wrangler.jsonc");
  expect(live.vars.APP_URL).toBe(`https://${front.name}.pages.dev`);
  expect(front.services).toEqual([{ binding: "SITE", service: live.name }]);
  expect(live.workers_dev).toBe(false);
  for (const path of assets.run_worker_first) expect(readFileSync("../front/build.js", "utf8")).toContain(`"${path}"`);
});

test("the real site is set up like the one on your laptop, and only answers over https", () => {
  const config = settings("wrangler.jsonc");
  const { live } = config.env;
  // Wrangler doesn't copy these to the real site, so they're written down twice.
  expect(live.ratelimits).toEqual(config.ratelimits);
  expect(live.secrets).toEqual(config.secrets);
  expect(Object.keys(live.vars)).toEqual(Object.keys(config.vars));
  expect(live.vars.ADMIN_GITHUB_IDS).toBe(config.vars.ADMIN_GITHUB_IDS);
  expect(live.d1_databases[0]).toMatchObject({ binding: "DB", migrations_dir: config.d1_databases[0].migrations_dir });
  expect(new URL(live.vars.APP_URL).protocol).toBe("https:");
  expect(new URL(live.vars.APP_URL).pathname).toBe("/");
});
