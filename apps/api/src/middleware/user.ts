import { eq } from "drizzle-orm";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { authFor } from "../auth";
import { account, user } from "../db/schema";
import type { App, Bindings, User } from "../env";
import { Refusal } from "../errors";
import { log } from "../log";

const COOKIE = "better-auth.session_token";

export const adminsOf = (env: Bindings) => new Set(env.ADMIN_GITHUB_IDS.split(",").map((id) => id.trim()).filter(Boolean));

export const hasCookie = (c: Context<App>) => Boolean(getCookie(c, COOKIE) ?? getCookie(c, COOKIE, "secure"));

/** Who's asking. Refuses visitors before it touches the database, and suspended people after. */
export async function findUser(c: Context<App>): Promise<User> {
  if (!hasCookie(c)) throw new Refusal("SIGN_IN_REQUIRED");
  const { headers, response } = await authFor(c.env)
    .api.getSession({ headers: c.req.raw.headers, returnHeaders: true })
    .catch((e: Error) => {
      log("broke", { requestId: c.get("requestId"), code: "UNAVAILABLE", reason: `Session: ${e.message}` });
      throw new Refusal("UNAVAILABLE");
    });
  // A session that's in use gets a new date now and then.
  for (const cookie of headers.getSetCookie()) c.header("Set-Cookie", cookie, { append: true });
  if (!response) throw new Refusal("SIGN_IN_REQUIRED");

  const [found] = await c.get("db").select({ user, githubId: account.accountId }).from(user).innerJoin(account, eq(account.userId, user.id)).where(eq(user.id, response.user.id));
  if (!found) throw new Refusal("SIGN_IN_REQUIRED");
  if (found.user.suspendedAt) throw new Refusal("ACCOUNT_SUSPENDED");
  const { id, username, name, bio, image, createdAt } = found.user;
  if (!(await c.env.API_LIMIT.limit({ key: id })).success) throw new Refusal("TOO_MANY_REQUESTS");
  return { id, username, displayName: name, bio, image, createdAt, isAdmin: adminsOf(c.env).has(found.githubId) };
}

export const requireUser = createMiddleware<App>(async (c, next) => {
  c.set("user", await findUser(c));
  await next();
});

/** Everyone else gets the same answer as for an address that doesn't exist. */
export const requireAdmin = createMiddleware<App>(async (c, next) => {
  if (!c.get("user").isAdmin) {
    log("refused", { requestId: c.get("requestId"), code: "NOT_ADMIN", userId: c.get("user").id });
    throw new Refusal("NOT_FOUND");
  }
  await next();
});

/** For what visitors can do. Counted per address, and not stored anywhere. */
export const slowDown = createMiddleware<App>(async (c, next) => {
  const { success } = await c.env.LOGIN_LIMIT.limit({ key: `${c.req.path}:${c.req.header("cf-connecting-ip") ?? "local"}` });
  if (!success) throw new Refusal("TOO_MANY_REQUESTS");
  await next();
});
