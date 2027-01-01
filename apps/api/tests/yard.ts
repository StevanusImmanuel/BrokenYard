// A real local D1 database and a stand-in for GitHub, so the tests go through the whole API.
import { readdirSync, readFileSync } from "node:fs";
import type { ErrorCode } from "contract";
import { getTableName, is } from "drizzle-orm";
import { SQLiteTable } from "drizzle-orm/sqlite-core";
import { afterAll, beforeEach, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { connect } from "../src/db";
import * as schema from "../src/db/schema";
import type { Bindings } from "../src/env";
import { app } from "../src/index";

const ORIGIN = "http://localhost:8787";
const ADMIN_ID = 1000;
const platform = await getPlatformProxy<Bindings>({ persist: false });

for (const file of readdirSync("migrations").filter((name) => name.endsWith(".sql")).sort()) {
  const statements = readFileSync(`migrations/${file}`, "utf8").split("--> statement-breakpoint");
  await platform.env.DB.batch(statements.map((statement) => platform.env.DB.prepare(statement)));
}

const always = { limit: async () => ({ success: true }) };
export const env: Bindings = {
  ...platform.env,
  APP_URL: ORIGIN,
  ADMIN_GITHUB_IDS: `7, ${ADMIN_ID}`,
  GITHUB_CLIENT_ID: "client",
  GITHUB_CLIENT_SECRET: "not-a-real-secret",
  BETTER_AUTH_SECRET: "not-a-real-secret-only-for-these-tests",
  LOGIN_LIMIT: always,
  API_LIMIT: always,
  ASSETS: { fetch: async (request: Request) => new Response(`<p data-request-id="">${new URL(request.url).pathname}</p>`) } as unknown as Fetcher,
};
export const db = connect(env.DB);

export const logs: string[] = [];
beforeEach(async () => {
  logs.length = 0;
  vi.spyOn(console, "log").mockImplementation((line: string) => void logs.push(line));
  for (const table of Object.values(schema)) if (is(table, SQLiteTable)) await env.DB.exec(`DELETE FROM "${getTableName(table)}"`);
});
afterAll(() => platform.dispose());

export interface Ask {
  method?: string;
  body?: unknown;
  cookie?: string;
  origin?: string | null;
  env?: Partial<Bindings>;
}
export function ask(path: string, { method = "GET", body, cookie, origin = ORIGIN, env: changed }: Ask = {}) {
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (cookie) headers.set("cookie", cookie);
  if (method !== "GET") headers.set("content-type", "application/json");
  return app.request(ORIGIN + path, { method, headers, ...(method !== "GET" && { body: JSON.stringify(body ?? {}) }) }, changed ? { ...env, ...changed } : env) as Promise<Response>;
}
export async function errorOf(reply: Response | Promise<Response>) {
  const { error } = (await (await reply).json()) as { error?: { code: ErrorCode } };
  return error?.code;
}

const cookiesOf = (reply: Response) => reply.headers.getSetCookie().map((cookie) => cookie.split(";")[0]!).filter((cookie) => !cookie.endsWith("=")).join("; ");

export interface GitHubUser {
  id: number;
  login: string;
  name?: string | null;
  email?: string;
  avatar_url?: string;
}
/** Goes to GitHub and back, the way a browser does. */
export async function visitGitHub(github: GitHubUser, tamper = (query: URLSearchParams) => query) {
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const address = String(input instanceof Request ? input.url : input);
    if (address.startsWith("https://github.com/login/oauth/access_token")) return Response.json({ access_token: "gho_from-github", token_type: "bearer", scope: "read:user,user:email" });
    if (address === "https://api.github.com/user/emails") return Response.json([{ email: github.email ?? `${github.login}@example.com`, primary: true, verified: true, visibility: "private" }]);
    if (address === "https://api.github.com/user") return Response.json({ name: null, email: null, avatar_url: "https://avatars.githubusercontent.com/u/1", ...github });
    return real(input, init);
  });
  try {
    const start = await ask("/api/auth/sign-in/social", { method: "POST", body: { provider: "github", callbackURL: "/app", errorCallbackURL: "/sign-in/cancelled" } });
    const { url } = (await start.json()) as { url: string };
    const query = tamper(new URLSearchParams({ code: "code", state: new URL(url).searchParams.get("state")! }));
    return { url: new URL(url), back: await ask(`/api/auth/callback/github?${query}`, { cookie: cookiesOf(start) }) };
  } finally {
    vi.unstubAllGlobals();
  }
}
let nextId = 2000;
/** Signs someone in and gives back a way to ask as them. */
export async function signIn(login: string, github: Partial<GitHubUser> = {}) {
  const { back } = await visitGitHub({ id: nextId++, login, ...github });
  const cookie = cookiesOf(back);
  return Object.assign((path: string, options: Ask = {}) => ask(path, { cookie, ...options }), { cookie });
}
export const signInAdmin = () => signIn("boss", { id: ADMIN_ID });
