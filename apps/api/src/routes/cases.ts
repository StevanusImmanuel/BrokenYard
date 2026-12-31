import { Hono } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { requireUser } from "../middleware/user";
import { giveUp, openHint, readDebrief, startCase, submitCode } from "../services/case-work";
import { readBody } from "./read-body";

const submitted = z.strictObject({ code: z.string().max(40) });

export const cases = new Hono<App>()
  .use(requireUser)
  .post("/:id/session", async (c) => c.json(await startCase(c.get("db"), c.get("user"), c.req.param("id"))))
  .post("/:id/submit", async (c) => c.json(await submitCode(c.get("db"), c.get("user"), c.req.param("id"), (await readBody(c, submitted)).code)))
  .post("/:id/give-up", async (c) => c.json(await giveUp(c.get("db"), c.get("user"), c.req.param("id"))))
  .post("/:id/hints/:no{\\d}", async (c) => {
    await openHint(c.get("db"), c.get("user"), c.req.param("id"), Number(c.req.param("no")));
    return c.json({});
  })
  .get("/:id/debrief", async (c) => c.json(await readDebrief(c.get("db"), c.get("user"), c.req.param("id"))));
