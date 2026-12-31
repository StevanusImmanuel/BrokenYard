import { profileEdit } from "contract";
import { Hono } from "hono";
import { authFor } from "../auth";
import type { App } from "../env";
import { log } from "../log";
import { requireUser } from "../middleware/user";
import { deleteAccount, editProfile, readMe } from "../services/account";
import { readBody } from "./read-body";

export const me = new Hono<App>()
  .use(requireUser)
  .get("/", async (c) => c.json(await readMe(c.get("db"), c.get("user"))))
  .patch("/", async (c) => c.json(await readMe(c.get("db"), await editProfile(c.get("db"), c.get("user"), await readBody(c, profileEdit)))))
  .delete("/", async (c) => {
    // Signing out first is what clears the cookie. Deleting the account takes the other sessions with it.
    const { headers } = await authFor(c.env).api.signOut({ headers: c.req.raw.headers, returnHeaders: true });
    for (const cookie of headers.getSetCookie()) c.header("Set-Cookie", cookie, { append: true });
    await deleteAccount(c.get("db"), c.get("user").id);
    log("account-deleted", { requestId: c.get("requestId") });
    return c.json({});
  });
