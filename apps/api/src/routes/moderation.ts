import { decision, userStatus } from "contract";
import { Hono } from "hono";
import type { App } from "../env";
import { log } from "../log";
import { adminsOf, requireAdmin, requireUser } from "../middleware/user";
import { decide, listReported, listSuspended, readOverview, setSuspended } from "../services/moderation";
import { readBody } from "./read-body";

export const moderation = new Hono<App>()
  .use(requireUser, requireAdmin)
  .get("/overview", async (c) => c.json(await readOverview(c.get("db"))))
  .get("/reports", async (c) => c.json({ posts: await listReported(c.get("db"), adminsOf(c.env), c.req.query("status") === "done" ? "done" : "waiting"), next: null }))
  .patch("/posts", async (c) => {
    const made = await readBody(c, decision);
    await decide(c.get("db"), made);
    log("moderated", { requestId: c.get("requestId"), by: c.get("user").id, ...made });
    return c.json({});
  })
  .get("/users", async (c) => c.json(await listSuspended(c.get("db"))))
  .patch("/users/:username", async (c) => {
    const { status } = await readBody(c, userStatus);
    const about = await setSuspended(c.get("db"), adminsOf(c.env), c.req.param("username"), status === "suspended");
    log("moderated", { requestId: c.get("requestId"), by: c.get("user").id, about, decision: status });
    return c.json({});
  });
