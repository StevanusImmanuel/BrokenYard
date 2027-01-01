import { Hono } from "hono";
import type { App } from "../env";
import { adminsOf, requireUser } from "../middleware/user";
import { readPass } from "../services/account";

export const people = new Hono<App>().use(requireUser).get("/:username", async (c) => c.json(await readPass(c.get("db"), c.get("user"), adminsOf(c.env), c.req.param("username"))));
