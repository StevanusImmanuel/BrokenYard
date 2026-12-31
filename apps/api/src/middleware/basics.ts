import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { connect } from "../db";
import type { App } from "../env";
import { Refusal } from "../errors";

/** The same list is in apps/web/public/_headers, for the pages that never reach the Worker. A test compares them. */
export const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' https://avatars.githubusercontent.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://github.com",
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

export const basics = createMiddleware<App>(async (c, next) => {
  c.set("requestId", `req_${crypto.randomUUID().slice(0, 8)}`);
  c.set("db", connect(c.env.DB));
  await next();
  // Redirects and files come with headers that can't be changed, so this works on a copy.
  c.res = new Response(c.res.body, c.res);
  for (const [name, value] of Object.entries(securityHeaders)) c.res.headers.set(name, value);
  c.res.headers.set("Cache-Control", "private, no-store");
  c.res.headers.set("X-Request-Id", c.get("requestId"));
});

/** Anything that changes something has to come from our own pages. */
export const sameOrigin = createMiddleware<App>(async (c, next) => {
  if (c.req.method !== "GET" && c.req.method !== "HEAD" && c.req.header("origin") !== new URL(c.env.APP_URL).origin) throw new Refusal("NOT_ALLOWED");
  await next();
});

export const smallBody = bodyLimit({
  maxSize: 32 * 1024,
  onError: () => {
    throw new Refusal("INVALID_INPUT");
  },
});
