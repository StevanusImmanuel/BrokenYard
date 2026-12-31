import { Hono } from "hono";
import { authFor } from "../auth";
import type { App } from "../env";
import { log } from "../log";
import { slowDown } from "../middleware/user";

// Only the parts of Better Auth we use. The rest of it can't be reached.
export const auth = new Hono<App>()
  .post("/sign-in/social", slowDown, (c) => authFor(c.env).handler(c.req.raw))
  .get("/callback/github", slowDown, async (c) => {
    const reply = await authFor(c.env).handler(c.req.raw);
    const problem = new URL(reply.headers.get("location") ?? "/", c.env.APP_URL).searchParams.get("error");
    if (problem) log("sign-in-failed", { requestId: c.get("requestId"), problem: problem.slice(0, 60) });
    return reply;
  })
  .post("/sign-out", (c) => authFor(c.env).handler(c.req.raw));
