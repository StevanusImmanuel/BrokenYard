import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { connect } from "./db";
import type { App, Bindings } from "./env";
import { onError, Refusal } from "./errors";
import { basics, sameOrigin, smallBody } from "./middleware/basics";
import { slowDown } from "./middleware/user";
import { auth } from "./routes/auth";
import { cases } from "./routes/cases";
import { discussions, replies, reports } from "./routes/community";
import { me } from "./routes/me";
import { moderation } from "./routes/moderation";
import { people } from "./routes/people";
import { pages } from "./routes/pages";
import { cleanUp } from "./services/cleanup";

const api = new Hono<App>()
  .use(sameOrigin, smallBody)
  .get("/health", slowDown, async (c) => {
    await c.get("db").run(sql`select 1`);
    return c.json({ status: "ok" });
  })
  .route("/auth", auth)
  .route("/me", me)
  .route("/cases", cases)
  .route("/discussions", discussions)
  .route("/replies", replies)
  .route("/reports", reports)
  .route("/people", people)
  .route("/moderation", moderation)
  .all("*", () => {
    throw new Refusal("NOT_FOUND");
  });

export const app = new Hono<App>().use(basics).route("/api", api).route("/app", pages).onError(onError);

export default {
  fetch: app.fetch,
  scheduled: (_event, env) => cleanUp(connect(env.DB)).then(() => {}),
} satisfies ExportedHandler<Bindings>;
