// The pages under /app. They're files too, but only for people who are signed in.
import { errorStatus } from "contract";
import { Hono, type Context } from "hono";
import type { App } from "../env";
import { codeFor, logProblem, Refusal } from "../errors";
import { findUser, hasCookie } from "../middleware/user";

const file = (c: Context<App>, path: string) => c.env.ASSETS.fetch(new Request(new URL(path, c.req.url)));

export const pages = new Hono<App>()
  .get("*", async (c) => {
    const user = await findUser(c);
    if (c.req.path.startsWith("/app/moderation") && !user.isAdmin) throw new Refusal("NOT_FOUND");
    return c.env.ASSETS.fetch(c.req.raw);
  })
  .onError(async (error, c) => {
    const code = codeFor(error);
    if (code === "SIGN_IN_REQUIRED") {
      const { pathname, search } = new URL(c.req.url);
      return c.redirect(`${hasCookie(c) ? "/sign-in/ended" : "/sign-in"}?next=${encodeURIComponent(pathname + search)}`);
    }
    logProblem(error, c);
    const status = errorStatus[code];
    const html = await (await file(c, code === "ACCOUNT_SUSPENDED" ? "/errors/suspended" : status === 404 ? "/404" : `/errors/${status}`)).text();
    return c.html(html.replace('data-request-id=""', `data-request-id="${c.get("requestId")}"`), status);
  });
